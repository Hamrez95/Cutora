import { spawn, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { CodexProtocol } from './codex-protocol.ts';
import { observeCodexAccount } from './director-security.ts';

const version = 'codex-cli 0.180.0';
const win64 = '1ced3037c27ab68bd7e53e7ef5801293fea743ec7474b6318d2788c8d0bbf9a2';
const policy = { sandbox: 'read-only', approvalPolicy: 'never' };
const unknown = 'Codex session could not be verified';

type CheckResult = 'offline' | 'unavailable' | 'cleanup-pending';
let checking: { key: string; controller: AbortController; result: Promise<CheckResult> } | undefined;

export function cancelDirectorCheck() {
  checking?.controller.abort();
  return checking?.result;
}

export async function checkDirector(parent: string) {
  const binary = process.env.CUTORA_CODEX_BINARY;
  if (!binary) return 'unconfigured' as const;
  const key = JSON.stringify([binary, parent]);
  if (checking) return checking.key === key ? checking.result : 'unavailable' as const;
  const controller = new AbortController();
  const result = offlineDirector(binary, parent, false, controller.signal)
    .then<CheckResult, CheckResult>(
      () => controller.signal.aborted ? 'unavailable' : 'offline',
      error => error instanceof Error && /^cleanup: (EBUSY|EPERM)$/.test(error.message)
        ? 'cleanup-pending' : 'unavailable',
    )
    .finally(() => { if (checking?.key === key) checking = undefined; });
  checking = { key, controller, result };
  return result;
}

// Do not inherit the application environment: it may contain API keys, proxy
// credentials or a user's Codex home. The probe always uses a fresh home.
export function codexEnvironment(root: string, system?: string): NodeJS.ProcessEnv {
  const home = path.join(root, 'home'), temp = path.join(root, 'temp'), runtime = path.join(root, 'runtime');
  return {
    PATH: system ? path.join(system, 'System32') + ';' + system : '/usr/bin:/bin',
    HOME: home, USERPROFILE: home, CODEX_HOME: home, XDG_CONFIG_HOME: home,
    XDG_DATA_HOME: home, XDG_CACHE_HOME: home, XDG_RUNTIME_DIR: runtime,
    TEMP: temp, TMP: temp, TMPDIR: temp, ...(system ? { SystemRoot: system, WINDIR: system } : {}),
  };
}

function samePath(a: string, b: string) {
  return process.platform === 'win32' ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() :
    path.resolve(a) === path.resolve(b);
}

// Cleanup is limited to a directory created by this invocation under a dedicated
// app-owned probe root. Refuse linked, relocated or unexpectedly large trees.
async function probeArea(parent: string) {
  const base = path.join(parent, 'cutora-director-probes');
  await mkdir(base, { recursive: false, mode: 0o700 }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error;
  });
  const baseInfo = await lstat(base);
  if (!baseInfo.isDirectory() || baseInfo.isSymbolicLink() ||
      !samePath(await realpath(base), base)) throw Error(unknown);
  const root = await mkdtemp(path.join(base, 'probe-'));
  async function cleanup() {
    if (path.dirname(root) !== base || !/^probe-[a-zA-Z0-9]+$/.test(path.basename(root))) throw Error(unknown);
    let count = 0;
    async function inspect(file: string): Promise<void> {
      if (++count > 4096) throw Error(unknown);
      const info = await lstat(file);
      if (info.isSymbolicLink() || !samePath(await realpath(file), file) ||
          (!info.isDirectory() && (!info.isFile() || info.nlink !== 1))) throw Error(unknown);
      if (info.isDirectory()) for (const name of await readdir(file)) await inspect(path.join(file, name));
    }
    // Windows may release SQLite handles shortly after the child exits.
    // Reinspect the remaining tree before every bounded retry.
    for (let attempt = 0; ; attempt++) {
      count = 0;
      await inspect(root);
      try {
        await rm(root, { recursive: true, force: false });
        return;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (attempt >= 4 || !['EBUSY', 'EPERM', 'ENOTEMPTY'].includes(code ?? '')) throw error;
        await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
  }
  return { root, cleanup };
}

// The isolated provider can attest only to signed-out availability. It cannot
// mint an entitlement, receive credentials or authorize a catalog operation.
export async function observeOfflineProvider(rpc: CodexProtocol) {
  const init = await rpc.request('initialize', { clientInfo: { name: 'cutora', title: 'Cutora', version: '0.2.14' } });
  if (!init || typeof init !== 'object' || Array.isArray(init) ||
      typeof (init as { userAgent?: unknown }).userAgent !== 'string') throw Error(unknown);
  rpc.notify('initialized');
  const account = await rpc.request('account/read', { refreshToken: false });
  if (observeCodexAccount(account) !== 'signed-out' ||
      typeof (account as { requiresOpenaiAuth?: unknown }).requiresOpenaiAuth !== 'boolean' || rpc.closed)
    throw Error(unknown);
  return { account: 'signed-out', entitlement: 'unknown', consent: 'none' } as const;
}
export async function offlineDirector(binary: string, parent: string, recovery = false, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (!path.isAbsolute(binary) || !path.isAbsolute(parent)) throw Error(unknown);
  if (process.platform === 'win32') {
    if (process.arch !== 'x64' || !/^[a-z]:[\\/]/i.test(binary) || path.basename(binary).toLowerCase() !== 'codex.exe'
        || !(await lstat(binary)).isFile() || path.resolve(binary).toLowerCase() !== (await realpath(binary)).toLowerCase())
      throw Error(unknown);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(binary, { signal })) hash.update(chunk);
    if (hash.digest('hex') !== win64) throw Error(unknown);
  } else if (!recovery) throw Error(unknown);
  if (!samePath(parent, await realpath(parent))) throw Error(unknown);
  const area = await probeArea(parent);
  const { root } = area;
  let childExited = true;
  try {
    const home = path.join(root, 'home'), cwd = path.join(root, 'work');
    const temp = path.join(root, 'temp'), runtime = path.join(root, 'runtime');
    await Promise.all([home, cwd, temp, runtime].map(dir => mkdir(dir, { mode: 0o700 })));
    const env = codexEnvironment(root, process.env.SystemRoot);
    const options = { cwd, env, shell: false, windowsHide: true };
    signal?.throwIfAborted();
    childExited = false;
    const check = await promisify(execFile)(binary, ['--version'], { ...options, signal, timeout: 15_000, maxBuffer: 1024 });
    childExited = true;
    if (check.stdout.trim() !== version) throw Error(unknown);

    const fixture = 'آزمون بازیابی کاتورا';
    // Injected messages are model history, not completed turns. Verify the isolated
    // synthetic rollout only, never a user profile or an arbitrary server path.
    async function verifyFixture(id: string) {
      const sessions = path.join(home, 'sessions');
      const entries = await readdir(sessions, { recursive: true });
      const matches = entries.filter(file => file.endsWith('-' + id + '.jsonl'));
      if (matches.length !== 1) throw Error(unknown);
      const relative = matches[0];
      const filename = path.join(sessions, relative);
      if (!/^\d{4}[\\/]\d{2}[\\/]\d{2}[\\/]rollout-[a-f\dT-]+\.jsonl$/.test(relative) ||
          !samePath(await realpath(filename), filename)) throw Error(unknown);
      const info = await lstat(filename);
      if (!info.isFile() || info.nlink !== 1 || info.size > 1024 * 1024) throw Error(unknown);
      const lines = (await readFile(filename, 'utf8')).trim().split('\n');
      const found = lines.filter(line => {
        const record = JSON.parse(line);
        return record.type === 'response_item' && record.payload?.type === 'message' &&
          record.payload.role === 'user' && record.payload.content?.some((part: {type: string; text: string}) =>
            part.type === 'input_text' && part.text === fixture);
      });
      if (found.length !== 1) throw Error(unknown);
    }
    async function session(resume?: string) {
      signal?.throwIfAborted();
      let stage = 'account/read';
      const child = spawn(binary, ['app-server', '--listen', 'stdio://', '-c', 'analytics.enabled=false'],
        { ...options, stdio: ['pipe', 'pipe', 'ignore'] });
      childExited = false;
      let completed = false;
      const stopped = new Promise<boolean>(resolve => {
        child.once('error', () => resolve(false));
        child.once('close', () => resolve(child.exitCode !== null || child.signalCode !== null));
      });
      const rpc = new CodexProtocol({
        sendLine: line => {
          if (!child.stdin.writable || !child.stdin.write(line)) throw Error(unknown);
        },
        onClosed: () => { if (!completed) child.kill(); },
        onEvent: method => {
          if (method.startsWith('account/')) rpc.close('Account state changed');
        },
        timeoutMs: 20_000,
      });
      const cancel = () => rpc.close('Check cancelled');
      signal?.addEventListener('abort', cancel, { once: true });
      const deadline = setTimeout(cancel, 60_000);
      let received = 0;
      child.stdout.on('data', data => {
        received += data.length;
        if (received > 8 * 1024 * 1024) rpc.close('Probe output limit');
        else rpc.receive(data);
      });
      child.stdout.on('error', () => rpc.close());
      child.stdin.on('error', () => rpc.close());
      child.on('error', () => rpc.close());
      child.once('exit', () => {
        rpc.close();
        // A helper can inherit the pipe. Stop waiting for its EOF after the
        // direct child has exited and no further responses are expected.
        child.stdout.destroy();
        child.stdin.destroy();
      });
      try {
        await observeOfflineProvider(rpc);
        stage = resume ? 'thread/resume' : 'thread/start';
        const result = await rpc.request(stage, {
          ...policy, cwd, ...(resume ? { threadId: resume, excludeTurns: true } : { ephemeral: !recovery }),
        }) as { thread?: { id: string; ephemeral: boolean }; approvalPolicy: string; sandbox?: { type: string }; cwd: string };
        const threadId = result?.thread?.id;
        if (typeof threadId !== 'string' || !/^[a-z0-9-]{1,128}$/i.test(threadId) ||
            (resume && resume !== threadId) || result.thread?.ephemeral !== !recovery ||
            result.approvalPolicy !== policy.approvalPolicy || result.sandbox?.type !== 'readOnly' ||
            path.resolve(result.cwd) !== cwd) throw Error(unknown);
        if (recovery && !resume) {
          stage = 'thread/inject_items';
          await rpc.request(stage, {
            threadId, items: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: fixture }] }],
          });
        }
        stage = 'thread/read';
        const read = await rpc.request('thread/read', { threadId, includeTurns: false }) as typeof result;
        if (read?.thread?.id !== threadId || read.thread.ephemeral !== !recovery) throw Error(unknown);
        if (resume) {
          stage = 'history';
          await verifyFixture(threadId);
        }
        stage = 'thread/loaded/list';
        const listed = await rpc.request('thread/loaded/list', { limit: 100 }) as { data: unknown };
        if (!Array.isArray(listed?.data) || !listed.data.includes(threadId)) throw Error(unknown);
        stage = 'thread/unsubscribe';
        const removed = await rpc.request('thread/unsubscribe', { threadId }) as { status: string };
        if (removed?.status !== 'unsubscribed') throw Error(unknown);
        if (rpc.closed || signal?.aborted) throw Error(unknown);
        completed = true;
        return threadId;
      } catch (error) {
        const code = error instanceof Error && /^RPC rejected \(-?\d+\)$/.test(error.message) ? error.message : unknown;
        throw Error(stage + ': ' + code);
      } finally {
        clearTimeout(deadline);
        signal?.removeEventListener('abort', cancel);
        child.stdin.end();
        rpc.close();
        const waitForExit = (ms: number) => Promise.race([stopped, new Promise<boolean>(resolve =>
          setTimeout(() => resolve(false), ms).unref())]);
        childExited = await waitForExit(2000);
        if (!childExited && completed) {
          child.kill();
          childExited = await waitForExit(2000);
        }
        if (!childExited) throw Error(stage + ': Codex process exit unconfirmed');
      }
    }
    const id = await session();
    if (recovery) await session(id);
    signal?.throwIfAborted();
    return { version, isolated: true, resumed: recovery, modelTurns: 0 };
  } finally {
    // Leave evidence untouched if a child may still hold files or a link was found.
    if (childExited) {
      try { await area.cleanup(); }
      catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        throw Error('cleanup: ' + (code === 'EBUSY' || code === 'EPERM' ? code : unknown));
      }
    }
  }
}
