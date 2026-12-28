# media-preview specification

## Purpose
Bounded native playback, thumbnails and derivative generation.

## Requirements

### Requirement: Scoped playback
Playback SHALL resolve catalog-authorized media, support range/seek and report offline or unsupported source explicitly.

#### Scenario: Scoped playback
- **WHEN** a user seeks an available supported video
- **THEN** serve only the intended media rather than arbitrarily accessible paths

### Requirement: Reproducible derivatives
Thumbnails and proxies SHALL be app-owned derivatives with bounded cache and CPU fallback; cache cleanup MUST stay within resolved app-owned paths.

#### Scenario: Reproducible derivatives
- **WHEN** a cached proxy is invalid
- **THEN** regenerate or report failure without touching originals

### Requirement: Responsive jobs
Media processing SHALL run outside renderer and expose real progress and cancellation where supported.

#### Scenario: Responsive jobs
- **WHEN** a heavy operation runs
- **THEN** keep UI responsive and do not claim cancellation before worker acknowledgement

## Baseline evidence and limitations
Sources: media-stream.ts, proxies.ts, thumbnails.ts, media-tools.ts, bounded-task-queue.ts; media-stream, proxies.integration, thumbnail-cache tests. Cancellation, offline cache and UI regression are pending.
