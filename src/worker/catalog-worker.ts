import { initializeStudio, studioCommand } from './studio-catalog';
import { initializeProduction, productionCommand } from './production-catalog';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import type { CatalogRequest, CatalogResponse } from '../shared/contracts';

if (!parentPort || typeof workerData?.dbPath !== 'string') {
  throw new Error('Catalog worker requires a database path and parent port.');
}

const db = new Database(workerData.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('synchronous = FULL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
db.exec(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS assets (
    asset_id TEXT PRIMARY KEY,
    sha256 TEXT NOT NULL UNIQUE CHECK(length(sha256) = 64),
    size_bytes INTEGER NOT NULL CHECK(size_bytes >= 0),
    media_kind TEXT NOT NULL,
    media_health TEXT NOT NULL DEFAULT 'not-probed' CHECK(media_health IN ('not-probed','valid','invalid','unavailable','needs-review')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS import_sessions (
    session_id TEXT PRIMARY KEY,
    state TEXT NOT NULL CHECK(state IN ('planned','copying','completed','completed_with_errors','cancelled','failed')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    source_root TEXT,
    plan_path TEXT,
    plan_revision TEXT,
    file_count INTEGER NOT NULL DEFAULT 0,
    total_bytes INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS occurrences (
    occurrence_id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES assets(asset_id),
    session_id TEXT REFERENCES import_sessions(session_id),
    original_name TEXT NOT NULL,
    source_path TEXT NOT NULL,
    source_modified_ms INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS external_sources (
    source_id TEXT PRIMARY KEY,
    root_path TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS external_index_sessions (
    session_id TEXT PRIMARY KEY,
    state TEXT NOT NULL CHECK(state IN ('planned','indexing','completed','cancelled','failed')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    source_root TEXT NOT NULL,
    plan_path TEXT NOT NULL,
    plan_revision TEXT NOT NULL,
    file_count INTEGER NOT NULL DEFAULT 0,
    total_bytes INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS replicas (
    replica_id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES assets(asset_id),
    role TEXT NOT NULL CHECK(role IN ('original','backup','working','archive','external')),
    library_id TEXT,
    external_source_id TEXT,
    root_path TEXT,
    relative_path TEXT,
    checksum TEXT NOT NULL CHECK(length(checksum) = 64),
    integrity_state TEXT NOT NULL CHECK(integrity_state IN ('copy_verified','backup_verified','pending','failed','unknown','needs_review')),
    availability_state TEXT NOT NULL CHECK(availability_state IN ('online','offline','unknown')),
    verified_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_occurrences_asset ON occurrences(asset_id);
  CREATE INDEX IF NOT EXISTS idx_replicas_asset ON replicas(asset_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_occurrence_source_identity ON occurrences(asset_id, source_path);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_replica_location ON replicas(asset_id, role, relative_path);
  CREATE TABLE IF NOT EXISTS import_items (
    session_id TEXT NOT NULL REFERENCES import_sessions(session_id),
    relative_path TEXT NOT NULL,
    sha256 TEXT NOT NULL CHECK(length(sha256) = 64),
    state TEXT NOT NULL CHECK(state IN ('copy_verified','failed','skipped','needs_review')),
    message TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY(session_id, relative_path)
  );
  CREATE TABLE IF NOT EXISTS favorites (
    asset_id TEXT PRIMARY KEY REFERENCES assets(asset_id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS library_labels (
    label_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('event','topic')),
    created_at TEXT NOT NULL,
    UNIQUE(kind, normalized_name)
  );
  CREATE TABLE IF NOT EXISTS asset_labels (
    asset_id TEXT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
    label_id TEXT NOT NULL REFERENCES library_labels(label_id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY(asset_id, label_id)
  );
  CREATE TABLE IF NOT EXISTS label_changes (
    change_id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
    label_id TEXT NOT NULL REFERENCES library_labels(label_id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK(action IN ('added','removed')),
    changed_at TEXT NOT NULL,
    undone_at TEXT
  );
  CREATE TABLE IF NOT EXISTS label_operations (
    operation_id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK(kind IN ('event','topic')),
    action TEXT NOT NULL CHECK(action IN ('added','removed','renamed','merged','split')),
    name TEXT NOT NULL,
    previous_name TEXT,
    affected_asset_count INTEGER NOT NULL DEFAULT 0 CHECK(affected_asset_count >= 0),
    details_json TEXT NOT NULL,
    changed_at TEXT NOT NULL,
    undone_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_label_operations_history ON label_operations(changed_at, operation_id);
  INSERT OR IGNORE INTO schema_migrations(version, applied_at)
    VALUES (1, datetime('now'));
`);

const sessionColumns = new Set((db.prepare('PRAGMA table_info(import_sessions)').all() as Array<{ name: string }>).map((column) => column.name));
for (const [name, declaration] of [
  ['source_root', 'TEXT'],
  ['plan_path', 'TEXT'],
  ['plan_revision', 'TEXT'],
  ['file_count', 'INTEGER NOT NULL DEFAULT 0'],
  ['total_bytes', 'INTEGER NOT NULL DEFAULT 0'],
] as const) {
  if (!sessionColumns.has(name)) db.exec(`ALTER TABLE import_sessions ADD COLUMN ${name} ${declaration}`);
}
const assetColumns = new Set((db.prepare('PRAGMA table_info(assets)').all() as Array<{ name: string }>).map((column) => column.name));
if (!assetColumns.has('media_health')) db.exec("ALTER TABLE assets ADD COLUMN media_health TEXT NOT NULL DEFAULT 'not-probed' CHECK(media_health IN ('not-probed','valid','invalid','unavailable','needs-review'))");
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (2, ?)').run(new Date().toISOString());
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (3, ?)').run(new Date().toISOString());
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (4, ?)').run(new Date().toISOString());
const replicaColumns = new Set((db.prepare('PRAGMA table_info(replicas)').all() as Array<{ name: string }>).map((column) => column.name));
if (!replicaColumns.has('external_source_id')) db.exec('ALTER TABLE replicas ADD COLUMN external_source_id TEXT');
if (!replicaColumns.has('root_path')) db.exec('ALTER TABLE replicas ADD COLUMN root_path TEXT');
db.exec(`DROP INDEX IF EXISTS idx_replica_location;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_replica_location ON replicas(asset_id, role, relative_path, COALESCE(external_source_id, ''), COALESCE(root_path, ''));
  CREATE INDEX IF NOT EXISTS idx_external_index_state ON external_index_sessions(state, updated_at);
`);
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (5, ?)').run(new Date().toISOString());
const legacyLabelChanges = db.prepare(`SELECT c.change_id AS operationId,c.asset_id AS assetId,c.label_id AS labelId,c.action,l.name,l.kind,c.changed_at AS changedAt,c.undone_at AS undoneAt
  FROM label_changes c JOIN library_labels l ON l.label_id=c.label_id ORDER BY c.changed_at,c.rowid`).all() as Array<{
  operationId: string; assetId: string; labelId: string; action: 'added' | 'removed'; name: string; kind: 'event' | 'topic'; changedAt: string; undoneAt: string | null;
}>;
const copyLegacyLabelChange = db.prepare(`INSERT OR IGNORE INTO label_operations(operation_id,kind,action,name,affected_asset_count,details_json,changed_at,undone_at)
  VALUES(?,?,?,?,1,?,?,?)`);
for (const change of legacyLabelChanges) {
  copyLegacyLabelChange.run(change.operationId, change.kind, change.action, change.name,
    JSON.stringify({ assetId: change.assetId, labelId: change.labelId, action: change.action, createdLabel: false }), change.changedAt, change.undoneAt);
}
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (6, ?)').run(new Date().toISOString());
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (7, ?)').run(new Date().toISOString());
db.exec(`
  CREATE TABLE IF NOT EXISTS content_projects (
    project_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    page_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS project_assets (
    project_id TEXT NOT NULL REFERENCES content_projects(project_id) ON DELETE CASCADE,
    asset_id TEXT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY(project_id, asset_id)
  );
  CREATE INDEX IF NOT EXISTS idx_project_assets_order ON project_assets(project_id, position);
`);
db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (8, ?)').run(new Date().toISOString());

initializeStudio(db);
initializeProduction(db);

const snapshot = () => ({
  assets: (db.prepare('SELECT COUNT(*) AS count FROM assets').get() as { count: number }).count,
  occurrences: (db.prepare('SELECT COUNT(*) AS count FROM occurrences').get() as { count: number }).count,
});

function requireString(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  if (typeof value !== 'string' || value.length === 0) throw new Error(`مقدار ${key} معتبر نیست.`);
  return value;
}

function parseLabel(payload: Record<string, unknown>) {
  const assetId = requireString(payload, 'assetId');
  const name = typeof payload.name === 'string' ? payload.name.trim().normalize('NFKC') : '';
  const kind = payload.kind;
  if (!/^[0-9a-f-]{36}$/i.test(assetId) || name.length < 1 || name.length > 64 || /[\u0000-\u001f\u007f]/u.test(name)) {
    throw new Error('نام رویداد یا موضوع معتبر نیست.');
  }
  if (kind !== 'event' && kind !== 'topic') throw new Error('نوع برچسب معتبر نیست.');
  return { assetId, name, normalizedName: name.toLocaleLowerCase(), kind: kind as 'event' | 'topic' };
}

function parseLabelReference(payload: Record<string, unknown>, nameKey = 'name') {
  const name = typeof payload[nameKey] === 'string' ? String(payload[nameKey]).trim().normalize('NFKC') : '';
  const kind = payload.kind;
  if (name.length < 1 || name.length > 64 || /[\u0000-\u001f\u007f]/u.test(name)) throw new Error('نام رویداد یا موضوع معتبر نیست.');
  if (kind !== 'event' && kind !== 'topic') throw new Error('نوع دسته‌بندی معتبر نیست.');
  return { name, normalizedName: name.toLocaleLowerCase(), kind };
}

function saveLabelOperation(input: {
  kind: 'event' | 'topic';
  action: 'added' | 'removed' | 'renamed' | 'merged' | 'split';
  name: string;
  previousName?: string;
  affectedAssetCount: number;
  details: Record<string, unknown>;
  changedAt?: string;
  operationId?: string;
}): void {
  db.prepare(`INSERT INTO label_operations(operation_id,kind,action,name,previous_name,affected_asset_count,details_json,changed_at)
    VALUES(?,?,?,?,?,?,?,?)`).run(input.operationId ?? randomUUID(), input.kind, input.action, input.name, input.previousName ?? null,
    input.affectedAssetCount, JSON.stringify(input.details), input.changedAt ?? new Date().toISOString());
}

function listAssets(payload: Record<string, unknown>) {
  const search = typeof payload.search === 'string' ? payload.search.trim() : '';
  const mediaKind = payload.mediaKind;
  const favoritesOnly = payload.favoritesOnly;
  const labelFilters = payload.labelFilters;
  const offset = Number(payload.offset);
  const limit = Number(payload.limit);
  if (search.length > 120) throw new Error('عبارت جست‌وجو بیش از حد طولانی است.');
  if (!['all', 'video', 'image', 'audio'].includes(String(mediaKind))) throw new Error('فیلتر نوع رسانه معتبر نیست.');
  if (typeof favoritesOnly !== 'boolean') throw new Error('فیلتر منتخب‌ها معتبر نیست.');
  if (!Array.isArray(labelFilters) || labelFilters.length > 2 || labelFilters.some((label) => !label || typeof label !== 'object' ||
      (label.kind !== 'event' && label.kind !== 'topic') || typeof label.name !== 'string' || label.name.trim().length < 1 || label.name.length > 64)) {
    throw new Error('فیلتر رویداد یا موضوع معتبر نیست.');
  }
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10_000_000) throw new Error('شمارهٔ صفحه معتبر نیست.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new Error('اندازهٔ صفحه معتبر نیست.');

  const where: string[] = ["a.media_kind <> 'companion'"];
  const params: Array<string | number> = [];
  if (search) {
    where.push(`(instr(lower(o.original_name), lower(?)) > 0 OR instr(lower(COALESCE(r.relative_path, '')), lower(?)) > 0)`);
    params.push(search, search);
  }
  if (mediaKind !== 'all') {
    where.push('a.media_kind = ?');
    params.push(String(mediaKind));
  }
  if (favoritesOnly) where.push('EXISTS (SELECT 1 FROM favorites f WHERE f.asset_id=a.asset_id)');
  for (const label of labelFilters as Array<{ kind: 'event' | 'topic'; name: string }>) {
    where.push(`EXISTS (SELECT 1 FROM asset_labels af JOIN library_labels lf ON lf.label_id=af.label_id
      WHERE af.asset_id=a.asset_id AND lf.kind=? AND lf.normalized_name=?)`);
    params.push(label.kind, label.name.trim().normalize('NFKC').toLocaleLowerCase());
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const currentLibraryId = workerData.libraryId ?? null;
  const count = db.prepare(`SELECT COUNT(*) AS total
    FROM assets a
    LEFT JOIN occurrences o ON o.occurrence_id=(SELECT o2.occurrence_id FROM occurrences o2 WHERE o2.asset_id=a.asset_id ORDER BY o2.created_at DESC LIMIT 1)
    LEFT JOIN replicas r ON r.replica_id=(SELECT r2.replica_id FROM replicas r2 WHERE r2.asset_id=a.asset_id
      AND ((r2.role='original' AND (? IS NULL OR r2.library_id=?)) OR r2.role='external')
      ORDER BY CASE WHEN r2.role='original' THEN 0 ELSE 1 END,r2.created_at DESC LIMIT 1)
    LEFT JOIN external_sources es ON es.source_id=r.external_source_id
    ${whereSql}`).get(currentLibraryId, currentLibraryId, ...params) as { total: number };
  const items = db.prepare(`SELECT a.asset_id AS assetId, o.original_name AS fileName,
      r.relative_path AS relativePath, a.size_bytes AS sizeBytes, a.media_kind AS mediaKind,
      a.media_health AS mediaHealth, o.source_modified_ms AS modifiedMs,
      es.root_path AS sourceRoot, es.display_name AS externalSourceName, es.source_id AS externalSourceId,
      CASE WHEN EXISTS (SELECT 1 FROM favorites f WHERE f.asset_id=a.asset_id) THEN 1 ELSE 0 END AS favorite,
      COALESCE(r.availability_state, 'unknown') AS availability
    FROM assets a
    LEFT JOIN occurrences o ON o.occurrence_id=(SELECT o2.occurrence_id FROM occurrences o2 WHERE o2.asset_id=a.asset_id ORDER BY o2.created_at DESC LIMIT 1)
    LEFT JOIN replicas r ON r.replica_id=(SELECT r2.replica_id FROM replicas r2 WHERE r2.asset_id=a.asset_id
      AND ((r2.role='original' AND (? IS NULL OR r2.library_id=?)) OR r2.role='external')
      ORDER BY CASE WHEN r2.role='original' THEN 0 ELSE 1 END,r2.created_at DESC LIMIT 1)
    LEFT JOIN external_sources es ON es.source_id=r.external_source_id
    ${whereSql}
    ORDER BY COALESCE(o.source_modified_ms, 0) DESC, a.created_at DESC, a.asset_id
    LIMIT ? OFFSET ?`).all(currentLibraryId, currentLibraryId, ...params, limit, offset) as Array<Record<string, unknown>>;
  const labelsByAsset = new Map<string, Array<{ name: string; kind: 'event' | 'topic' }>>();
  if (items.length > 0) {
    const ids = items.map((item) => String(item.assetId));
    const labels = db.prepare(`SELECT al.asset_id AS assetId,l.name,l.kind FROM asset_labels al
      JOIN library_labels l ON l.label_id=al.label_id WHERE al.asset_id IN (${ids.map(() => '?').join(',')})
      ORDER BY l.kind,l.name`).all(...ids) as Array<{ assetId: string; name: string; kind: 'event' | 'topic' }>;
    for (const label of labels) labelsByAsset.set(label.assetId, [...(labelsByAsset.get(label.assetId) ?? []), { name: label.name, kind: label.kind }]);
  }
  return {
    items: items.map((item) => ({ ...item, favorite: item.favorite === 1, labels: labelsByAsset.get(String(item.assetId)) ?? [] })),
    total: count.total,
    offset,
    limit,
  };
}

function handleCommand(request: CatalogRequest): unknown {
  const payload = request.payload ?? {};
  if (request.command === 'studio') return studioCommand(db, payload);
  if (request.command === 'production') return productionCommand(db, payload);
  if (request.command === 'snapshot') return snapshot();
  if (request.command === 'list-assets') return listAssets(payload);
  if (request.command === 'list-projects') {
    return db.prepare(`SELECT p.project_id AS projectId,p.name,p.page_name AS pageName,p.created_at AS createdAt,
      COUNT(pa.asset_id) AS assetCount FROM content_projects p LEFT JOIN project_assets pa ON pa.project_id=p.project_id
      GROUP BY p.project_id ORDER BY p.created_at DESC,p.project_id`).all();
  }
  if (request.command === 'create-project') {
    const name = typeof payload.name === 'string' ? payload.name.trim().normalize('NFKC') : '';
    const pageName = typeof payload.pageName === 'string' ? payload.pageName.trim().normalize('NFKC') : '';
    if (!name || name.length > 80 || !pageName || pageName.length > 80 || /[\u0000-\u001f\u007f]/u.test(name + pageName)) {
      throw new Error('نام پروژه و صفحه باید بین ۱ تا ۸۰ نویسه باشند.');
    }
    const projectId = randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare('INSERT INTO content_projects(project_id,name,page_name,created_at) VALUES(?,?,?,?)').run(projectId, name, pageName, createdAt);
    return { projectId, name, pageName, createdAt, assetCount: 0 };
  }
  if (request.command === 'list-project-assets') {
    const projectId = requireString(payload, 'projectId');
    if (!/^[0-9a-f-]{36}$/i.test(projectId)) throw new Error('شناسهٔ پروژه معتبر نیست.');
    if (!db.prepare('SELECT 1 FROM content_projects WHERE project_id=?').get(projectId)) throw new Error('پروژه پیدا نشد.');
    return db.prepare(`SELECT a.asset_id AS assetId,o.original_name AS fileName,a.media_kind AS mediaKind,
      a.size_bytes AS sizeBytes,pa.added_at AS addedAt FROM project_assets pa JOIN assets a ON a.asset_id=pa.asset_id
      LEFT JOIN occurrences o ON o.occurrence_id=(SELECT o2.occurrence_id FROM occurrences o2 WHERE o2.asset_id=a.asset_id ORDER BY o2.created_at DESC LIMIT 1)
      WHERE pa.project_id=? ORDER BY pa.position,pa.asset_id`).all(projectId);
  }
  if (request.command === 'add-project-assets') {
    const projectId = requireString(payload, 'projectId');
    const ids = payload.assetIds;
    if (!/^[0-9a-f-]{36}$/i.test(projectId) || !Array.isArray(ids) || ids.length < 1 || ids.length > 5000
      || ids.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))) throw new Error('فهرست رسانه‌های پروژه معتبر نیست.');
    if (!db.prepare('SELECT 1 FROM content_projects WHERE project_id=?').get(projectId)) throw new Error('پروژه پیدا نشد.');
    const uniqueIds = [...new Set(ids as string[])];
    const existingAssets = db.prepare(`SELECT COUNT(*) AS count FROM assets WHERE asset_id IN (${uniqueIds.map(() => '?').join(',')})`).get(...uniqueIds) as { count: number };
    if (existingAssets.count !== uniqueIds.length) throw new Error('یکی از رسانه‌های انتخاب‌شده پیدا نشد.');
    return db.transaction(() => {
      let position = (db.prepare('SELECT COALESCE(MAX(position), -1) AS value FROM project_assets WHERE project_id=?').get(projectId) as { value: number }).value + 1;
      let added = 0;
      const insert = db.prepare('INSERT OR IGNORE INTO project_assets(project_id,asset_id,added_at,position) VALUES(?,?,?,?)');
      for (const assetId of uniqueIds) {
        const result = insert.run(projectId, assetId, new Date().toISOString(), position);
        if (result.changes) { added += 1; position += 1; }
      }
      const total = (db.prepare('SELECT COUNT(*) AS count FROM project_assets WHERE project_id=?').get(projectId) as { count: number }).count;
      return { added, total };
    })();
  }
  if (request.command === 'remove-project-asset') {
    const projectId = requireString(payload, 'projectId');
    const assetId = requireString(payload, 'assetId');
    if (!/^[0-9a-f-]{36}$/i.test(projectId) || !/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('شناسهٔ پروژه یا رسانه معتبر نیست.');
    db.prepare('DELETE FROM project_assets WHERE project_id=? AND asset_id=?').run(projectId, assetId);
    return { projectId, assetId };
  }
  if (request.command === 'create-library-label') {
    const { name, normalizedName, kind } = parseLabelReference(payload);
    return db.transaction(() => {
      db.prepare('INSERT OR IGNORE INTO library_labels(label_id,name,normalized_name,kind,created_at) VALUES(?,?,?,?,?)')
        .run(randomUUID(), name, normalizedName, kind, new Date().toISOString());
      return db.prepare('SELECT name,kind FROM library_labels WHERE kind=? AND normalized_name=?').get(kind, normalizedName);
    })();
  }
  if (request.command === 'list-library-labels') {
    return db.prepare(`SELECT l.name,l.kind,COUNT(DISTINCT CASE WHEN a.media_kind<>'companion' THEN al.asset_id END) AS assetCount FROM library_labels l
      LEFT JOIN asset_labels al ON al.label_id=l.label_id LEFT JOIN assets a ON a.asset_id=al.asset_id
      GROUP BY l.label_id ORDER BY l.kind,l.name`).all() as Array<{ name: string; kind: 'event' | 'topic'; assetCount: number }>;
  }
  if (request.command === 'get-asset-location') {
    const assetId = requireString(payload, 'assetId');
    if (!/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('شناسهٔ رسانه معتبر نیست.');
    return db.prepare(`SELECT a.asset_id AS assetId,a.sha256 AS sha256,a.media_kind AS mediaKind,
        o.original_name AS fileName,r.relative_path AS relativePath,es.root_path AS sourceRoot,
        r.role AS replicaRole,r.integrity_state AS integrityState,r.availability_state AS storedAvailability
      FROM assets a
      LEFT JOIN occurrences o ON o.occurrence_id=(SELECT o2.occurrence_id FROM occurrences o2 WHERE o2.asset_id=a.asset_id ORDER BY o2.created_at DESC LIMIT 1)
      LEFT JOIN replicas r ON r.replica_id=(SELECT r2.replica_id FROM replicas r2 WHERE r2.asset_id=a.asset_id
        AND ((r2.role='original' AND (? IS NULL OR r2.library_id=?)) OR r2.role='external')
        ORDER BY CASE WHEN r2.role='original' THEN 0 ELSE 1 END,r2.created_at DESC LIMIT 1)
      LEFT JOIN external_sources es ON es.source_id=r.external_source_id
      WHERE a.asset_id=?`).get(workerData.libraryId ?? null, workerData.libraryId ?? null, assetId) ?? null;
  }
  if (request.command === 'set-asset-favorite') {
    const assetId = requireString(payload, 'assetId');
    const favorite = payload.favorite;
    if (!/^[0-9a-f-]{36}$/i.test(assetId) || typeof favorite !== 'boolean') throw new Error('درخواست تغییر منتخب معتبر نیست.');
    const exists = db.prepare('SELECT 1 FROM assets WHERE asset_id=?').get(assetId);
    if (!exists) throw new Error('این رسانه در کتابخانه پیدا نشد.');
    if (favorite) db.prepare('INSERT OR IGNORE INTO favorites(asset_id,created_at) VALUES(?,?)').run(assetId, new Date().toISOString());
    else db.prepare('DELETE FROM favorites WHERE asset_id=?').run(assetId);
    return { assetId, favorite };
  }
  if (request.command === 'add-asset-label' || request.command === 'remove-asset-label') {
    const { assetId, name, normalizedName, kind } = parseLabel(payload);
    if (!db.prepare('SELECT 1 FROM assets WHERE asset_id=?').get(assetId)) throw new Error('این رسانه در کتابخانه پیدا نشد.');
    const mutate = db.transaction(() => {
      let createdLabel = false;
      if (request.command === 'add-asset-label') {
        const existed = db.prepare('SELECT 1 FROM library_labels WHERE kind=? AND normalized_name=?').get(kind, normalizedName);
        db.prepare('INSERT OR IGNORE INTO library_labels(label_id,name,normalized_name,kind,created_at) VALUES(?,?,?,?,?)')
          .run(randomUUID(), name, normalizedName, kind, new Date().toISOString());
        createdLabel = !existed;
      }
      const label = db.prepare('SELECT label_id AS labelId,name,kind FROM library_labels WHERE kind=? AND normalized_name=?')
        .get(kind, normalizedName) as { labelId: string; name: string; kind: 'event' | 'topic' } | undefined;
      if (!label) return { name, kind, changed: false };
      const action = request.command === 'add-asset-label' ? 'added' : 'removed';
      let changed = false;
      if (request.command === 'add-asset-label') {
        const result = db.prepare('INSERT OR IGNORE INTO asset_labels(asset_id,label_id,created_at) VALUES(?,?,?)')
          .run(assetId, label.labelId, new Date().toISOString());
        changed = result.changes === 1;
      } else {
        const result = db.prepare('DELETE FROM asset_labels WHERE asset_id=? AND label_id=?').run(assetId, label.labelId);
        changed = result.changes === 1;
      }
      if (changed) saveLabelOperation({ kind, action, name: label.name, affectedAssetCount: 1, details: { assetId, labelId: label.labelId, action, createdLabel } });
      return { name: label.name, kind: label.kind, changed };
    });
    return mutate();
  }
  if (request.command === 'rename-library-label') {
    const current = parseLabelReference(payload);
    const next = parseLabelReference({ name: payload.newName, kind: current.kind });
    const rename = db.transaction(() => {
      const label = db.prepare(`SELECT label_id AS labelId,name,normalized_name AS normalizedName,kind
        FROM library_labels WHERE kind=? AND normalized_name=?`).get(current.kind, current.normalizedName) as {
        labelId: string; name: string; normalizedName: string; kind: 'event' | 'topic';
      } | undefined;
      if (!label) throw new Error('این دسته‌بندی دیگر در کتابخانه وجود ندارد.');
      if (label.normalizedName === next.normalizedName && label.name === next.name) return { changed: false, name: label.name, kind: label.kind };
      const duplicate = db.prepare('SELECT 1 FROM library_labels WHERE kind=? AND normalized_name=? AND label_id<>?')
        .get(current.kind, next.normalizedName, label.labelId);
      if (duplicate) throw new Error('دسته‌بندی دیگری با این نام وجود دارد.');
      const affectedAssetCount = (db.prepare('SELECT COUNT(*) AS count FROM asset_labels WHERE label_id=?').get(label.labelId) as { count: number }).count;
      db.prepare('UPDATE library_labels SET name=?,normalized_name=? WHERE label_id=?').run(next.name, next.normalizedName, label.labelId);
      saveLabelOperation({ kind: label.kind, action: 'renamed', name: next.name, previousName: label.name, affectedAssetCount,
        details: { labelId: label.labelId, beforeName: label.name, beforeNormalizedName: label.normalizedName } });
      return { changed: true, name: next.name, kind: label.kind };
    });
    return rename();
  }
  if (request.command === 'merge-library-labels') {
    const source = parseLabelReference({ name: payload.sourceName, kind: payload.kind });
    const target = parseLabelReference({ name: payload.targetName, kind: payload.kind });
    const merge = db.transaction(() => {
      const readLabel = (normalizedName: string) => db.prepare(`SELECT label_id AS labelId,name,normalized_name AS normalizedName,kind,created_at AS createdAt
        FROM library_labels WHERE kind=? AND normalized_name=?`).get(source.kind, normalizedName) as {
        labelId: string; name: string; normalizedName: string; kind: 'event' | 'topic'; createdAt: string;
      } | undefined;
      const sourceLabel = readLabel(source.normalizedName);
      const targetLabel = readLabel(target.normalizedName);
      if (!sourceLabel || !targetLabel) throw new Error('یکی از دسته‌بندی‌ها دیگر در کتابخانه وجود ندارد.');
      if (sourceLabel.labelId === targetLabel.labelId) throw new Error('برای ادغام، دو دسته‌بندی متفاوت انتخاب کنید.');
      const sourceMemberships = db.prepare('SELECT asset_id AS assetId,created_at AS createdAt FROM asset_labels WHERE label_id=? ORDER BY asset_id')
        .all(sourceLabel.labelId) as Array<{ assetId: string; createdAt: string }>;
      const addedTargetMemberships: Array<{ assetId: string; createdAt: string }> = [];
      for (const membership of sourceMemberships) {
        const exists = db.prepare('SELECT 1 FROM asset_labels WHERE asset_id=? AND label_id=?').get(membership.assetId, targetLabel.labelId);
        if (!exists) {
          db.prepare('INSERT INTO asset_labels(asset_id,label_id,created_at) VALUES(?,?,?)').run(membership.assetId, targetLabel.labelId, membership.createdAt);
          addedTargetMemberships.push(membership);
        }
      }
      db.prepare('DELETE FROM library_labels WHERE label_id=?').run(sourceLabel.labelId);
      saveLabelOperation({ kind: sourceLabel.kind, action: 'merged', name: targetLabel.name, previousName: sourceLabel.name,
        affectedAssetCount: sourceMemberships.length,
        details: { sourceLabel, targetLabelId: targetLabel.labelId, sourceMemberships, addedTargetMemberships } });
      return { changed: true, name: targetLabel.name, kind: sourceLabel.kind, affectedAssetCount: sourceMemberships.length };
    });
    return merge();
  }
  if (request.command === 'split-library-label') {
    const source = parseLabelReference(payload);
    const next = parseLabelReference({ name: payload.newName, kind: source.kind });
    const assetIds = payload.assetIds;
    if (!Array.isArray(assetIds) || assetIds.length < 1 || assetIds.length > 5000 || assetIds.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) || new Set(assetIds).size !== assetIds.length) {
      throw new Error('انتخاب رسانه‌ها برای جداسازی معتبر نیست.');
    }
    const split = db.transaction(() => {
      const sourceLabel = db.prepare(`SELECT label_id AS labelId,name,normalized_name AS normalizedName,kind
        FROM library_labels WHERE kind=? AND normalized_name=?`).get(source.kind, source.normalizedName) as {
        labelId: string; name: string; normalizedName: string; kind: 'event' | 'topic';
      } | undefined;
      if (!sourceLabel) throw new Error('این دسته‌بندی دیگر در کتابخانه وجود ندارد.');
      if (sourceLabel.normalizedName === next.normalizedName) throw new Error('نام دسته‌بندی تازه باید با نام فعلی فرق داشته باشد.');
      if (db.prepare('SELECT 1 FROM library_labels WHERE kind=? AND normalized_name=?').get(source.kind, next.normalizedName)) throw new Error('دسته‌بندی دیگری با این نام وجود دارد.');
      const placeholders = assetIds.map(() => '?').join(',');
      const memberships = db.prepare(`SELECT asset_id AS assetId,created_at AS createdAt FROM asset_labels
        WHERE label_id=? AND asset_id IN (${placeholders}) ORDER BY asset_id`).all(sourceLabel.labelId, ...assetIds) as Array<{ assetId: string; createdAt: string }>;
      if (memberships.length !== assetIds.length) throw new Error('بعضی از رسانه‌های انتخاب‌شده دیگر عضو این دسته‌بندی نیستند؛ فهرست را تازه کنید.');
      const newLabel = { labelId: randomUUID(), name: next.name, normalizedName: next.normalizedName, kind: source.kind, createdAt: new Date().toISOString() };
      db.prepare('INSERT INTO library_labels(label_id,name,normalized_name,kind,created_at) VALUES(?,?,?,?,?)')
        .run(newLabel.labelId, newLabel.name, newLabel.normalizedName, newLabel.kind, newLabel.createdAt);
      for (const membership of memberships) {
        db.prepare('DELETE FROM asset_labels WHERE asset_id=? AND label_id=?').run(membership.assetId, sourceLabel.labelId);
        db.prepare('INSERT INTO asset_labels(asset_id,label_id,created_at) VALUES(?,?,?)').run(membership.assetId, newLabel.labelId, membership.createdAt);
      }
      saveLabelOperation({ kind: sourceLabel.kind, action: 'split', name: newLabel.name, previousName: sourceLabel.name,
        affectedAssetCount: memberships.length, details: { sourceLabelId: sourceLabel.labelId, newLabel, memberships } });
      return { changed: true, name: newLabel.name, kind: sourceLabel.kind, affectedAssetCount: memberships.length };
    });
    return split();
  }
  if (request.command === 'get-last-label-change') {
    const row = db.prepare(`SELECT action,name,previous_name AS previousName,kind,affected_asset_count AS affectedAssetCount
      FROM label_operations WHERE undone_at IS NULL ORDER BY changed_at DESC,rowid DESC LIMIT 1`).get() as {
      action: 'added' | 'removed' | 'renamed' | 'merged' | 'split'; name: string; previousName: string | null; kind: 'event' | 'topic'; affectedAssetCount: number;
    } | undefined;
    return row ? { ...row, previousName: row.previousName ?? undefined } : null;
  }
  if (request.command === 'undo-last-label-change') {
    const undo = db.transaction(() => {
      const change = db.prepare(`SELECT operation_id AS operationId,action,name,previous_name AS previousName,kind,
          affected_asset_count AS affectedAssetCount,details_json AS detailsJson
        FROM label_operations WHERE undone_at IS NULL ORDER BY changed_at DESC,rowid DESC LIMIT 1`).get() as {
        operationId: string; action: 'added' | 'removed' | 'renamed' | 'merged' | 'split'; name: string; previousName: string | null;
        kind: 'event' | 'topic'; affectedAssetCount: number; detailsJson: string;
      } | undefined;
      if (!change) return null;
      const details = JSON.parse(change.detailsJson) as Record<string, unknown>;
      if (change.action === 'added' || change.action === 'removed') {
        const assetId = String(details.assetId);
        const labelId = String(details.labelId);
        if (change.action === 'added') {
          db.prepare('DELETE FROM asset_labels WHERE asset_id=? AND label_id=?').run(assetId, labelId);
          if (details.createdLabel === true) db.prepare(`DELETE FROM library_labels WHERE label_id=?
            AND NOT EXISTS (SELECT 1 FROM asset_labels WHERE label_id=?)`).run(labelId, labelId);
        } else {
          db.prepare('INSERT OR IGNORE INTO asset_labels(asset_id,label_id,created_at) VALUES(?,?,?)').run(assetId, labelId, new Date().toISOString());
        }
      } else if (change.action === 'renamed') {
        db.prepare('UPDATE library_labels SET name=?,normalized_name=? WHERE label_id=?')
          .run(String(details.beforeName), String(details.beforeNormalizedName), String(details.labelId));
      } else if (change.action === 'merged') {
        const sourceLabel = details.sourceLabel as { labelId: string; name: string; normalizedName: string; kind: 'event' | 'topic'; createdAt: string };
        const sourceMemberships = details.sourceMemberships as Array<{ assetId: string; createdAt: string }>;
        const addedTargetMemberships = details.addedTargetMemberships as Array<{ assetId: string }>;
        for (const membership of addedTargetMemberships) db.prepare('DELETE FROM asset_labels WHERE asset_id=? AND label_id=?')
          .run(membership.assetId, String(details.targetLabelId));
        db.prepare('INSERT INTO library_labels(label_id,name,normalized_name,kind,created_at) VALUES(?,?,?,?,?)')
          .run(sourceLabel.labelId, sourceLabel.name, sourceLabel.normalizedName, sourceLabel.kind, sourceLabel.createdAt);
        for (const membership of sourceMemberships) db.prepare('INSERT INTO asset_labels(asset_id,label_id,created_at) VALUES(?,?,?)')
          .run(membership.assetId, sourceLabel.labelId, membership.createdAt);
      } else {
        const newLabel = details.newLabel as { labelId: string };
        const memberships = details.memberships as Array<{ assetId: string; createdAt: string }>;
        for (const membership of memberships) {
          db.prepare('DELETE FROM asset_labels WHERE asset_id=? AND label_id=?').run(membership.assetId, newLabel.labelId);
          db.prepare('INSERT INTO asset_labels(asset_id,label_id,created_at) VALUES(?,?,?)').run(membership.assetId, String(details.sourceLabelId), membership.createdAt);
        }
        db.prepare('DELETE FROM library_labels WHERE label_id=?').run(newLabel.labelId);
      }
      db.prepare('UPDATE label_operations SET undone_at=? WHERE operation_id=?').run(new Date().toISOString(), change.operationId);
      return { action: change.action, name: change.name, previousName: change.previousName ?? undefined, kind: change.kind, affectedAssetCount: change.affectedAssetCount };
    });
    return undo();
  }
  if (request.command === 'create-external-index-session') {
    const sessionId = requireString(payload, 'sessionId');
    const sourceRoot = requireString(payload, 'sourceRoot');
    const planPath = requireString(payload, 'planPath');
    const revision = requireString(payload, 'revision');
    const fileCount = Number(payload.fileCount);
    const totalBytes = Number(payload.totalBytes);
    if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !path.isAbsolute(sourceRoot) || !path.isAbsolute(planPath) ||
        !/^[a-f0-9]{64}$/i.test(revision) || !Number.isSafeInteger(fileCount) || fileCount < 0 || !Number.isSafeInteger(totalBytes) || totalBytes < 0) {
      throw new Error('طرح index آرشیو معتبر نیست.');
    }
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO external_index_sessions(session_id,state,created_at,updated_at,source_root,plan_path,plan_revision,file_count,total_bytes)
      VALUES(?,'planned',?,?,?,?,?,?,?)
      ON CONFLICT(session_id) DO UPDATE SET updated_at=excluded.updated_at
      WHERE external_index_sessions.plan_revision=excluded.plan_revision`).run(sessionId, now, now, sourceRoot, planPath, revision, fileCount, totalBytes);
    const row = db.prepare('SELECT plan_revision AS revision FROM external_index_sessions WHERE session_id=?').get(sessionId) as { revision: string } | undefined;
    if (!row || row.revision !== revision) throw new Error('شناسهٔ طرح با آرشیو دیگری برخورد دارد.');
    return { sessionId, state: 'planned' };
  }
  if (request.command === 'update-external-index-session') {
    const sessionId = requireString(payload, 'sessionId');
    const state = requireString(payload, 'state');
    if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !['planned', 'indexing', 'completed', 'cancelled', 'failed'].includes(state)) throw new Error('وضعیت index آرشیو معتبر نیست.');
    const result = db.prepare('UPDATE external_index_sessions SET state=?,updated_at=? WHERE session_id=?').run(state, new Date().toISOString(), sessionId);
    if (result.changes !== 1) throw new Error('نشست index آرشیو پیدا نشد.');
    return { sessionId, state };
  }
  if (request.command === 'register-external-index-file') {
    const sessionId = requireString(payload, 'sessionId');
    const sourceRoot = requireString(payload, 'sourceRoot');
    const relativePath = requireString(payload, 'relativePath');
    const file = payload.file as Record<string, unknown> | undefined;
    if (!file || typeof file !== 'object' || !path.isAbsolute(sourceRoot) || path.isAbsolute(relativePath)) throw new Error('اطلاعات فایل آرشیو معتبر نیست.');
    const absolutePath = path.resolve(sourceRoot, relativePath);
    const pathRelative = path.relative(sourceRoot, absolutePath);
    if (!pathRelative || pathRelative === '..' || pathRelative.startsWith(`..${path.sep}`) || path.isAbsolute(pathRelative)) throw new Error('مسیر فایل آرشیو از پوشهٔ انتخاب‌شده بیرون می‌رود.');
    const name = requireString(file, 'name');
    const sourcePath = requireString(file, 'sourcePath');
    const sha256 = requireString(file, 'sha256');
    const kind = requireString(file, 'kind');
    const size = Number(file.size);
    const modifiedMs = Number(file.modifiedMs);
    if (!/^[a-f0-9]{64}$/i.test(sha256) || !Number.isSafeInteger(size) || size < 0 || !Number.isFinite(modifiedMs) ||
        !['video', 'image', 'audio', 'companion', 'unknown'].includes(kind) || path.resolve(sourcePath).toLowerCase() !== absolutePath.toLowerCase()) {
      throw new Error('مشخصات فایل آرشیو ناسازگار است.');
    }
    const session = db.prepare('SELECT state,source_root AS sourceRoot FROM external_index_sessions WHERE session_id=?').get(sessionId) as { state: string; sourceRoot: string } | undefined;
    if (!session || !['indexing', 'cancelled', 'failed'].includes(session.state) || path.resolve(session.sourceRoot).toLowerCase() !== path.resolve(sourceRoot).toLowerCase()) throw new Error('نشست index آرشیو برای ثبت فایل آماده نیست.');
    const now = new Date().toISOString();
    const register = db.transaction(() => {
      db.prepare('INSERT OR IGNORE INTO external_sources(source_id,root_path,display_name,created_at,last_seen_at) VALUES(?,?,?,?,?)')
        .run(randomUUID(), path.resolve(sourceRoot), path.basename(sourceRoot), now, now);
      const source = db.prepare('SELECT source_id AS sourceId FROM external_sources WHERE root_path=?').get(path.resolve(sourceRoot)) as { sourceId: string } | undefined;
      if (!source) throw new Error('منبع خارجی برای ثبت پیدا نشد.');
      db.prepare("UPDATE replicas SET availability_state='offline' WHERE role='external' AND external_source_id=? AND relative_path=? AND checksum<>?")
        .run(source.sourceId, relativePath, sha256);
      db.prepare('UPDATE external_sources SET last_seen_at=? WHERE source_id=?').run(now, source.sourceId);
      db.prepare('INSERT OR IGNORE INTO assets(asset_id,sha256,size_bytes,media_kind,created_at) VALUES(?,?,?,?,?)')
        .run(randomUUID(), sha256, size, kind, now);
      const asset = db.prepare('SELECT asset_id AS assetId,size_bytes AS size FROM assets WHERE sha256=?').get(sha256) as { assetId: string; size: number } | undefined;
      if (!asset || asset.size !== size) throw new Error('hash آرشیو با اندازهٔ ناسازگار ثبت شده است.');
      db.prepare(`INSERT OR IGNORE INTO occurrences(occurrence_id,asset_id,session_id,original_name,source_path,source_modified_ms,created_at)
        VALUES(?,?,NULL,?,?,?,?)`).run(randomUUID(), asset.assetId, name, sourcePath, Math.trunc(modifiedMs), now);
      db.prepare(`INSERT OR IGNORE INTO replicas(replica_id,asset_id,role,library_id,external_source_id,relative_path,checksum,integrity_state,availability_state,verified_at,created_at)
        VALUES(?,?,'external',NULL,?,?,?,'unknown','online',NULL,?)`)
        .run(randomUUID(), asset.assetId, source.sourceId, relativePath, sha256, now);
      return { assetId: asset.assetId, sourceId: source.sourceId };
    });
    return register();
  }
  if (request.command === 'list-recoverable-external-indexes') {
    return db.prepare(`SELECT session_id AS planId,state,file_count AS fileCount,total_bytes AS totalBytes,source_root AS sourceRoot,updated_at AS updatedAt
      FROM external_index_sessions WHERE state IN ('planned','indexing','cancelled','failed') ORDER BY updated_at DESC`).all();
  }
  if (request.command === 'list-external-sources') {
    return db.prepare(`SELECT s.source_id AS sourceId,s.root_path AS rootPath,s.display_name AS displayName,
        COUNT(DISTINCT r.asset_id) AS assetCount
      FROM external_sources s LEFT JOIN replicas r ON r.external_source_id=s.source_id AND r.role='external'
      GROUP BY s.source_id ORDER BY s.display_name,s.created_at`).all();
  }
  if (request.command === 'list-external-source-files') {
    const sourceId = requireString(payload, 'sourceId');
    if (!/^[0-9a-f-]{36}$/i.test(sourceId)) throw new Error('شناسهٔ آرشیو معتبر نیست.');
    const source = db.prepare('SELECT root_path AS rootPath FROM external_sources WHERE source_id=?').get(sourceId) as { rootPath: string } | undefined;
    if (!source) throw new Error('آرشیو خارجی در کتابخانه پیدا نشد.');
    return db.prepare(`SELECT asset_id AS assetId,relative_path AS relativePath,checksum,size_bytes AS sizeBytes
      FROM replicas JOIN assets USING(asset_id) WHERE external_source_id=? AND role='external' ORDER BY relative_path`).all(sourceId);
  }
  if (request.command === 'complete-external-source-relink') {
    const sourceId = requireString(payload, 'sourceId');
    const expectedRoot = requireString(payload, 'expectedRoot');
    const newRoot = requireString(payload, 'newRoot');
    const displayName = requireString(payload, 'displayName');
    if (!/^[0-9a-f-]{36}$/i.test(sourceId) || !path.isAbsolute(expectedRoot) || !path.isAbsolute(newRoot) || displayName.length > 260) throw new Error('درخواست اتصال دوبارهٔ آرشیو معتبر نیست.');
    const relink = db.transaction(() => {
      const source = db.prepare('SELECT root_path AS rootPath FROM external_sources WHERE source_id=?').get(sourceId) as { rootPath: string } | undefined;
      if (!source || path.resolve(source.rootPath).toLowerCase() !== path.resolve(expectedRoot).toLowerCase()) throw new Error('محل ثبت‌شدهٔ آرشیو هم‌زمان تغییر کرده است؛ فهرست را دوباره بخوانید.');
      const conflict = db.prepare('SELECT source_id FROM external_sources WHERE root_path=? AND source_id<>?').get(path.resolve(newRoot), sourceId);
      if (conflict) throw new Error('این پوشه از قبل به‌عنوان آرشیو دیگری ثبت شده است.');
      const assets = db.prepare("SELECT DISTINCT asset_id AS assetId FROM replicas WHERE external_source_id=? AND role='external'").all(sourceId) as Array<{ assetId: string }>;
      const occurrences = assets.length
        ? db.prepare(`SELECT occurrence_id AS occurrenceId,asset_id AS assetId,source_path AS sourcePath FROM occurrences WHERE asset_id IN (${assets.map(() => '?').join(',')})`).all(...assets.map((row) => row.assetId)) as Array<{ occurrenceId: string; assetId: string; sourcePath: string }>
        : [];
      const updateOccurrence = db.prepare('UPDATE occurrences SET source_path=? WHERE occurrence_id=?');
      for (const occurrence of occurrences) {
        const relative = path.relative(path.resolve(expectedRoot), path.resolve(occurrence.sourcePath));
        if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) continue;
        const nextPath = path.resolve(newRoot, relative);
        const duplicate = db.prepare('SELECT occurrence_id FROM occurrences WHERE asset_id=? AND source_path=? AND occurrence_id<>?')
          .get(occurrence.assetId, nextPath, occurrence.occurrenceId);
        if (duplicate) throw new Error('برای یکی از فایل‌ها مسیر مقصد از قبل در سابقه وجود دارد؛ ادغام خودکار انجام نشد.');
        updateOccurrence.run(nextPath, occurrence.occurrenceId);
      }
      db.prepare('UPDATE external_sources SET root_path=?,display_name=?,last_seen_at=? WHERE source_id=?')
        .run(path.resolve(newRoot), displayName, new Date().toISOString(), sourceId);
      db.prepare("UPDATE replicas SET availability_state='online' WHERE external_source_id=? AND role='external'").run(sourceId);
      return { sourceId, displayName, rootPath: path.resolve(newRoot), assetCount: assets.length };
    });
    return relink();
  }
  if (request.command === 'create-import-session') {
    const sessionId = requireString(payload, 'sessionId');
    const sourceRoot = requireString(payload, 'sourceRoot');
    const planPath = requireString(payload, 'planPath');
    const revision = requireString(payload, 'revision');
    const fileCount = Number(payload.fileCount);
    const totalBytes = Number(payload.totalBytes);
    if (!Number.isSafeInteger(fileCount) || fileCount < 0 || !Number.isSafeInteger(totalBytes) || totalBytes < 0) {
      throw new Error('اندازهٔ طرح ورود معتبر نیست.');
    }
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO import_sessions(session_id,state,created_at,updated_at,source_root,plan_path,plan_revision,file_count,total_bytes)
      VALUES(?, 'planned', ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET updated_at=excluded.updated_at
      WHERE import_sessions.plan_revision=excluded.plan_revision`).run(sessionId, now, now, sourceRoot, planPath, revision, fileCount, totalBytes);
    const row = db.prepare('SELECT plan_revision FROM import_sessions WHERE session_id=?').get(sessionId) as { plan_revision: string } | undefined;
    if (!row || row.plan_revision !== revision) throw new Error('شناسهٔ نشست ورود با طرح دیگری برخورد دارد.');
    return { sessionId, state: 'planned' };
  }
  if (request.command === 'get-assets-by-hashes') {
    const hashes = payload.hashes;
    if (!Array.isArray(hashes) || hashes.some((hash) => typeof hash !== 'string' || !/^[a-f0-9]{64}$/i.test(hash))) {
      throw new Error('فهرست hashها معتبر نیست.');
    }
    const select = db.prepare(`SELECT a.asset_id AS assetId, a.sha256 AS sha256,
      MAX(CASE WHEN r.role='original' AND r.integrity_state='copy_verified' THEN 1 ELSE 0 END) AS hasOriginal,
      MAX(CASE WHEN r.role='original' AND r.integrity_state='copy_verified' THEN r.relative_path ELSE NULL END) AS relativePath,
      MAX(CASE WHEN r.role='original' AND r.integrity_state='copy_verified' THEN r.checksum ELSE NULL END) AS checksum
      FROM assets a LEFT JOIN replicas r ON r.asset_id=a.asset_id WHERE a.sha256=? GROUP BY a.asset_id`);
    return [...new Set(hashes)].flatMap((hash) => {
      const row = select.get(hash) as { assetId: string; sha256: string; hasOriginal: number; relativePath: string | null; checksum: string | null } | undefined;
      return row ? [{ ...row, hasOriginal: row.hasOriginal === 1 }] : [];
    });
  }
  if (request.command === 'get-asset-status') {
    const sha256 = requireString(payload, 'sha256');
    if (!/^[a-f0-9]{64}$/i.test(sha256)) throw new Error('hash رسانه معتبر نیست.');
    return db.prepare(`SELECT a.sha256, a.media_health AS mediaHealth,
      r.integrity_state AS integrityState, r.availability_state AS availabilityState
      FROM assets a LEFT JOIN replicas r ON r.asset_id=a.asset_id AND r.role='original'
      WHERE a.sha256=? ORDER BY r.created_at DESC LIMIT 1`).get(sha256) ?? null;
  }
  if (request.command === 'register-import-file') {
    const sessionId = requireString(payload, 'sessionId');
    const proposedAssetId = requireString(payload, 'assetId');
    const file = payload.file as Record<string, unknown> | undefined;
    if (!file || typeof file !== 'object') throw new Error('اطلاعات فایل ورود معتبر نیست.');
    const name = requireString(file, 'name');
    const sourcePath = requireString(file, 'sourcePath');
    const sha256 = requireString(file, 'sha256');
    const kind = requireString(file, 'kind');
    const relativePath = typeof payload.relativePath === 'string' ? payload.relativePath : null;
    const size = Number(file.size);
    const modifiedMs = Number(file.modifiedMs);
    if (!/^[a-f0-9]{64}$/i.test(sha256) || !Number.isSafeInteger(size) || size < 0 || !Number.isFinite(modifiedMs)) {
      throw new Error('مشخصات فایل ورود ناسازگار است.');
    }
    const session = db.prepare('SELECT state FROM import_sessions WHERE session_id=?').get(sessionId) as { state: string } | undefined;
    if (!session || !['planned', 'copying'].includes(session.state)) throw new Error('نشست ورود در وضعیت قابل ثبت نیست.');
    const now = new Date().toISOString();
    const register = db.transaction(() => {
      db.prepare(`INSERT OR IGNORE INTO assets(asset_id,sha256,size_bytes,media_kind,created_at) VALUES(?,?,?,?,?)`)
        .run(proposedAssetId, sha256, size, kind, now);
      const asset = db.prepare('SELECT asset_id AS assetId, size_bytes AS size FROM assets WHERE sha256=?').get(sha256) as { assetId: string; size: number } | undefined;
      if (!asset || asset.size !== size) throw new Error('یکسان بودن hash با اندازهٔ متفاوت به بررسی نیاز دارد.');
      db.prepare(`INSERT OR IGNORE INTO occurrences(occurrence_id,asset_id,session_id,original_name,source_path,source_modified_ms,created_at)
        VALUES(?,?,?,?,?,?,?)`).run(randomUUID(), asset.assetId, sessionId, name, sourcePath, Math.trunc(modifiedMs), now);
      if (relativePath) {
        db.prepare(`INSERT OR IGNORE INTO replicas(replica_id,asset_id,role,library_id,relative_path,checksum,integrity_state,availability_state,verified_at,created_at)
          VALUES(?,?,'original',?, ?,?,'copy_verified','online',?,?)`)
          .run(randomUUID(), asset.assetId, workerData.libraryId ?? null, relativePath, sha256, now, now);
      }
      db.prepare(`INSERT INTO import_items(session_id,relative_path,sha256,state,message,updated_at)
        VALUES(?,?,?,'copy_verified',NULL,?)
        ON CONFLICT(session_id,relative_path) DO UPDATE SET sha256=excluded.sha256,state='copy_verified',message=NULL,updated_at=excluded.updated_at`)
        .run(sessionId, String(file.relativePath), sha256, now);
      return { assetId: asset.assetId, relativePath };
    });
    return register();
  }
  if (request.command === 'update-import-session') {
    const sessionId = requireString(payload, 'sessionId');
    const state = requireString(payload, 'state');
    const allowed = ['planned', 'copying', 'completed', 'completed_with_errors', 'cancelled', 'failed'];
    if (!allowed.includes(state)) throw new Error('وضعیت نشست ورود معتبر نیست.');
    const result = db.prepare('UPDATE import_sessions SET state=?, updated_at=? WHERE session_id=?').run(state, new Date().toISOString(), sessionId);
    if (result.changes !== 1) throw new Error('نشست ورود پیدا نشد.');
    return { sessionId, state };
  }
  if (request.command === 'list-recoverable-imports') {
    return db.prepare(`SELECT session_id AS planId, state, file_count AS fileCount, total_bytes AS totalBytes, updated_at AS updatedAt
      FROM import_sessions WHERE state IN ('planned','copying','completed_with_errors','cancelled','failed')
      ORDER BY updated_at DESC`).all();
  }
  if (request.command === 'list-original-replicas') {
    return db.prepare(`SELECT a.asset_id AS assetId,a.sha256 AS sha256,a.size_bytes AS sizeBytes,a.media_kind AS mediaKind,
      (SELECT r.relative_path FROM replicas r WHERE r.asset_id=a.asset_id AND r.role='original'
        AND (r.library_id=COALESCE(?,r.library_id)) ORDER BY r.verified_at DESC LIMIT 1) AS relativePath,
      (SELECT r.checksum FROM replicas r WHERE r.asset_id=a.asset_id AND r.role='original'
        AND (r.library_id=COALESCE(?,r.library_id)) ORDER BY r.verified_at DESC LIMIT 1) AS checksum
      FROM assets a ORDER BY a.created_at,a.asset_id`).all(workerData.libraryId ?? null, workerData.libraryId ?? null);
  }
  if (request.command === 'get-transfer-assets') {
    const rawIds = payload.assetIds;
    if (!Array.isArray(rawIds) || rawIds.length < 1 || rawIds.length > 5000
      || rawIds.some((assetId) => typeof assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(assetId))) {
      throw new Error('فهرست رسانه‌های انتقال معتبر نیست.');
    }
    const assetIds = [...new Set(rawIds as string[])];
    const placeholders = assetIds.map(() => '?').join(',');
    const assets = db.prepare(`SELECT a.asset_id AS assetId,a.sha256,a.size_bytes AS sizeBytes,a.media_kind AS mediaKind,
        o.original_name AS fileName,o.source_modified_ms AS modifiedMs
      FROM assets a LEFT JOIN occurrences o ON o.occurrence_id=(SELECT o2.occurrence_id FROM occurrences o2
        WHERE o2.asset_id=a.asset_id ORDER BY o2.created_at DESC LIMIT 1)
      WHERE a.asset_id IN (${placeholders}) ORDER BY a.created_at,a.asset_id`).all(...assetIds) as Array<{
        assetId: string; sha256: string; sizeBytes: number; mediaKind: string; fileName: string; modifiedMs: number | null;
      }>;
    if (assets.length !== assetIds.length) throw new Error('یکی از رسانه‌های انتخاب‌شده در کتابخانه پیدا نشد.');
    const getReplicas = db.prepare(`SELECT r.role,r.root_path AS rootPath,r.relative_path AS relativePath,r.checksum,
        r.integrity_state AS integrityState,r.availability_state AS availabilityState,r.external_source_id AS externalSourceId,
        es.root_path AS externalRoot
      FROM replicas r LEFT JOIN external_sources es ON es.source_id=r.external_source_id
      WHERE r.asset_id=? ORDER BY CASE r.role WHEN 'original' THEN 0 WHEN 'working' THEN 1 WHEN 'archive' THEN 2 WHEN 'external' THEN 3 ELSE 4 END,r.created_at DESC`);
    const getLabels = db.prepare(`SELECT l.name,l.kind FROM asset_labels al JOIN library_labels l ON l.label_id=al.label_id
      WHERE al.asset_id=? ORDER BY l.kind,l.name`);
    return assets.map((asset) => ({ ...asset, labels: getLabels.all(asset.assetId), replicas: getReplicas.all(asset.assetId) }));
  }
  if (request.command === 'register-managed-replica') {
    const assetId = requireString(payload, 'assetId');
    const role = requireString(payload, 'role');
    const rootPath = requireString(payload, 'rootPath');
    const relativePath = requireString(payload, 'relativePath');
    const checksum = requireString(payload, 'checksum');
    if (!/^[0-9a-f-]{36}$/i.test(assetId) || !['working', 'archive'].includes(role)
      || !path.isAbsolute(rootPath) || path.isAbsolute(relativePath)
      || relativePath.split(/[\\/]/).some((segment) => !segment || segment === '.' || segment === '..')
      || !/^[a-f0-9]{64}$/i.test(checksum)) throw new Error('مشخصات نسخهٔ مدیریت‌شده معتبر نیست.');
    const asset = db.prepare('SELECT sha256 FROM assets WHERE asset_id=?').get(assetId) as { sha256: string } | undefined;
    if (!asset || asset.sha256 !== checksum) throw new Error('checksum نسخه با رسانهٔ ثبت‌شده برابر نیست.');
    const now = new Date().toISOString();
    const existing = db.prepare(`SELECT replica_id AS replicaId FROM replicas
      WHERE asset_id=? AND role=? AND relative_path=? AND COALESCE(root_path,'')=? AND external_source_id IS NULL`)
      .get(assetId, role, relativePath, rootPath) as { replicaId: string } | undefined;
    if (existing) {
      db.prepare(`UPDATE replicas SET checksum=?,integrity_state='copy_verified',availability_state='online',verified_at=?
        WHERE replica_id=?`).run(checksum, now, existing.replicaId);
      return { replicaId: existing.replicaId, assetId, role, rootPath, relativePath, checksum, integrityState: 'copy_verified', availabilityState: 'online' };
    }
    const replicaId = randomUUID();
    db.prepare(`INSERT INTO replicas(replica_id,asset_id,role,library_id,root_path,relative_path,checksum,integrity_state,availability_state,verified_at,created_at)
      VALUES(?,?,?,?,?,?,?,'copy_verified','online',?,?)`).run(replicaId, assetId, role, workerData.libraryId ?? null, rootPath, relativePath, checksum, now, now);
    return { replicaId, assetId, role, rootPath, relativePath, checksum, integrityState: 'copy_verified', availabilityState: 'online' };
  }
  if (request.command === 'list-managed-replicas') {
    const role = requireString(payload, 'role');
    if (role !== 'working' && role !== 'archive') throw new Error('نقش نسخهٔ مدیریت‌شده معتبر نیست.');
    return db.prepare(`SELECT replica_id AS replicaId,root_path AS rootPath,relative_path AS relativePath,
      checksum,asset_id AS assetId FROM replicas WHERE role=? ORDER BY root_path,replica_id`).all(role);
  }
  if (request.command === 'complete-managed-relink') {
    const role = requireString(payload, 'role');
    const oldRoot = requireString(payload, 'oldRoot');
    const newRoot = requireString(payload, 'newRoot');
    const rawIds = payload.replicaIds;
    if (!['working', 'archive'].includes(role) || !path.isAbsolute(oldRoot) || !path.isAbsolute(newRoot)
      || !Array.isArray(rawIds) || rawIds.length < 1 || rawIds.length > 5000
      || rawIds.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))
      || new Set(rawIds).size !== rawIds.length) throw new Error('درخواست اتصال دوبارهٔ نسخه‌ها معتبر نیست.');
    return db.transaction(() => {
      const rows = db.prepare(`SELECT replica_id AS replicaId FROM replicas WHERE role=? AND root_path=? ORDER BY replica_id`)
        .all(role, oldRoot) as Array<{ replicaId: string }>;
      if (rows.length !== rawIds.length || rows.some((row, index) => row.replicaId !== rawIds[index])) {
        throw new Error('فهرست نسخه‌ها هنگام بررسی تغییر کرد؛ دوباره تلاش کنید.');
      }
      const now = new Date().toISOString();
      const changed = db.prepare(`UPDATE replicas SET root_path=?,integrity_state='copy_verified',availability_state='online',verified_at=?
        WHERE role=? AND root_path=?`).run(newRoot, now, role, oldRoot);
      if (changed.changes !== rows.length) throw new Error('ثبت مسیر جدید کامل نشد.');
      return { relinked: changed.changes };
    })();
  }
  if (request.command === 'shutdown') return { closed: true };
  throw new Error('فرمان پایگاه داده پشتیبانی نمی‌شود.');
}

parentPort.on('message', (request: CatalogRequest) => {
  const response: CatalogResponse = { id: request.id, ok: false };
  try {
    if (!request || typeof request.id !== 'string' || !['production', 'studio', 'snapshot', 'list-assets', 'list-projects', 'create-project', 'list-project-assets', 'add-project-assets', 'remove-project-asset', 'list-library-labels', 'create-library-label', 'set-asset-favorite', 'get-asset-location', 'add-asset-label', 'remove-asset-label', 'rename-library-label', 'merge-library-labels', 'split-library-label', 'get-last-label-change', 'undo-last-label-change', 'create-import-session', 'get-assets-by-hashes', 'get-asset-status', 'register-import-file', 'update-import-session', 'list-recoverable-imports', 'list-original-replicas', 'get-transfer-assets', 'register-managed-replica', 'list-managed-replicas', 'complete-managed-relink', 'create-external-index-session', 'update-external-index-session', 'register-external-index-file', 'list-recoverable-external-indexes', 'list-external-sources', 'list-external-source-files', 'complete-external-source-relink', 'backup-catalog', 'shutdown'].includes(request.command)) {
      throw new Error('درخواست پایگاه داده معتبر نیست.');
    }
    if (request.command === 'backup-catalog') {
      const destination = request.payload?.destination;
      if (typeof destination !== 'string' || !path.isAbsolute(destination)) throw new Error('مسیر snapshot کتابخانه معتبر نیست.');
      void db.backup(destination).then((result) => {
        parentPort?.postMessage({ id: request.id, ok: true, result: { pageCount: result.totalPages } } satisfies CatalogResponse);
      }).catch((error: unknown) => {
        parentPort?.postMessage({ id: request.id, ok: false, error: error instanceof Error ? error.message : 'ساخت snapshot پایگاه داده انجام نشد.' } satisfies CatalogResponse);
      });
      return;
    }
    response.ok = true;
    response.result = handleCommand(request);
  } catch (error) {
    response.ok = false;
    response.error = error instanceof Error ? error.message : 'خطای پایگاه داده';
  }
  parentPort?.postMessage(response);
  if (request?.command === 'shutdown') {
    db.close();
    parentPort?.close();
  }
});

parentPort.on('close', () => { if (db.open) db.close(); });
