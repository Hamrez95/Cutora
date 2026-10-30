import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface LocalSettings {
  schemaVersion: 1;
  libraryRoot: string | null;
  ffprobePath: string | null;
  backupRoot: string | null;
  workspaceRoot: string | null;
  archiveRoot: string | null;
}

export async function readSettings(settingsPath: string): Promise<LocalSettings> {
  try {
    const settings = JSON.parse(await readFile(settingsPath, 'utf8')) as Partial<LocalSettings>;
    if (settings.schemaVersion === 1 && (settings.libraryRoot === null || typeof settings.libraryRoot === 'string')) {
      return {
        schemaVersion: 1,
        libraryRoot: settings.libraryRoot,
        ffprobePath: typeof settings.ffprobePath === 'string' ? settings.ffprobePath : null,
        backupRoot: typeof settings.backupRoot === 'string' ? settings.backupRoot : null,
        workspaceRoot: typeof settings.workspaceRoot === 'string' ? settings.workspaceRoot : null,
        archiveRoot: typeof settings.archiveRoot === 'string' ? settings.archiveRoot : null,
      };
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return { schemaVersion: 1, libraryRoot: null, ffprobePath: null, backupRoot: null, workspaceRoot: null, archiveRoot: null };
  }
  return { schemaVersion: 1, libraryRoot: null, ffprobePath: null, backupRoot: null, workspaceRoot: null, archiveRoot: null };
}

export async function writeSettings(settingsPath: string, settings: LocalSettings): Promise<void> {
  await mkdir(path.dirname(settingsPath), { recursive: true });
  const temporary = `${settingsPath}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(settings, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  await rename(temporary, settingsPath);
}
