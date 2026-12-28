## ADDED Requirements

### Requirement: Evidence based narrative
Story suggestions SHALL include source evidence, distinct narrative and disclose missing footage without fabricating events.

#### Scenario: Evidence based narrative
- **WHEN** two tags have incomplete renovation coverage
- **THEN** show three plausible plans when available and request missing view or fewer outputs

### Requirement: Versioned revision and cover
The system SHALL allow scoped changes and compare/restore versions; cover and final render SHALL reference the approved recipe.

#### Scenario: Versioned revision and cover
- **WHEN** a user changes only colors or a title
- **THEN** reuse cut/analysis and create a reviewable variant

### Requirement: Multi-destination outputs
The system SHALL select independent reels/shorts and a coherent requested combined output with explicit framing and size constraints.

#### Scenario: Multi-destination outputs
- **WHEN** the user chooses episodes one and three
- **THEN** only include those episodes, preserve audio and verify output limits

### Requirement: Evidence and missing shots
The application SHALL show the unsupported step and suggest another take or a shorter story without substituting unrelated material.

#### Scenario: Evidence and missing shots in production
- **WHEN** a brief asks for a completed room but only purchase and installation have evidence
- **THEN** show the unsupported step and suggest another take or a shorter story without substituting unrelated material
