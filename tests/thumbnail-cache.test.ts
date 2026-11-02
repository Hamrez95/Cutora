import { describe, expect, it } from 'vitest';
import { ThumbnailRequestCache } from '../src/renderer/studio/thumbnail-cache';
import type { LibraryThumbnail } from '../src/shared/contracts';

const image: LibraryThumbnail = { state: 'cached', dataUrl: 'data:image/jpeg;base64,fixture' };
describe('thumbnail request recovery', () => {
  it('retries after a rejected request instead of keeping a permanent blank card', async () => {
    const cache = new ThumbnailRequestCache();
    let calls = 0;
    const fetch = async () => {
      if (++calls === 1) throw new Error('transient IPC failure');
      return image;
    };
    await expect(cache.load('folder:asset', fetch)).rejects.toThrow();
    expect(await cache.load('folder:asset', fetch)).toBe(image);
    expect(await cache.load('folder:asset', fetch)).toBe(image);
    expect(calls).toBe(2);
  });
  it('does not cache unavailable or empty previews after configuration changes', async () => {
    const cache = new ThumbnailRequestCache();
    expect(
      (await cache.load('key', async () => ({ state: 'unavailable', dataUrl: null }))).dataUrl,
    ).toBeNull();
    expect(await cache.load('key', async () => image)).toBe(image);
    cache.invalidate('key');
    expect((await cache.load('key', async () => ({ state: 'offline', dataUrl: null }))).state).toBe(
      'offline',
    );
  });
  it('shares concurrent work and separates identical assets in different folders', async () => {
    const cache = new ThumbnailRequestCache();
    let count = 0;
    let resolve!: (result: LibraryThumbnail) => void;
    const pending = new Promise<LibraryThumbnail>((r) => {
      resolve = r;
    });
    const fetch = () => {
      count++;
      return pending;
    };
    const first = cache.load('one:asset', fetch);
    const second = cache.load('one:asset', fetch);
    const other = cache.load('two:asset', fetch);
    resolve(image);
    await Promise.all([first, second, other]);
    expect(count).toBe(2);
  });
});
