# media-library specification

## Purpose
Local search and media organization without moving source assets.

## Requirements

### Requirement: Shared tags
The system SHALL allow reusable, editable shared categories and multiple memberships without changing physical paths.

#### Scenario: Shared tags
- **WHEN** a shared category is renamed
- **THEN** reflect it across memberships, retain empty categories and leave originals untouched

### Requirement: Date provenance
The interface SHALL prefer recording metadata, fall back to file date when unavailable and label provenance; Persian dates use Jalali and English uses Gregorian when enabled.

#### Scenario: Date provenance
- **WHEN** capture date is missing
- **THEN** use file date for display/filter and retain null capture metadata

### Requirement: Project selection
The system SHALL store project selections separately from assets.

#### Scenario: Project selection
- **WHEN** a user removes media from a project
- **THEN** remove membership only, retain the asset and replicas

### Requirement: Rename
Explicit rename SHALL preserve the actual extension and avoid unsafe collision/overwrite.

#### Scenario: Rename
- **WHEN** a filename collides
- **THEN** report error and preserve original until safe completion

### Requirement: Location edit
Editing a library location SHALL rescan and preserve tags for matching full hashes; old transfer previews SHALL no longer be valid.

#### Scenario: Location edit
- **WHEN** the folder root is changed
- **THEN** do not move/delete files and require fresh preview for transfer

## Baseline evidence and limitations
Sources: library.ts, folder-studio.ts, settings.ts; catalog.integration, folder-studio.integration, file-name tests. Windows EPERM rename tests remain open; no broad bilingual UI acceptance claimed.
