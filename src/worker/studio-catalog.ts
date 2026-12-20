import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { validateSrt, type MediaAnalysis } from '../shared/analysis';

export function initializeStudio(db: Database.Database) {
  const migrating = !db.prepare('SELECT 1 FROM schema_migrations WHERE version=9').get();
  db.exec(`
    CREATE TABLE IF NOT EXISTS studio_folders(id TEXT PRIMARY KEY,name TEXT NOT NULL,root TEXT NOT NULL UNIQUE COLLATE NOCASE,color TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending');
    CREATE TABLE IF NOT EXISTS studio_files(folder_id TEXT NOT NULL REFERENCES studio_folders(id),asset_id TEXT NOT NULL REFERENCES assets(asset_id),relative_path TEXT NOT NULL,modified_ms REAL,capture_ms REAL,duration REAL,PRIMARY KEY(folder_id,relative_path));
    CREATE INDEX IF NOT EXISTS studio_files_asset ON studio_files(asset_id);
    CREATE TABLE IF NOT EXISTS media_analysis(asset_id TEXT PRIMARY KEY REFERENCES assets(asset_id),source_sha256 TEXT NOT NULL,body TEXT NOT NULL,search_text TEXT NOT NULL,updated_at TEXT NOT NULL);
    INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES(11,datetime('now'));
    CREATE TABLE IF NOT EXISTS studio_operations(id TEXT PRIMARY KEY,kind TEXT NOT NULL,state TEXT NOT NULL,body TEXT NOT NULL,updated_at TEXT NOT NULL);
    INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES(9,datetime('now'));
  `);
  db.prepare("UPDATE studio_folders SET state='needs-review' WHERE state='scanning'").run();
  if (migrating)
    db.transaction(() => {
      const sources = db
        .prepare(
          'SELECT source_id AS id,root_path AS root,display_name AS name FROM external_sources',
        )
        .all() as Array<{ id: string; root: string; name: string }>;
      for (const s of sources) {
        db.prepare(
          "INSERT OR IGNORE INTO studio_folders(id,name,root,color,state) VALUES(?,?,?,'lavender','ready')",
        ).run(s.id, s.name, s.root);
        db.prepare(
          'INSERT OR IGNORE INTO studio_files(folder_id,asset_id,relative_path,modified_ms) SELECT ?,r.asset_id,r.relative_path,(SELECT source_modified_ms FROM occurrences o WHERE o.asset_id=r.asset_id ORDER BY created_at DESC LIMIT 1) FROM replicas r WHERE r.external_source_id=? AND r.relative_path IS NOT NULL',
        ).run(s.id, s.id);
      }
    })();
}

