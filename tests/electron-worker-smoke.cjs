const { createHash, randomUUID } = require('node:crypto');
const { unlink } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Worker } = require('node:worker_threads');
const { app } = require('electron');
const Database = require('better-sqlite3');

function request(worker, command, payload) {
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const onMessage = (response) => {
      if (response.id !== id) return;
      worker.off('message', onMessage);
      if (response.ok) resolve(response.result);
      else reject(new Error(response.error || 'Worker command failed'));
    };
    worker.on('message', onMessage);
    worker.postMessage({ id, command, payload });
  });
}

async function run() {
  const workerPath = process.env.CUTORA_WORKER_PATH || path.resolve('.vite/build/catalog-worker.cjs');
  const dbPath = path.join(os.tmpdir(), `cutora-electron-${randomUUID()}.sqlite`);
  const backupPath = path.join(os.tmpdir(), `cutora-electron-backup-${randomUUID()}.sqlite`);
  const fixture = Buffer.from('synthetic Cutora Electron SQLite fixture');
  const checksum = createHash('sha256').update(fixture).digest('hex');
  const worker = new Worker(workerPath, { workerData: { dbPath, libraryId: 'synthetic-electron-smoke' } });
  try {
    await request(worker, 'create-import-session', {
      sessionId: randomUUID(), sourceRoot: 'fixture-source', planPath: 'fixture-plan', revision: 'fixture-revision', fileCount: 1, totalBytes: fixture.length,
    }).then(async ({ sessionId }) => {
      await request(worker, 'update-import-session', { sessionId, state: 'copying' });
      await request(worker, 'register-import-file', {
        sessionId,
        assetId: randomUUID(),
        file: {
          relativePath: 'fixture.mp4', name: 'fixture.mp4', sourcePath: 'fixture-source/fixture.mp4', size: fixture.length,
          modifiedMs: Date.now(), sha256: checksum, kind: 'video',
        },
        relativePath: 'originals/synthetic/fixture.mp4',
        integrityState: 'copy_verified',
      });
    });
    const result = await request(worker, 'snapshot');
    if (result.assets !== 1 || result.occurrences !== 1) throw new Error(`Unexpected SQLite snapshot: ${JSON.stringify(result)}`);
    const externalSources = await request(worker, 'list-external-sources');
    if (!Array.isArray(externalSources) || externalSources.length !== 0) throw new Error(`Unexpected external source query: ${JSON.stringify(externalSources)}`);
    const replicas = await request(worker, 'list-original-replicas');
    if (replicas.length !== 1 || replicas[0].relativePath !== 'originals/synthetic/fixture.mp4') throw new Error(`Unexpected replica query: ${JSON.stringify(replicas)}`);
    const listed = await request(worker, 'list-assets', { search: 'fixture', mediaKind: 'video', favoritesOnly: false, labelFilters: [], offset: 0, limit: 20 });
    if (listed.total !== 1 || listed.items[0].fileName !== 'fixture.mp4' || listed.items[0].availability !== 'online') throw new Error(`Unexpected library result: ${JSON.stringify(listed)}`);
    await request(worker, 'set-asset-favorite', { assetId: listed.items[0].assetId, favorite: true });
    await request(worker, 'add-asset-label', { assetId: listed.items[0].assetId, name: 'Synthetic topic', kind: 'topic' });
    const filtered = await request(worker, 'list-assets', { search: '', mediaKind: 'all', favoritesOnly: true, labelFilters: [], offset: 0, limit: 20 });
    if (filtered.total !== 1 || !filtered.items[0].favorite || filtered.items[0].labels[0]?.name !== 'Synthetic topic') throw new Error(`Unexpected favorite/label state: ${JSON.stringify(filtered)}`);
    const undone = await request(worker, 'undo-last-label-change');
    if (undone?.name !== 'Synthetic topic' || undone.action !== 'added') throw new Error(`Unexpected label undo: ${JSON.stringify(undone)}`);
    await request(worker, 'add-asset-label', { assetId: listed.items[0].assetId, name: 'Synthetic source', kind: 'topic' });
    await request(worker, 'add-asset-label', { assetId: listed.items[0].assetId, name: 'Synthetic target', kind: 'topic' });
    await request(worker, 'rename-library-label', { name: 'Synthetic source', newName: 'Synthetic renamed', kind: 'topic' });
    const renamed = await request(worker, 'get-last-label-change');
    if (renamed?.action !== 'renamed' || renamed.previousName !== 'Synthetic source') throw new Error(`Unexpected rename history: ${JSON.stringify(renamed)}`);
    await request(worker, 'undo-last-label-change');
    await request(worker, 'merge-library-labels', { sourceName: 'Synthetic source', targetName: 'Synthetic target', kind: 'topic' });
    const mergedLabels = await request(worker, 'list-library-labels');
    if (!mergedLabels.some((label) => label.name === 'Synthetic target' && label.assetCount === 1) || mergedLabels.some((label) => label.name === 'Synthetic source')) {
      throw new Error(`Unexpected merged labels: ${JSON.stringify(mergedLabels)}`);
    }
    await request(worker, 'undo-last-label-change');
    await request(worker, 'split-library-label', { name: 'Synthetic source', newName: 'Synthetic split', kind: 'topic', assetIds: [listed.items[0].assetId] });
    if (!(await request(worker, 'list-library-labels')).some((label) => label.name === 'Synthetic split' && label.assetCount === 1)) throw new Error('Split label was not registered.');
    await request(worker, 'undo-last-label-change');
    await request(worker, 'undo-last-label-change');
    await request(worker, 'undo-last-label-change');
    if ((await request(worker, 'list-library-labels')).length !== 0) throw new Error('Undo did not restore the empty synthetic label catalog.');
    const project = await request(worker, 'create-project', { name: 'Synthetic project', pageName: 'Synthetic page' });
    const projectSelection = await request(worker, 'add-project-assets', { projectId: project.projectId, assetIds: [listed.items[0].assetId] });
    const projectAssets = await request(worker, 'list-project-assets', { projectId: project.projectId });
    if (projectSelection.added !== 1 || projectAssets.length !== 1 || projectAssets[0].assetId !== listed.items[0].assetId) {
      throw new Error(`Unexpected project selection: ${JSON.stringify({ projectSelection, projectAssets })}`);
    }
    await request(worker, 'backup-catalog', { destination: backupPath });
    const restored = new Database(backupPath, { readonly: true });
    const backupCounts = {
      assets: restored.prepare('SELECT COUNT(*) AS count FROM assets').get().count,
      occurrences: restored.prepare('SELECT COUNT(*) AS count FROM occurrences').get().count,
      projects: restored.prepare('SELECT COUNT(*) AS count FROM content_projects').get().count,
    };
    restored.close();
    if (backupCounts.assets !== 1 || backupCounts.occurrences !== 1 || backupCounts.projects !== 1) throw new Error(`Unexpected backup database: ${JSON.stringify(backupCounts)}`);
    console.log(JSON.stringify({ status: 'pass', runtime: process.versions.electron, workerPath, result, replicas: replicas.length, externalSources: externalSources.length, libraryResults: listed.total, favoriteResults: filtered.total, labelUndo: undone.name, labelManagement: ['rename', 'merge', 'split', 'undo'], projectAssets: projectAssets.length, backupCounts }));
  } finally {
    await worker.terminate();
    await Promise.all(['', '-wal', '-shm'].map((suffix) => unlink(`${dbPath}${suffix}`).catch(() => undefined)));
    await Promise.all(['', '-wal', '-shm'].map((suffix) => unlink(`${backupPath}${suffix}`).catch(() => undefined)));
  }
}

app.whenReady().then(run).then(() => app.quit()).catch((error) => {
  console.error(error);
  app.exit(1);
});
