import { type JsonWebKey, createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const direct = 'chatgpt.tokens.use.direct';
const random = () => randomBytes(32).toString('base64url');
interface Registration { host: string; client?: string; subject?: string }
interface Model { slug: string; display_name: string; visibility: string }
interface Session { token: string; expires: number; models: Model[] }
let session: Session | undefined;
let busy = false;
let generation = 0;

async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error('OpenAI ' + res.status);
  return res.json();
}

export function identity(jwt: string, keys: (JsonWebKey & { kid: string })[], client: string, nonce: string) {
  if (typeof jwt !== 'string' || jwt.length > 32768 || !Array.isArray(keys)) throw Error('identity');
  const parts = jwt.split('.');
  if (parts.length !== 3 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) throw Error('signature');
  const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  const header = decode(parts[0]);
  if (!header || typeof header.kid !== 'string' || header.alg !== 'RS256') throw Error('signature');
  const matching = keys.filter(k => k.kid === header.kid && k.kty === 'RSA' &&
    (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256') &&
    (!k.key_ops || (Array.isArray(k.key_ops) && k.key_ops.includes('verify'))));
  if (matching.length !== 1 ||
      !verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]),
        createPublicKey({ key: matching[0], format: 'jwk' }), Buffer.from(parts[2], 'base64url'))) throw Error('signature');
  const claims = decode(parts[1]);
  const audience = claims && (claims.aud === client ||
    (Array.isArray(claims.aud) && claims.aud.length > 0 && claims.aud.every((a: unknown) => typeof a === 'string') &&
      claims.aud.includes(client) && (claims.aud.length === 1 || claims.azp === client)));
  if (!claims || claims.iss !== issuer || claims.nonce !== nonce || typeof claims.sub !== 'string' || !claims.sub ||
      !Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now() ||
      (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf * 1000 > Date.now())) ||
      !audience || (claims.azp !== undefined && claims.azp !== client)) throw Error('identity');
  return claims.sub as string;
}

export function authorize(params: URLSearchParams, open: (url: string) => Promise<void>) {
  return new Promise<URLSearchParams>((resolve, reject) => {
    const server = createServer((req, res) => {
      if (!req.url?.startsWith('/auth/callback?')) { res.writeHead(400).end(); return; }
      const url = new URL(req.url, 'http://127.0.0.1');
      if (req.method !== 'GET' || req.headers.host !== new URL(params.get('redirect_uri')!).host ||
          url.pathname !== '/auth/callback' || url.searchParams.get('state') !== params.get('state')) {
        res.writeHead(400).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
        .end('برای بررسی نتیجهٔ ورود به کاتورا برگردید.');
      finish(url.searchParams);
    });
    function finish(result?: URLSearchParams) {
      clearTimeout(timer);
      server.close();
      if (result?.get('code') && !result.has('error')) resolve(result);
      else reject(Error('authorization'));
    }
    const timer = setTimeout(() => finish(), 180000);
    server.once('error', () => finish());
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') return finish();
      params.set('redirect_uri', 'http://127.0.0.1:' + address.port + '/auth/callback');
      void open(issuer + '/api/accounts/authorize?' + params).catch(() => finish());
    });
  });
}

export async function connectPlan(dir: string, open: (url: string) => Promise<void>) {
  if (busy) throw Error('ورود دیگری در جریان است.');
  busy = true;
  const current = ++generation;
  session = undefined;
  try {
    const file = path.join(dir, 'chatgpt-registration.json');
    const registration: Registration = await readFile(file, 'utf8').then(JSON.parse).catch(async e => {
      if (e.code !== 'ENOENT') throw e;
      const initial = { host: 'urn:uuid:' + randomUUID() };
      await writeFile(file, JSON.stringify(initial), { flag: 'wx' });
      return initial;
    });
    const verifier = random();
    const params = new URLSearchParams({
      client_id: registration.client ?? 'dynamic_agent_client', ext_agent_host_id: registration.host,
      response_type: 'code', scope: 'openid profile email offline_access resource.invoke ' + direct,
      resource, state: random(), nonce: random(), code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    if (!registration.client) params.set('agent_name_hint', 'Cutora');
    const callback = await authorize(params, open);
    const client = registration.client ?? callback.get('client_id');
    if (!client || client === 'dynamic_agent_client' ||
        (callback.has('client_id') && callback.get('client_id') !== client)) throw Error('client');
    const token = await request(issuer + '/api/accounts/oauth/token', {
      method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', client_id: client,
        code: callback.get('code')!, code_verifier: verifier, redirect_uri: params.get('redirect_uri')!, resource }),
    });
    const keys = await request(issuer + '/.well-known/jwks.json');
    const sub = identity(token.id_token, keys.keys, client, params.get('nonce')!);
    const subject = createHash('sha256').update(sub).digest('hex');
    if (registration.subject && registration.subject !== subject) throw Error('account');
    if (!token.scope.split(/\s+/).includes(direct) || !token.access_token ||
        !Number.isFinite(token.expires_in) || token.expires_in <= 0) throw Error('permission');
    const expires = Date.now() + token.expires_in * 1000;
    if (!Number.isSafeInteger(expires) || typeof token.access_token !== 'string' || current !== generation) throw Error('permission');
    const catalog = await request(resource + '/models', { headers: { Authorization: 'Bearer ' + token.access_token } });
    const models: Model[] = catalog.models.filter((m: Model) => m.visibility === 'list' &&
      typeof m.slug === 'string' && m.slug && typeof m.display_name === 'string');
    if (!models.length || current !== generation) throw Error('catalog');
    await writeFile(file, JSON.stringify({ host: registration.host, client, subject }));
    if (current !== generation || expires <= Date.now()) throw Error('permission');
    session = { token: token.access_token, expires, models };
    return models.map(({ slug, display_name }) => ({ slug, name: display_name }));
  } catch {
    throw Error('اتصال کامل نشد. اینترنت، حساب ثبت‌شده و اجازهٔ مصرف اشتراک ChatGPT را بررسی کنید.');
  } finally { busy = false; }
}

export function disconnectPlan() { generation++; session = undefined; }
export function planner(model: unknown) {
  if (!session || session.expires <= Date.now() || typeof model !== 'string' ||
      !session.models.some(m => m.slug === model)) throw Error('برای انتخاب مدل دوباره وارد ChatGPT شوید.');
  return { model, token: session.token };
}
