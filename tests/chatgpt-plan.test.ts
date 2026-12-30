import { afterEach, expect, it, vi } from 'vitest';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { authorize, connectPlan, disconnectPlan, identity, planner } from '../src/main/chatgpt-plan';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'test' }];
const encode = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
function jwt(nonce: string, exp = Date.now() / 1000 + 300) {
  const body = encode({ kid: 'test', alg: 'RS256' }) + '.' +
    encode({ iss: 'https://auth.openai.com', aud: 'test', sub: 'synthetic', nonce, exp });
  return body + '.' + sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url');
}
afterEach(() => { disconnectPlan(); vi.unstubAllGlobals(); });

it('rejects invalid signatures, nonce, audience and expiry', () => {
  for (const token of [jwt('wrong'), jwt('n', 1), jwt('n') + 'bad']) {
    expect(() => identity(token, keys, 'test', 'n')).toThrow();
  }
  expect(() => identity(jwt('n'), keys, 'wrong', 'n')).toThrow();
});

it('rejects ambiguous key selection and conflicting authorized party claims', () => {
  const token=jwt('n');
  expect(()=>identity(token,[...keys,...keys],'test','n')).toThrow();
  expect(()=>identity(token,[{...keys[0],use:'enc'}],'test','n')).toThrow();
  const body=encode({kid:'test',alg:'RS256'})+'.'+encode({iss:'https://auth.openai.com',
    aud:'test',azp:'other',sub:'synthetic',nonce:'n',exp:Date.now()/1000+300});
  const signed=body+'.'+sign('RSA-SHA256',Buffer.from(body),privateKey).toString('base64url');
  expect(()=>identity(signed,keys,'test','n')).toThrow();
});

it('ignores incorrect state and handles consent denial on loopback', async () => {
  await expect(authorize(new URLSearchParams({ state: 'valid' }), async url => {
    const callback = new URL(url).searchParams.get('redirect_uri');
    expect((await fetch(callback + '?state=invalid&code=fake')).status).toBe(400);
    await fetch(callback + '?state=valid&error=access_denied');
  })).rejects.toThrow('authorization');
});

it('exchanges PKCE through a real local callback, exposes listed models only and keeps tokens in memory', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'cutora-plan-'));
  const localFetch = globalThis.fetch;
  let auth: URLSearchParams;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/oauth/token')) {
      const form = init.body as URLSearchParams;
      expect(createHash('sha256').update(form.get('code_verifier')!).digest('base64url')).toBe(auth.get('code_challenge'));
      expect(form.get('redirect_uri')).toBe(auth.get('redirect_uri'));
      return Response.json({ id_token: jwt(auth.get('nonce')!), access_token: 'fake-secret',
        scope: 'chatgpt.tokens.use.direct', expires_in: 300 });
    }
    if (url.endsWith('/jwks.json')) return Response.json({ keys });
    expect(url).toBe('https://api.openai.com/v1/models');
    return Response.json({ models: [{ slug: 'm', visibility: 'list', display_name: 'Model' },
      { slug: 'hidden', visibility: 'hide', display_name: 'Hidden' }] });
  });
  try {
    const models = await connectPlan(dir, async url => {
      auth = new URL(url).searchParams;
      await localFetch(auth.get('redirect_uri') + '?state=' + auth.get('state') + '&client_id=test&code=ok');
    });
    expect(models).toEqual([{ name: 'Model', slug: 'm' }]);
    expect(() => planner('hidden')).toThrow();
    expect(planner('m').token).toBe('fake-secret');
    expect(await readFile(path.join(dir, 'chatgpt-registration.json'), 'utf8')).not.toContain('fake-secret');
    disconnectPlan();
    expect(() => planner('m')).toThrow();
  } finally { await rm(path.join(dir, 'chatgpt-registration.json'), { force: true }); await rmdir(dir); }
});

it('does not install a late login after disconnection', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'cutora-plan-'));
  const localFetch = globalThis.fetch;
  let nonce = '';
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('/oauth/token')) return Response.json({ id_token: jwt(nonce), access_token: 'fake-secret',
      scope: 'chatgpt.tokens.use.direct', expires_in: 300 });
    if (url.endsWith('/jwks.json')) return Response.json({ keys });
    disconnectPlan();
    return Response.json({ models: [{ slug: 'm', visibility: 'list', display_name: 'Model' }] });
  });
  try {
    await expect(connectPlan(dir, async url => {
      const params = new URL(url).searchParams;
      nonce = params.get('nonce')!;
      await localFetch(params.get('redirect_uri') + '?state=' + params.get('state') + '&client_id=test&code=ok');
    })).rejects.toThrow();
    expect(() => planner('m')).toThrow();
    expect(await readFile(path.join(dir, 'chatgpt-registration.json'), 'utf8')).not.toContain('subject');
  } finally { await rm(path.join(dir, 'chatgpt-registration.json'), { force: true }); await rmdir(dir); }
});

it('pins the worker receiving session credentials', async () => {
  const code = (await readFile('scripts/reel-factory/worker.py', 'utf8')).replace(/\r\n/g, '\n');
  expect(await readFile('src/main/reel-factory.ts', 'utf8')).toContain(createHash('sha256').update(code).digest('hex'));
});