export function studioCommand(db: Database.Database, p: Record<string, unknown>): unknown {
  const action = p.action;
  if (action === 'analysis-get') {
    const row = db.prepare('SELECT m.body FROM media_analysis m JOIN assets a ON a.asset_id=m.asset_id AND a.sha256=m.source_sha256 WHERE m.asset_id=?').get(p.assetId) as { body: string } | undefined;
    return row ? JSON.parse(row.body) : null;
  }
  if (action === 'analysis-save') {
    const v = p.value as MediaAnalysis;
    if (!v || v.schema !== 1 || v.engine !== 'ffmpeg-scenes-v1' || !Number.isFinite(v.duration) || v.duration <= 0 || v.duration > 14400 || !Array.isArray(v.samples) || v.samples.length > 18 || !Array.isArray(v.cuts) || v.cuts.length > 500 || JSON.stringify(v).length > 8_000_000) throw new Error('نتیجهٔ بررسی معتبر نیست.');
    if (!db.prepare('SELECT 1 FROM assets WHERE asset_id=? AND sha256=?').get(v.assetId,v.sourceHash)) throw new Error('هویت فایل با نتیجهٔ بررسی یکی نیست.');
    if (v.samples.some(s => !Number.isFinite(s.seconds) || s.seconds < 0 || s.seconds >= v.duration || typeof s.description !== 'string' || !Array.isArray(s.tags) || s.tags.some(t=>typeof t !== 'string' || t.length>64) || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s.thumbnail)) || v.cuts.some(t=>!Number.isFinite(t)||t<=0||t>=v.duration)) throw new Error('فریم یا زمان بررسی معتبر نیست.');
    const previous=studioCommand(db,{action:'analysis-get',assetId:v.assetId}) as MediaAnalysis|null;
    const value={...v,transcript:previous?.transcript ?? null};
    db.prepare('INSERT INTO media_analysis(asset_id,source_sha256,body,search_text,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(asset_id) DO UPDATE SET source_sha256=excluded.source_sha256,body=excluded.body,search_text=excluded.search_text,updated_at=excluded.updated_at').run(v.assetId,v.sourceHash,JSON.stringify(value),v.samples.map(s=>s.description+' '+s.tags.join(' ')).join('\n'),new Date().toISOString());
    return value;
  }
  if (action === 'analysis-captions') {
    const value=studioCommand(db,{action:'analysis-get',assetId:p.assetId}) as MediaAnalysis|null;
    if(!value)throw new Error('اول فایل را بررسی کن.');
    value.transcript=validateSrt(String(p.srt ?? ''),value.duration);
    db.prepare('UPDATE media_analysis SET body=?,updated_at=? WHERE asset_id=?').run(JSON.stringify(value),new Date().toISOString(),p.assetId);
    return value;
  }
  if (action === 'sync-originals')
    return db.transaction(() => {
      const originals = db
        .prepare(
          "SELECT r.asset_id AS assetId,r.relative_path AS relativePath,(SELECT source_modified_ms FROM occurrences o WHERE o.asset_id=r.asset_id ORDER BY o.created_at DESC LIMIT 1) AS modifiedMs FROM replicas r WHERE r.role='original' AND r.relative_path LIKE 'originals%'",
        )
        .all() as Array<{ assetId: string; relativePath: string; modifiedMs: number }>;
      if (!originals.length) return;
      const root = path.resolve(path.dirname(db.name), '..', 'originals');
      db.prepare(
        "INSERT OR IGNORE INTO studio_folders(id,name,root,color,state) VALUES(?,'ورودی‌های قبلی',?,'lavender','ready')",
      ).run(randomUUID(), root);
      const folder = db.prepare('SELECT id FROM studio_folders WHERE root=?').get(root) as {
        id: string;
      };
      for (const original of originals) {
        const relative = path.relative('originals', original.relativePath);
        if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) continue;
        db.prepare(
          'INSERT OR IGNORE INTO studio_files(folder_id,asset_id,relative_path,modified_ms) VALUES(?,?,?,?)',
        ).run(folder.id, original.assetId, relative, original.modifiedMs);
      }
    })();
  if (action === 'folders')
    return db
      .prepare(
        `SELECT f.*,COUNT(DISTINCT CASE WHEN a.media_kind IN ('video','image','audio') THEN s.asset_id END) AS assetCount FROM studio_folders f LEFT JOIN studio_files s ON s.folder_id=f.id LEFT JOIN assets a ON a.asset_id=s.asset_id GROUP BY f.id ORDER BY f.rowid`,
      )
      .all();
  if (action === 'update-folder') return db.transaction(()=>{
    const old=db.prepare('SELECT root FROM studio_folders WHERE id=?').get(p.id) as {root:string}|undefined;
    if(!old)throw new Error('کتابخانه پیدا نشد.');
    const root=p.root??old.root;
    if(root!==old.root){
      // Old paths must never be rebound to a different file with the same name.
      // Assets, tags, projects and old external replicas remain intact.
      db.prepare('DELETE FROM studio_files WHERE folder_id=?').run(p.id);
      for(const row of db.prepare("SELECT id,body FROM studio_operations WHERE kind='transfer' AND state!='completed'").all() as Array<{id:string;body:string}>){
        const plan=JSON.parse(row.body);
        if(plan.sourceFolderId===p.id||plan.destinationFolderId===p.id){
          plan.state='needs-review';
          db.prepare('UPDATE studio_operations SET state=?,body=?,updated_at=? WHERE id=?').run('needs-review',JSON.stringify(plan),new Date().toISOString(),row.id);
        }
      }
    }
    return db.prepare('UPDATE studio_folders SET name=?,color=?,root=?,state=CASE WHEN root!=? THEN \'pending\' ELSE state END WHERE id=?').run(p.name,p.color,root,root,p.id);
  })();
  if (action === 'folder') return db.prepare('SELECT * FROM studio_folders WHERE id=?').get(p.id);
  if (action === 'create-folder') {
    const id = randomUUID();
    db.prepare('INSERT INTO studio_folders(id,name,root,color) VALUES(?,?,?,?)').run(
      id,
      p.name,
      p.root,
      p.color,
    );
    return { id, name: p.name, root: p.root, color: p.color, assetCount: 0, state: 'pending' };
  }
  if (action === 'folder-state')
    return db.prepare('UPDATE studio_folders SET state=? WHERE id=?').run(p.state, p.id);
  if (action === 'register-file')
    return db.transaction(() => {
      const folder = db.prepare('SELECT * FROM studio_folders WHERE id=?').get(p.folderId) as {
        root: string;
        name: string;
      };
      if (!folder || typeof p.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(p.sha256))
        throw new Error('اطلاعات فایل معتبر نیست.');
      const relative = String(p.relativePath);
      const absolute = path.resolve(folder.root, relative);
      if (
        !relative ||
        path.isAbsolute(relative) ||
        path.relative(folder.root, absolute).startsWith('..')
      )
        throw new Error('مسیر فایل معتبر نیست.');
      const now = new Date().toISOString();
      db.prepare(
        'INSERT OR IGNORE INTO assets(asset_id,sha256,size_bytes,media_kind,created_at) VALUES(?,?,?,?,?)',
      ).run(randomUUID(), p.sha256, p.sizeBytes, p.mediaKind, now);
      const a = db
        .prepare('SELECT asset_id AS id,size_bytes AS size FROM assets WHERE sha256=?')
        .get(p.sha256) as { id: string; size: number };
      if (a.size !== p.sizeBytes) throw new Error('اندازهٔ فایل با فهرست سازگار نیست.');
      db.prepare(
        `INSERT INTO studio_files(folder_id,asset_id,relative_path,modified_ms,capture_ms,duration) VALUES(?,?,?,?,?,?) ON CONFLICT(folder_id,relative_path) DO UPDATE SET asset_id=excluded.asset_id,modified_ms=excluded.modified_ms,capture_ms=excluded.capture_ms,duration=excluded.duration`,
      ).run(p.folderId, a.id, relative, p.modifiedMs, p.captureMs ?? null, p.duration ?? null);
      db.prepare(
        'INSERT OR IGNORE INTO external_sources(source_id,root_path,display_name,created_at,last_seen_at) VALUES(?,?,?,?,?)',
      ).run(randomUUID(), folder.root, folder.name, now, now);
      const source = db
        .prepare('SELECT source_id AS id FROM external_sources WHERE root_path=?')
        .get(folder.root) as { id: string };
      db.prepare(
        `INSERT OR IGNORE INTO replicas(replica_id,asset_id,role,external_source_id,relative_path,checksum,integrity_state,availability_state,created_at) VALUES(?,?,'external',?,?,?,'unknown','online',?)`,
      ).run(randomUUID(), a.id, source.id, relative, p.sha256, now);
      db.prepare(
        'INSERT OR IGNORE INTO occurrences(occurrence_id,asset_id,original_name,source_path,source_modified_ms,created_at) VALUES(?,?,?,?,?,?)',
      ).run(
        randomUUID(),
        a.id,
        path.basename(relative),
        absolute,
        Math.trunc(Number(p.modifiedMs)),
        now,
      );
      return { assetId: a.id };
    })();
  if (action === 'location')
    return db
      .prepare(
        `SELECT s.*,s.asset_id AS assetId,s.relative_path AS relativePath,f.root,f.name AS folderName,a.sha256,a.size_bytes AS sizeBytes,a.media_kind AS mediaKind,s.modified_ms AS modifiedMs,s.capture_ms AS captureMs,s.duration FROM studio_files s JOIN studio_folders f ON f.id=s.folder_id JOIN assets a ON a.asset_id=s.asset_id WHERE (s.folder_id=? OR ? IS NULL) AND s.asset_id=? ORDER BY s.relative_path LIMIT 1`,
      )
      .get(p.folderId, p.folderId, p.assetId);
  if (action === 'days')
    return db
      .prepare(
        "SELECT date(COALESCE(capture_ms,modified_ms)/1000,'unixepoch','localtime') AS date,COUNT(*) AS count FROM studio_files WHERE COALESCE(capture_ms,modified_ms) IS NOT NULL AND (folder_id=? OR ? IS NULL) GROUP BY date ORDER BY date LIMIT 3660",
      )
      .all(p.folderId, p.folderId);
  if (action === 'files') {
    const q = p.query as Record<string, unknown>;
    const sortOrders = new Map([
      ['newest', 'COALESCE(s.capture_ms,s.modified_ms) DESC NULLS LAST'],
      ['oldest', 'COALESCE(s.capture_ms,s.modified_ms) ASC NULLS LAST'],
      ['name', 's.relative_path COLLATE NOCASE ASC'],
      ['largest', 'a.size_bytes DESC'],
      ['longest', 's.duration DESC NULLS LAST'],
    ]);
    const order = sortOrders.get(String(q.sort)) ?? sortOrders.get('newest');
    const where = [
      "a.media_kind IN ('video','image','audio')",
      's.relative_path=(SELECT MIN(ss.relative_path) FROM studio_files ss WHERE ss.folder_id=s.folder_id AND ss.asset_id=s.asset_id)',
    ];
    const args: unknown[] = [];
    if (q.folderId) {
      where.push('s.folder_id=?');
      args.push(q.folderId);
    }
    if (q.search) {
      where.push('(instr(lower(s.relative_path),lower(?))>0 OR instr(lower(f.name),lower(?))>0 OR EXISTS(SELECT 1 FROM media_analysis ma WHERE ma.asset_id=a.asset_id AND ma.source_sha256=a.sha256 AND instr(lower(ma.search_text),lower(?))>0))');
      args.push(q.search, q.search, q.search);
    }
    if (Array.isArray(q.tags) && q.tags.length) {
      const placeholders = q.tags.map(() => '?').join(',');
      where.push(`EXISTS(SELECT 1 FROM asset_labels al JOIN library_labels l ON l.label_id=al.label_id WHERE al.asset_id=a.asset_id AND l.name IN (${placeholders}))`);
      args.push(...q.tags);
    } else if (q.tag) {
      where.push(
        'EXISTS(SELECT 1 FROM asset_labels al JOIN library_labels l ON l.label_id=al.label_id WHERE al.asset_id=a.asset_id AND l.name=?)',
      );
      args.push(q.tag);
    }
    // User-selected fallback: file date drives browsing when embedded recording time is missing.
    // Preserve capture_ms as null so provenance remains distinguishable.
    if (q.date) {
      where.push("date(COALESCE(s.capture_ms,s.modified_ms)/1000,'unixepoch','localtime')=?");
      args.push(q.date);
    }
    if (q.fromTime) {
      where.push("strftime('%H:%M',COALESCE(s.capture_ms,s.modified_ms)/1000,'unixepoch','localtime')>=?");
      args.push(q.fromTime);
    }
    if (q.toTime) {
      where.push("strftime('%H:%M',COALESCE(s.capture_ms,s.modified_ms)/1000,'unixepoch','localtime')<=?");
      args.push(q.toTime);
    }
    const from = `FROM studio_files s JOIN studio_folders f ON f.id=s.folder_id JOIN assets a ON a.asset_id=s.asset_id WHERE ${where.join(' AND ')}`;
    const total = (db.prepare(`SELECT COUNT(*) AS n ${from}`).get(...args) as { n: number }).n;
    const rows = db
      .prepare(
        `SELECT a.asset_id AS assetId,s.folder_id AS folderId,f.name AS folderName,s.relative_path AS relativePath,a.size_bytes AS sizeBytes,a.media_kind AS mediaKind,a.media_health AS mediaHealth,s.modified_ms AS modifiedMs,s.capture_ms AS captureMs,s.duration,EXISTS(SELECT 1 FROM favorites v WHERE v.asset_id=a.asset_id) AS favorite ${from} ORDER BY ${order},s.relative_path,s.folder_id LIMIT ? OFFSET ?`,
      )
      .all(...args, q.limit, q.offset) as Array<Record<string, unknown>>;
    const labels = db.prepare(
      'SELECT l.name,l.kind FROM asset_labels al JOIN library_labels l ON l.label_id=al.label_id WHERE al.asset_id=? ORDER BY l.name',
    );
    return {
      items: rows.map((r) => ({
        ...r,
        fileName: path.basename(String(r.relativePath)),
        favorite: Boolean(r.favorite),
        availability: 'unknown',
        externalSourceName: r.folderName,
        externalSourceId: null,
        labels: labels.all(r.assetId),
      })),
      total,
      offset: q.offset,
      limit: q.limit,
    };
  }
  if (action === 'path-update')
    return db.transaction(() => {
      for (const key of ['oldPath', 'newPath']) {
        const value = p[key];
        if (
          typeof value !== 'string' ||
          path.isAbsolute(value) ||
          value
            .split(/[\\/]/)
            .some((part) => !part || part === '.' || part === '..' || part.includes(':'))
        )
          throw new Error('مسیر تغییر نام معتبر نیست.');
      }
      const f = db.prepare('SELECT root FROM studio_folders WHERE id=?').get(p.folderId) as {
        root: string;
      };
      db.prepare(
        'UPDATE studio_files SET relative_path=? WHERE folder_id=? AND asset_id=? AND relative_path=?',
      ).run(p.newPath, p.folderId, p.assetId, p.oldPath);
      db.prepare(
        `UPDATE replicas SET relative_path=? WHERE asset_id=? AND role='external' AND relative_path=? AND external_source_id IN(SELECT source_id FROM external_sources WHERE root_path=?)`,
      ).run(p.newPath, p.assetId, p.oldPath, f.root);
      db.prepare(
        'UPDATE occurrences SET original_name=?,source_path=? WHERE asset_id=? AND source_path=?',
      ).run(
        path.basename(String(p.newPath)),
        path.resolve(f.root, String(p.newPath)),
        p.assetId,
        path.resolve(f.root, String(p.oldPath)),
      );
      if (
        f.root.toLowerCase() ===
        path.resolve(path.dirname(db.name), '..', 'originals').toLowerCase()
      )
        db.prepare(
          "UPDATE replicas SET relative_path=? WHERE role='original' AND asset_id=? AND relative_path=?",
        ).run(
          path.join('originals', String(p.newPath)),
          p.assetId,
          path.join('originals', String(p.oldPath)),
        );
      db.prepare(
        'INSERT OR IGNORE INTO occurrences(occurrence_id,asset_id,original_name,source_path,source_modified_ms,created_at) VALUES(?,?,?,?,?,?)',
      ).run(
        randomUUID(),
        p.assetId,
        path.basename(String(p.newPath)),
        path.resolve(f.root, String(p.newPath)),
        Date.now(),
        new Date().toISOString(),
      );
      return true;
    })();
  if (action === 'trash-operations')
    return (db.prepare("SELECT body,state FROM studio_operations WHERE kind='trash' ORDER BY updated_at DESC LIMIT 30").all() as Array<{body:string;state:string}>).map(r => ({...JSON.parse(r.body),state:r.state}));
  if (action === 'file-release' || action === 'trash-complete')
    return db.transaction(() => {
      db.prepare(
        'DELETE FROM studio_files WHERE folder_id=? AND asset_id=? AND relative_path=?',
      ).run(p.folderId, p.assetId, p.relativePath);
      db.prepare(
        "UPDATE replicas SET availability_state='offline' WHERE asset_id=? AND relative_path=? AND role='external' AND external_source_id IN(SELECT source_id FROM external_sources WHERE root_path=?)",
      ).run(p.assetId, p.relativePath, p.root);
      if (action === 'trash-complete') {
        const op = db.prepare("SELECT id FROM studio_operations WHERE id=? AND kind='trash' AND state='pending'").get(p.id);
        if (!op) throw new Error('عملیات حذف ثبت نشده است.');
        if (path.resolve(String(p.root)).toLowerCase() === path.resolve(path.dirname(db.name), '..', 'originals').toLowerCase()) {
          db.prepare("DELETE FROM replicas WHERE asset_id=? AND role='original' AND relative_path=?").run(p.assetId,path.join('originals',String(p.relativePath)));
        }
        db.prepare("UPDATE studio_operations SET state='completed',body=?,updated_at=? WHERE id=?").run(JSON.stringify(p.body),new Date().toISOString(),p.id);
      }
      return true;
    })();
  if (action === 'operation-save')
    return db
      .prepare(
        'INSERT INTO studio_operations(id,kind,state,body,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,body=excluded.body,updated_at=excluded.updated_at',
      )
      .run(p.id, p.kind, p.state, JSON.stringify(p.body), new Date().toISOString());
  if (action === 'operation') {
    const row = db.prepare('SELECT body FROM studio_operations WHERE id=?').get(p.id) as
      { body: string } | undefined;
    return row ? JSON.parse(row.body) : null;
  }
  if (action === 'pending-renames')
    return (
      db
        .prepare("SELECT body FROM studio_operations WHERE kind='rename' AND state='pending'")
        .all() as Array<{ body: string }>
    ).map((r) => JSON.parse(r.body));
  if(action==='production-operations') return (db.prepare("SELECT body,state FROM studio_operations WHERE kind='production' ORDER BY updated_at DESC LIMIT 30").all() as Array<{body:string;state:string}>).map(r=>({...JSON.parse(r.body),phase:r.state==='pending'?'needs-review':r.state}));
  if(action==='analysis-operations') return (db.prepare("SELECT body,state FROM studio_operations WHERE kind='analysis' ORDER BY updated_at DESC LIMIT 30").all() as Array<{body:string;state:string}>).map(r=>({...JSON.parse(r.body),phase:r.state==='pending'?'needs-review':r.state}));
  if (action === 'operations')
    return (
      db
        .prepare(
          "SELECT body FROM studio_operations WHERE kind='transfer' ORDER BY updated_at DESC LIMIT 30",
        )
        .all() as Array<{ body: string }>
    ).map((r) => JSON.parse(r.body));
  throw new Error('فرمان کتابخانه شناخته نشد.');
}
