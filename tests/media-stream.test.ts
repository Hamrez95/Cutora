import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { mediaRange, streamMedia } from '../src/main/media-stream';

it('serves full, seek, suffix and HEAD responses without reading outside the file', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cutora-stream-'));
  const file = path.join(root, 'fixture.mp4');
  await writeFile(file, Buffer.from('0123456789'));
  const request = (range?: string, method = 'GET') => new Request('https://fixture.invalid/media', { method, headers: range ? { Range: range } : {} });
  const full = await streamMedia(file, 'video/mp4', request());
  expect(full.status).toBe(200);
  expect(await full.text()).toBe('0123456789');
  const seek = await streamMedia(file, 'video/mp4', request('bytes=3-5'));
  expect(seek.status).toBe(206);
  expect(seek.headers.get('content-range')).toBe('bytes 3-5/10');
  expect(await seek.text()).toBe('345');
  expect(await (await streamMedia(file, 'video/mp4', request('bytes=-2'))).text()).toBe('89');
  const head = await streamMedia(file, 'video/mp4', request(undefined, 'HEAD'));
  expect(head.headers.get('content-length')).toBe('10');
  expect(await head.text()).toBe('');
  for (const range of ['bytes=10-', 'bytes=4-2', 'bytes=-0', 'bytes=0-1,3-4', 'bad', 'bytes=99999999999999999-']) {
    expect((await streamMedia(file, 'video/mp4', request(range))).status).toBe(416);
  }
  expect((await streamMedia(file, 'video/mp4', request(undefined, 'POST'))).status).toBe(405);
  expect(mediaRange('bytes=8-99', 10)).toEqual({ start: 8, end: 9 });
});
