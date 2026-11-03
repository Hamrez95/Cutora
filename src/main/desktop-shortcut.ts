import { app, shell } from 'electron';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

/** Squirrel may replace files in its install root. Keep the icon with persistent app data. */
export async function repairInstalledDesktopShortcut(): Promise<void> {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const versionDirectory = path.dirname(process.execPath);
  if (!/^app-\d+\.\d+\.\d+/.test(path.basename(versionDirectory))) return;
  const launcher = path.join(path.dirname(versionDirectory), 'Cutora.exe');
  if (!(await stat(launcher)).isFile()) return;
  const assets = path.join(app.getPath('userData'), 'assets');
  await mkdir(assets, { recursive: true });
  const icon = path.join(assets, 'cutora.ico');
  await copyFile(path.join(process.resourcesPath, 'cutora.ico'), icon);
  const link = path.join(app.getPath('desktop'), 'Cutora.lnk');
  if (!shell.writeShortcutLink(link, 'create', {
    target: launcher,
    cwd: path.dirname(launcher),
    icon,
    iconIndex: 0,
    description: 'Cutora | کاتورا',
    appUserModelId: 'com.cutora.local',
  })) throw new Error('Cutora Desktop shortcut could not be saved.');
}
