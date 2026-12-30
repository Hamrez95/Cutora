import { realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { offlineDirector } from '../../src/main/codex-session.ts';

const [binary, mode, extra] = process.argv.slice(2);
if (!binary || extra || (mode && mode !== '--resume'))
  throw Error('Usage: node scripts/dev/probe_codex_app_server.mjs <absolute codex.exe> [--resume]');
try {
  console.log(await offlineDirector(binary, await realpath(tmpdir()), mode === '--resume'));
} catch (error) {
  console.error(/^[a-z/_]+: (?:RPC rejected \(-?\d+\)|Codex session could not be verified|Codex process exit unconfirmed|EBUSY|EPERM)$/.test(error.message) ? error.message : 'Offline capability check failed');
  process.exitCode = 1;
}
