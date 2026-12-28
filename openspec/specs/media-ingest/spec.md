# media-ingest specification

## Purpose
Safe local ingestion, identity and catalog recovery.

## Requirements

### Requirement: Read-only source
The application SHALL leave camera, card and folder sources unchanged during ingest and retain complete file identity and occurrence metadata.

#### Scenario: Read-only source
- **WHEN** a user imports media
- **THEN** copy to a local destination, verify full SHA-256 and preserve source; report failures separately

### Requirement: Content identity
The catalog SHALL deduplicate exact byte-identical assets by full content hash, not filename; distinct bytes SHALL remain distinct assets.

#### Scenario: Content identity
- **WHEN** two files have identical names but different hashes
- **THEN** retain both and distinguish occurrence from asset

### Requirement: Durable copy
The importer SHALL use temporary destination files, verified publication and durable reconciliation rather than pretending file and SQL operations are atomic.

#### Scenario: Durable copy
- **WHEN** a copy is interrupted
- **THEN** do not mark incomplete data verified and retain a recoverable record

### Requirement: Companions
The library SHALL retain companion files separately from originals and avoid presenting lower-resolution companions as original media.

#### Scenario: Companions
- **WHEN** a recording has LRV/THM companions
- **THEN** keep their associations and avoid duplicate primary gallery cards

### Requirement: Explicit destructive action
Automated ingest, dedupe and tagging SHALL NOT remove originals. Explicit selected-file trash SHALL require confirmation and use native trash without permanent-delete fallback.

#### Scenario: Explicit destructive action
- **WHEN** a user confirms one selected file for trash
- **THEN** show the target path and leave other replicas and companions untouched

## Baseline evidence and limitations
Sources: src/main/importer.ts, library.ts, catalog-worker-client.ts; tests/importer.integration.test.ts, importer.largefile.test.ts, electron-trash-smoke.cjs. Historical Windows import exists; full physical camera/MTP, interruption and clean Windows regression remain in media-hardening.
