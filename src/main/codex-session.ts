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

let checking: { key: string; result: Promise<'offline' | 'unavailable'> } | undefined;

export async function checkDirector(parent: string) {
  const binary = process.env.CUTORA_CODEX_BINARY;
  if (!binary) return 'unconfigured' as const;
  const key = JSON.stringify([binary, parent]);
  if (checking) return checking.key === key ? checking.result : 'unavailable' as const;
  const result = offlineDirector(binary, parent)
    .then(() => 'offline' as const, () => 'unavailable' as const)
    .finally(() => { if (checking?.key === key) checking = undefined; });
  checking = { key, result };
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
    await inspect(root);
    // Never use a caller-supplied path here; root is the mkdtemp result above.
    await rm(root, { recursive: true, force: false });
  }
  return { root, cleanup };
}

// This service has no login, tool, turn or arbitrary RPC entry point.
export async function offlineDirector(binary: string, parent: string, recovery = false) {
  if (!path.isAbsolute(binary) || !path.isAbsolute(parent)) throw Error(unknown);
  if (process.platform === 'win32') {
    if (process.arch !== 'x64' || !/^[a-z]:[\\/]/i.test(binary) || path.basename(binary).toLowerCase() !== 'codex.exe'
        || !(await lstat(binary)).isFile() || path.resolve(binary).toLowerCase() !== (await realpath(binary)).toLowerCase())
      throw Error(unknown);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(binary)) hash.update(chunk);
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
    const check = await promisify(execFile)(binary, ['--version'], { ...options, timeout: 15_000, maxBuffer: 1024 });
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
      let stage = 'initialize';
      const child = spawn(binary, ['app-server', '--listen', 'stdio://', '-c', 'analytics.enabled=false'],
        { ...options, stdio: ['pipe', 'pipe', 'ignore'] });
      childExited = false;
      const stopped = new Promise<boolean>(resolve => {
        child.once('error', () => resolve(false));
        child.once('exit', () => resolve(true));
      });
      const rpc = new CodexProtocol({
        sendLine: line => {
          if (!child.stdin.writable || !child.stdin.write(line)) throw Error(unknown);
        },
        onClosed: () => { child.kill(); },
        timeoutMs: 20_000,
      });
      child.stdout.on('data', data => rpc.receive(data));
      child.stdout.on('error', () => rpc.close());
      child.stdin.on('error', () => rpc.close());
      child.on('error', () => rpc.close());
      child.once('exit', () => rpc.close());
      try {
        const init = await rpc.request('initialize', { clientInfo: { name: 'cutora', title: 'Cutora', version: '0.2.14' } });
        if (!init || typeof init !== 'object' || Array.isArray(init)) throw Error(unknown);
        rpc.notify('initialized');
        stage = 'account/read';
        const account = await rpc.request('account/read', { refreshToken: false });
        if (observeCodexAccount(account) !== 'signed-out') throw Error('Unexpected account in isolated session');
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
        return threadId;
      } catch (error) {
        const code = error instanceof Error && /^RPC rejected \(-?\d+\)$/.test(error.message) ? error.message : unknown;
        throw Error(stage + ': ' + code);
      } finally {
        child.stdin.end();
        rpc.close();
        childExited = await Promise.race([stopped, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 2000).unref())]);
        if (!childExited) throw Error('Codex process exit unconfirmed');
      }
    }
    const id = await session();
    if (recovery) await session(id);
    return { version, isolated: true, resumed: recovery, modelTurns: 0 };
  } finally {
    // Leave evidence untouched if a child may still hold files or a link was found.
    if (childExited) await area.cleanup();
  }
}
