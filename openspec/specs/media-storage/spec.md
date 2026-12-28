# media-storage specification

## Purpose
Independent verified backups, archive indexing and storage-aware transfer.

## Requirements

### Requirement: Storage identity
The system SHALL distinguish physical disks and verified replicas from paths, drive letters and partitions.

#### Scenario: Storage identity
- **WHEN** a backup destination cannot be proven independent
- **THEN** refuse to label it an independent verified backup

### Requirement: Backup integrity
Backup SHALL retain prior verified snapshots until the new snapshot and media readback succeed.

#### Scenario: Backup integrity
- **WHEN** a new snapshot is interrupted
- **THEN** retain the prior active snapshot and report pending/failed

### Requirement: Read-only archive indexing
Indexing an existing archive SHALL NOT copy or rename originals by default; offline metadata SHALL remain available.

#### Scenario: Read-only archive indexing
- **WHEN** an archive drive disconnects
- **THEN** show offline and retain the metadata rather than reporting media missing permanently

### Requirement: Working copies and relocation
Preparing media for editing SHALL create or reuse a verified working replica; archive/relocation SHALL preview destination and never implicitly release the source.

#### Scenario: Working copies and relocation
- **WHEN** a user archives an SSD working copy
- **THEN** verify destination before any separate explicitly authorized cleanup

### Requirement: Restore and relink
Restore SHALL verify content and relink SHALL require matching size and full hash, not merely a matching drive letter.

#### Scenario: Restore and relink
- **WHEN** the destination already exists or content differs
- **THEN** reject unsafe overwrite and report the conflict

## Baseline evidence and limitations
Sources: backup.ts, transfers.ts, archive-index.ts, media-location.ts, tests/backup.integration.test.ts, transfers.integration.test.ts, archive-index.integration.test.ts. Physical disk and reparse/link permissions incomplete in restricted Windows; library-root relocation is not asserted.
