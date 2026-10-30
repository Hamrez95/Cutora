import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, open, realpath } from 'node:fs/promises';
import path from 'node:path';
import { assertNoReparsePath } from './library';
import type { CatalogPort } from './importer';

interface HandoffAsset {
  assetId: string;
  fileName: string | null;
  sha256: string;
  sizeBytes: number;
  replicas: Array<{ role: string; rootPath: string | null; externalRoot: string | null; relativePath: string | null; checksum: string }>;
}

function inside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function hashFile(file: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

export async function prepareProjectHandoff(libraryRoot: string, projectId: string, catalog: CatalogPort): Promise<{ manifestPath: string; assetCount: number }> {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) throw new Error('شناسهٔ پروژه معتبر نیست.');
  const projects = await catalog.request<Array<{ projectId: string; name: string; pageName: string }>>('list-projects');
  const project = projects.find((item) => item.projectId === projectId);
  if (!project) throw new Error('پروژه پیدا نشد.');
  const selection = await catalog.request<Array<{ assetId: string }>>('list-project-assets', { projectId });
  if (selection.length === 0) throw new Error('پروژه هنوز رسانه‌ای ندارد.');
  if (selection.length > 5000) throw new Error('تعداد رسانه‌های پروژه برای یک تحویل بیش از حد است.');
  const assets = await catalog.request<HandoffAsset[]>('get-transfer-assets', { assetIds: selection.map((item) => item.assetId) });
  const byId = new Map(assets.map((item) => [item.assetId, item]));
  const verified: Array<{ assetId: string; fileName: string | null; sha256: string; path: string; role: string }> = [];
  const library = await realpath(libraryRoot);
  for (const selected of selection) {
    const asset = byId.get(selected.assetId);
    if (!asset) throw new Error('یکی از رسانه‌های پروژه در کتابخانه پیدا نشد.');
    let found: typeof verified[number] | null = null;
    for (const replica of [...asset.replicas].sort((a, b) => ['working', 'original', 'archive', 'external'].indexOf(a.role) - ['working', 'original', 'archive', 'external'].indexOf(b.role))) {
      if (!replica.relativePath || replica.checksum !== asset.sha256) continue;
      const root = replica.role === 'original' ? library : replica.role === 'external' ? replica.externalRoot : replica.rootPath;
      if (!root || path.isAbsolute(replica.relativePath) || replica.relativePath.split(/[\\/]/).some((part) => !part || part === '.' || part === '..')) continue;
      const candidate = path.resolve(root, replica.relativePath);
      if (!inside(root, candidate)) continue;
      try {
        await assertNoReparsePath(candidate);
        const details = await lstat(candidate);
        if (!details.isFile() || details.isSymbolicLink() || Number(details.size) !== asset.sizeBytes) continue;
        if (await hashFile(candidate) !== asset.sha256) continue;
        found = { assetId: asset.assetId, fileName: asset.fileName, sha256: asset.sha256, path: candidate, role: replica.role };
        break;
      } catch { /* Try the next registered copy. */ }
    }
    if (!found) throw new Error(`برای «${asset.fileName ?? asset.assetId}» نسخهٔ آنلاینِ تأییدشده پیدا نشد؛ تحویل ساخته نشد.`);
    verified.push(found);
  }
  const handoffRoot = path.join(library, 'handoff');
  await mkdir(handoffRoot, { recursive: true });
  await assertNoReparsePath(handoffRoot);
  const directory = path.join(handoffRoot, projectId);
  await mkdir(directory, { recursive: true });
  await assertNoReparsePath(directory);
  const manifestPath = path.join(directory, `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}.json`);
  const manifest = { product: 'Cutora', schemaVersion: 1, purpose: 'manual-davinci-handoff', projectId, projectName: project.name,
    pageName: project.pageName, createdAt: new Date().toISOString(), assets: verified };
  const handle = await open(manifestPath, 'wx');
  try { await handle.writeFile(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8'); await handle.sync(); }
  finally { await handle.close(); }
  return { manifestPath, assetCount: verified.length };
}
