import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
// Known local Windows build, verified from the upstream release archive during the spike.
const expected = {
  'ffmpeg.exe': '3256173f3f8bffd7df12227c68adf68025edb1832273a9530688a7bb1ed8edec',
  'ffprobe.exe': 'f0d36ecbbdd3bcfac3efa078c96c7271c2e68b3810595552ac3b7f17e9a65c52',
};
const destination = path.resolve('.tools/runtime/ffmpeg');
await mkdir(destination, { recursive: true });
if (process.env.CUTORA_FFMPEG_DIR) {
  const source = path.resolve(process.env.CUTORA_FFMPEG_DIR);
  for (const name of Object.keys(expected))
    await copyFile(path.join(source, name), path.join(destination, name));
  for (const name of ['LICENSE', 'README.txt'])
    await copyFile(path.join(source, '..', name), path.join(destination, name));
}
for (const [name, hash] of Object.entries(expected)) {
  const bytes = await readFile(path.join(destination, name)).catch(() => {
    throw new Error(
      'Set CUTORA_FFMPEG_DIR to the pinned Gyan 9.0.2 bin directory before packaging.',
    );
  });
  if (createHash('sha256').update(bytes).digest('hex') !== hash)
    throw new Error(`Runtime integrity mismatch: ${name}`);
}
for (const name of ['LICENSE', 'README.txt']) await readFile(path.join(destination, name));
console.log('Pinned FFmpeg/FFprobe 9.0.2 runtime and license verified.');
