import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, open, realpath } from 'node:fs/promises';
import path from 'node:path';

async function readJson(root, name) {
  const file = path.join(root, name);
  if (!(await lstat(file)).isFile() || await realpath(file) !== file) {
    throw new Error(`Invalid package file: ${name}`);
  }
  const handle = await open(file, 'r');
  try {
    const limit = 16 * 1024 * 1024;
    const buffer = Buffer.alloc(limit + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, buffer.length - length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length > limit) throw new Error(`Package file too large: ${name}`);
    return JSON.parse(buffer.toString('utf8', 0, length));
  } finally {
    await handle.close();
  }
}

async function verifyFile(file, expected) {
  const before = await lstat(file);
  if (!before.isFile() || await realpath(file) !== file) throw new Error('Invalid source path');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  const after = await lstat(file);
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs ||
      before.ino !== after.ino || hash.digest('hex') !== expected.toLowerCase()) {
    throw new Error('Source changed or checksum does not match');
  }
}

async function inspect(input, verify) {
  const requested = path.resolve(input);
  const root = await realpath(path.dirname(requested));
  if (!['director-job.json', 'DIRECTOR_REQUEST.md'].includes(path.basename(requested))) {
    throw new Error('Select director-job.json or DIRECTOR_REQUEST.md from the Cutora export');
  }
  const [job, manifest, complete] = await Promise.all([
    readJson(root, 'director-job.json'), readJson(root, 'edit-plan.json'), readJson(root, 'COMPLETE.json'),
  ]);
  const revision = job.editorialRevision;
  const shots = manifest.production?.input?.shots;
  if (job.kind !== 'cutora-director-job' || job.schemaVersion !== 1 || manifest.schemaVersion !== 2 ||
      !Number.isInteger(revision) || revision < 1 || complete.revision !== revision ||
      job.storyApprovalRevision !== revision || manifest.production?.storyApproved !== revision ||
      manifest.production?.revision !== revision || typeof job.productionId !== 'string' ||
      manifest.production?.id !== job.productionId || job.jobId !== `${job.productionId}:r${revision}` ||
      JSON.stringify(manifest.directorJob) !== JSON.stringify(job) ||
      !Array.isArray(shots) || !Array.isArray(manifest.sources) ||
      !shots.length || shots.length !== manifest.sources.length) {
    throw new Error('Incomplete or inconsistent Cutora package. Export the approved revision again.');
  }
  let cursor = 0;
  const sources = [];
  const verified = new Map();
  for (const [index, source] of manifest.sources.entries()) {
    const shot = shots[index];
    if (!shot || !source || !['image', 'video'].includes(source.kind) ||
        typeof source.path !== 'string' || !/^[a-z]:[\\/]/i.test(source.path) ||
        !/^[a-f0-9]{64}$/i.test(source.sha256) ||
        !Number.isFinite(source.inSeconds) || !Number.isFinite(source.outSeconds) ||
        source.inSeconds < 0 || source.outSeconds <= source.inSeconds ||
        ['assetId', 'folderId', 'inSeconds', 'outSeconds'].some(key => shot[key] !== source[key])) {
      throw new Error(`Invalid source or range in shot ${index + 1}`);
    }
    if (source.kind === 'video' && Number.isFinite(source.probe?.durationSeconds) &&
        source.outSeconds > source.probe.durationSeconds + 0.04) {
      throw new Error(`Shot ${index + 1} exceeds the source duration`);
    }
    if (verify) {
      const key = JSON.stringify([source.path, source.sha256]);
      if (!verified.has(key)) {
        try { await verifyFile(source.path, source.sha256); }
        catch (error) { throw new Error(`Shot ${index + 1}: ${error.message}`); }
        verified.set(key, true);
      }
    }
    const start = cursor;
    cursor += source.outSeconds - source.inSeconds;
    sources.push({
      shot: index + 1, assetId: source.assetId, kind: source.kind, path: source.path,
      sourceIn: source.inSeconds, sourceOut: source.outSeconds,
      proposedTimelineIn: Number(start.toFixed(3)), proposedTimelineOut: Number(cursor.toFixed(3)),
    });
  }
  return {
    jobId: job.jobId, editorialRevision: revision, sourceHashesVerified: verify,
    title: job.input?.title, targetSeconds: job.input?.targetSeconds,
    outputRoot: path.join(root, 'director-output'), proposedSeconds: Number(cursor.toFixed(3)), sources,
  };
}

try {
  const [input, flag, extra] = process.argv.slice(2);
  if (!input || extra || (flag && flag !== '--verify-media')) {
    throw new Error('Usage: node inspect-director-job.mjs <director-job.json or DIRECTOR_REQUEST.md> [--verify-media]');
  }
  console.log(JSON.stringify(await inspect(input, flag === '--verify-media'), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
