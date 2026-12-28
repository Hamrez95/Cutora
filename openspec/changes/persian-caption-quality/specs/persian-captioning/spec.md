## ADDED Requirements

### Requirement: Word-level shared story captions
Shared story SHALL support validated word timestamps and phrase/word-aware styles with clear fallback when timing is unreliable.

#### Scenario: Word-level shared story captions
- **WHEN** a mixed Persian/Latin sentence spans edits or a silence
- **THEN** align clipped words and suppress silence text; do not invent timings

### Requirement: Export caption variants
Approved output SHALL support selected rendered captions, clean audio-preserving variant and requested SRT/VTT with consistent timing and readable mobile RTL.

#### Scenario: Export caption variants
- **WHEN** the user toggles caption style
- **THEN** same cut, source PCM and zero additional editing-model calls
