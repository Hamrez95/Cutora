import { execFile } from 'node:child_process';
import { link, unlink } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { assertNoReparsePath } from './library';

function isTemporaryName(name: string) {
  return /^\.cutora-.+\.partial-[a-f0-9-]{36}$/i.test(name)
    || /^[a-f0-9-]{36}\.partial\.mp4$/i.test(name)
    || /^\.[a-f0-9]{64}\.[a-f0-9-]{36}\.tmp$/i.test(name);
}

// Publish only an app-created, verified partial. Never use this for renaming originals:
// that workflow keeps both names until the catalog transaction has committed.
export async function publishPartial(temp: string, destination: string) {
  const parent = path.dirname(temp);
  if (!path.isAbsolute(temp) || parent !== path.dirname(destination) ||
      !isTemporaryName(path.basename(temp)))
    throw new Error('مسیر فایل موقت معتبر نیست.');
  try {
    await link(temp, destination);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (process.platform !== 'win32' || !code || !['EPERM', 'ENOTSUP', 'ENOSYS'].includes(code)) throw error;
    const windows = process.env.SystemRoot;
    if (!windows || !path.isAbsolute(windows)) throw error;
    await assertNoReparsePath(temp);
    // Two-argument File.Move fails if the destination appeared in the meantime.
    // Pass paths as data, including any shell metacharacters in external names.
    const shell = path.join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    await promisify(execFile)(shell, ['-NoProfile', '-NonInteractive', '-Command',
      "$ErrorActionPreference='Stop'; [IO.File]::Move($env:CUTORA_PARTIAL, $env:CUTORA_TARGET)"],
    { windowsHide: true, timeout: 30000, env: { ...process.env, CUTORA_PARTIAL: temp, CUTORA_TARGET: destination } });
    return;
  }
  await unlink(temp);
}
