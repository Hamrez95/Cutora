# reel-story specification

## Purpose
Create reviewable local reels from selected assets, without requiring Resolve.

## Requirements

### Requirement: Tag selection and drafts
Reel Factory SHALL support union of selected tags and distinguish independent clips from a shared multi-source story.

#### Scenario: Tag selection and drafts
- **WHEN** two tags select four distinct synthetic clips
- **THEN** offer three distinct editable drafts when material permits, or explain insufficient source

### Requirement: Traceable cuts
Every shot SHALL reference source identity/hash, valid source time range and framing; invalid or stale inputs SHALL be rejected.

#### Scenario: Traceable cuts
- **WHEN** a source hash changes after proposal
- **THEN** reject finalization rather than silently editing changed media

### Requirement: Preview before export
Final output SHALL require explicit approval of the exact preview/plan version; unapproved drafts MUST NOT become final deliverables.

#### Scenario: Preview before export
- **WHEN** a preview variant is selected and approved
- **THEN** export that version with preserved cuts and expected audio

### Requirement: Visual fallback
Local visual analysis SHALL distinguish silent clips and propose supported ranges without fabricating semantic evidence.

#### Scenario: Visual fallback
- **WHEN** a clip has no audio or speech
- **THEN** offer visual/manual selection with reasons, not invented transcript

### Requirement: Stacked layouts
Shared stories SHALL support two or three independent rows with one explicit audio master and valid vertical framing.

#### Scenario: Stacked layouts
- **WHEN** three-row 1080x1920 output is selected
- **THEN** use 640-pixel rows and preserve selected source audio

## Baseline evidence and limitations
Sources: src/main/reel-factory.ts, shared/reel-story.ts, scripts/reel-factory/worker.py, tests/reel-story.test.ts and story-windows.integration.test.ts. Windows service-level synthetic story/preview/output verified, not native UI. RF04/06/07/08 remain open.
