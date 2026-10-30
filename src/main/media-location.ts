import path from 'node:path';
import { lstat, realpath } from 'node:fs/promises';
import { assertNoReparsePath } from './library';

/** Resolve only catalog-owned paths. This checks location, not content integrity. */
export async function resolveMediaLocation(root: string, relativePath: string): Promise<string> {
  if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/u).some((part) => !part || part === '.' || part === '..' || part.includes(':'))) {
    throw new Error('Media path is invalid.');
  }
  await assertNoReparsePath(root);
  const canonicalRoot = await realpath(root);
  const target = path.resolve(canonicalRoot, relativePath);
  const relative = path.relative(canonicalRoot, target);
  if (!relative || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error('Media path is outside the catalog root.');
  await assertNoReparsePath(target);
  const details = await lstat(target);
  if (!details.isFile() || details.isSymbolicLink()) throw new Error('Media file is unavailable.');
  return target;
}
