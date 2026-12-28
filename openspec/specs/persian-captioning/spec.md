# persian-captioning specification

## Purpose
Local speech captions and style review on the actual cut timeline.

## Requirements

### Requirement: Manual label timing
Manual story labels SHALL cover their shot duration, end on the integer frame boundary and disappear on unlabeled shots.

#### Scenario: Manual label timing
- **WHEN** a 12-second shot carries a mixed Persian/Latin manual label
- **THEN** label is present at 8.5 and 10.5 seconds and absent in the following shot

### Requirement: Speech mapping
Speech captions SHALL use timed transcript mapped to actual selected cuts; silent and pause ranges SHALL remain unlabeled.

#### Scenario: Speech mapping
- **WHEN** a multi-source story reorders and trims spoken and silent segments
- **THEN** caption timing follows source ranges and fade boundaries without inventing speech

### Requirement: Style reuse
Presentation-only changes SHALL reuse the cut/transcript and consume no additional editing-model attempts.

#### Scenario: Style reuse
- **WHEN** the user chooses phrase or word color/fill where supported, or clean export
- **THEN** preserve audio and cuts; show availability honestly

### Requirement: Text review
The user SHALL be able to correct supported phrase text without altering source media or raw ASR; validation shall reject invalid snapshots/timing.

#### Scenario: Text review
- **WHEN** a reviewed phrase variant is approved
- **THEN** persist a distinct preview/export with the approved text and fixed times

## Baseline evidence and limitations
Sources: worker.py, shared/reel-story.ts, test_cutora_caption_comparison.py, story-windows.integration.test.ts. Windows synthetic Piper ASR failed on some Persian/Latin words; human/reference correction is not automatic ASR success. Five phrase styles supported in shared story; broader word-level shared style and quality target remain open.
