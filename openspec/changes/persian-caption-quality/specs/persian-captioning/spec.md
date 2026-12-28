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

### Requirement: Verifiable Persian terms
The application SHALL surface both observations for review with timed replay and require confirmation before presenting the disputed value as fact.

#### Scenario: Verifiable Persian terms in production
- **WHEN** the spoken amount disagrees with a visible scale or a product code is uncertain
- **THEN** surface both observations for review with timed replay and require confirmation before presenting the disputed value as fact
