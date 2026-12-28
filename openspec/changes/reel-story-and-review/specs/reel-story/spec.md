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

### Requirement: Explicit missing footage resolution choices

For an unmatched required shot, the system SHALL offer a recording checklist, an alternate story grounded in available evidence, and a conceptual motion illustration option, with the latter featured but never selected automatically. Metadata matches alone SHALL NOT count as visual verification.

#### Scenario: An absent renovation reveal

- **WHEN** a brief requests a final room but no selected metadata field matches it
- **THEN** show all three choices, keep the draft unchanged unless the creator explicitly selects a change, and do not claim that a final room was filmed.

#### Scenario: Explicitly adding an illustration

- **WHEN** the creator chooses a catalogued motion to illustrate a gap on a selected draft
- **THEN** append a distinct version/hash-validated layer without replacing existing cuts or audio, retain a visible illustrative disclosure in preview and approved export even with captions off, and allow ordinary timing, positioning and removal.
