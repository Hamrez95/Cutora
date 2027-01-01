import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { assertNoReparsePath } from './library';

const names = /^(?:Shot\d{2}\.mov|Title\d{3}\.(?:mov|png|html)|Build\.lua|story\.json|preview\.mp4|Tap\.wav|OFL\.txt|cover(?:-[123])?\.png|social\.json|captions\.(?:srt|vtt))$/;
const hash = /^[a-f0-9]{64}$/;
const sizes: Record<string, [number, number]> = {portrait:[1080,1920],landscape:[1920,1080],square:[1080,1080]};
const fail = (): never => { throw Error('فایل‌های همراه پروژهٔ داوینچی تغییر کرده‌اند یا ناقص‌اند.'); };

async function digest(file: string) {
  const sha=createHash('sha256');
  for await (const chunk of createReadStream(file)) sha.update(chunk);
  return sha.digest('hex');
}

// The status record pins the manifest; the manifest pins every generated link.
// Never follow paths supplied by the manifest outside this package.
export async function verifyResolveAssets(folder: string, expected: string, aspect: string, frames: number) {
  if (typeof expected!=='string' || typeof aspect!=='string' || !hash.test(expected) || !Object.hasOwn(sizes,aspect)) return fail();
  const file=path.join(folder,'resolve-assets.json');
  await assertNoReparsePath(file);
  const info=await lstat(file);
  if (!info.isFile() || info.nlink!==1 || info.size<1 || info.size>256*1024) return fail();
  const bytes=await readFile(file);
  if (createHash('sha256').update(bytes).digest('hex')!==expected) return fail();
  const manifest=JSON.parse(bytes.toString('utf8'));
  const [width,height]=sizes[aspect];
  if (manifest.schema!==1 || manifest.aspect!==aspect || manifest.width!==width || manifest.height!==height ||
      manifest.fps!==25 || manifest.frames!==frames || !Array.isArray(manifest.files) ||
      !manifest.files.length || manifest.files.length>512) return fail();
  const seen=new Set<string>();
  for (const entry of manifest.files) {
    if (!entry || typeof entry.name!=='string' || !names.test(entry.name) || seen.has(entry.name) ||
        typeof entry.sha256!=='string' || !hash.test(entry.sha256) ||
        !Number.isSafeInteger(entry.bytes) || entry.bytes<1) return fail();
    seen.add(entry.name);
    const asset=path.join(folder,entry.name);
    await assertNoReparsePath(asset);
    const stat=await lstat(asset);
    if (!stat.isFile() || stat.nlink!==1 || stat.size!==entry.bytes || await digest(asset)!==entry.sha256) return fail();
  }
  if (!['Build.lua','story.json','preview.mp4','Shot00.mov'].every(name=>seen.has(name)) ||
      ![...seen].some(name=>/^Title\d{3}\.mov$/.test(name))) return fail();
}
