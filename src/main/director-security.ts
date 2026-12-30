import { randomBytes } from 'node:crypto';

// Main-process only. No IPC exposes grant creation, account proof, or this router.
// Account/catalog observations alone never authorize a model turn.
export type AccountObservation = 'signed-out' | 'chatgpt' | 'unsupported' | 'unknown';
export function observeCodexAccount(value: unknown): AccountObservation {
  if (!record(value) || !Object.hasOwn(value, 'account')) return 'unknown';
  if (value.account === null) return 'signed-out';
  if (!record(value.account)) return 'unknown';
  return value.account.type === 'chatgpt' ? 'chatgpt' : 'unsupported';
}

type Context = { workspace: string; account: string; model: string };
type Proof = Context & { expiresAt: number; decision: 'eligible' | 'limited' | 'denied' };
// Proof must come from a future verified provider adapter in the main process,
// never account/read, a model list, a renderer payload or a locally decoded token.
// No live adapter is enabled in this release.
type Source = { id: string; sha256: string; duration: number };
type Scope = { sources: Source[]; operations: readonly ['catalog.describe'] };
type Grant = { context: Context; expiresAt: number; sources: Map<string, Source> };
const identifier = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
const digest = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
function record(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function exact(v: Record<string, unknown>, keys: string[]) {
  return Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
}
function validContext(c: Context) {
  return identifier(c.workspace) && digest(c.account) && identifier(c.model);
}
function same(a: Context, b: Context) {
  return a.workspace === b.workspace && a.account === b.account && a.model === b.model;
}
function source(v: unknown): v is Source {
  return record(v) && exact(v, ['id','sha256','duration']) && identifier(v.id) && digest(v.sha256) &&
    typeof v.duration === 'number' && Number.isFinite(v.duration) && v.duration > 0 && v.duration <= 86400;
}
const denied = () => Error('Director operation not authorized');

export class DirectorBoundary {
  private proof?: Proof;
  private grants = new Map<string, Grant>();
  private now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }

  // Internal trusted-provider seam only. There is intentionally no IPC or live
  // implementation that can supply this proof yet.
  bindVerifiedProviderProof(proof: Proof) {
    this.revoke();
    if (!record(proof) || !exact(proof, ['workspace','account','model','expiresAt','decision']) ||
        !validContext(proof) || !Number.isSafeInteger(proof.expiresAt) ||
        proof.expiresAt <= this.now() || !['eligible','limited','denied'].includes(proof.decision)) throw denied();
    this.proof = {workspace:proof.workspace, account:proof.account, model:proof.model,
      expiresAt:proof.expiresAt, decision:proof.decision};
  }
  revoke() { this.proof = undefined; this.grants.clear(); }
  private allowed(context: Context) {
    return record(context) && exact(context, ['workspace','account','model']) &&
      validContext(context) && this.proof?.decision === 'eligible' &&
      this.proof.expiresAt > this.now() && same(this.proof, context);
  }
  // Called only after main-process confirmation of the exact selected catalog
  // entries. Scope never contains paths, commands, upload or export permission.
  grant(context: Context, scope: Scope) {
    if (!this.allowed(context) || !record(scope) || !exact(scope, ['sources','operations']) ||
        !Array.isArray(scope.operations) || !Array.isArray(scope.sources) || scope.sources.length < 1 ||
        scope.sources.length > 12 || scope.operations.length !== 1 || scope.operations[0] !== 'catalog.describe' ||
        !Array.from(scope.sources).every(source) || new Set(scope.sources.map(s=>s.id)).size !== scope.sources.length ||
        this.grants.size >= 16) throw denied();
    const token = randomBytes(32).toString('hex');
    this.grants.set(token, {context:{...context}, expiresAt:Math.min(this.proof!.expiresAt, this.now()+300000),
      sources:new Map(scope.sources.map(s=>[s.id,{...s}]))});
    return token;
  }
  private authorize(token: string, context: Context, id: string) {
    const grant = this.grants.get(token);
    const item = grant?.sources.get(id);
    if (!grant || !item || !this.allowed(context) || !same(grant.context,context) ||
        grant.expiresAt <= this.now()) throw denied();
    return item;
  }
  // Only typed, local, read-only metadata is supported. The resolver is supplied
  // by main, not by the model. Recheck after await to prevent revoke races.
  async describe(token: string, context: Context, request: unknown,
    resolve: (id: string) => Promise<unknown>) {
    if (!record(request) || !exact(request,['operation','id']) || request.operation !== 'catalog.describe' ||
        !identifier(request.id)) throw denied();
    const expected = this.authorize(token,context,request.id);
    const actual = await resolve(request.id);
    const current = this.authorize(token,context,request.id);
    if (!source(actual) || actual.id !== expected.id || actual.sha256 !== expected.sha256 ||
        actual.duration !== expected.duration || current.sha256 !== expected.sha256) throw denied();
    return {...current};
  }
}

/** Frame identity and URL are checked together, including after asynchronous reads. */
export function trustedRenderer(
  expected: object | undefined, url: string,
  event: { sender: object; senderFrame: { parent: unknown; url: string } | null },
) {
  const frame = event.senderFrame;
  return !!expected && event.sender === expected && !!frame && frame.parent === null &&
    !!url && (frame.url === url || frame.url.startsWith(url + '#'));
}
