import { mkdtemp, mkdir, realpath, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveMediaLocation } from '../src/main/media-location';

describe('catalog media location', () => {
  it('resolves a registered nested file and rejects escapes, streams and missing media', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cutora-location-'));
    await mkdir(path.join(root, 'originals'));
    const file = path.join(root, 'originals', 'clip.mp4');
    await writeFile(file, 'synthetic fixture', { flag: 'wx' });
    expect(await resolveMediaLocation(root, 'originals/clip.mp4')).toBe(await realpath(file));
    for (const invalid of ['../outside.mp4', 'originals/../../outside.mp4', file, 'originals/clip.mp4:payload', 'originals//clip.mp4', 'originals/./clip.mp4', '']) {
      await expect(resolveMediaLocation(root, invalid)).rejects.toThrow();
    }
    await expect(resolveMediaLocation(root, 'originals/missing.mp4')).rejects.toThrow();
    await expect(resolveMediaLocation(root, 'originals')).rejects.toThrow();
  });
});
