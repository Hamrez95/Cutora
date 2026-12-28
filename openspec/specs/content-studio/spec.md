# content-studio specification

## Purpose
Local content planning and editable handoff to DaVinci/Jarvis, distinct from Reel Factory.

## Requirements

### Requirement: Structured production
Content Studio SHALL persist structured project/episode planning and legitimate transitions; draft content and local schedule are not published content.

#### Scenario: Structured production
- **WHEN** a user moves from brief to shots to style and cover
- **THEN** retain project identity and reject invalid transitions

### Requirement: Local handoff
Resolve/Jarvis handoff SHALL expose a local versioned bundle or manual fallback; it SHALL NOT claim external automation absent verified capabilities.

#### Scenario: Local handoff
- **WHEN** Resolve API is unavailable
- **THEN** provide usable manual/local handoff and explicit unavailable state

### Requirement: Local-only publishing prep
The system SHALL prepare editable metadata/calendar locally; publishing or account connection require separate authorization.

#### Scenario: Local-only publishing prep
- **WHEN** a user creates a release plan
- **THEN** save local data without uploading or posting

## Baseline evidence and limitations
Sources: production-service.ts, handoff.ts, director-job.ts, resolve-capabilities.ts, shared/production.ts, reference-styles.ts; production.integration, handoff.integration, calendar tests. Historical internal Resolve Studio task worked; external Cutora automation and five-clip final acceptance remain open.
