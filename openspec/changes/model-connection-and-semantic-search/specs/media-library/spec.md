## ADDED Requirements

### Requirement: Opt-in semantic index
Semantic labels, timed retrieval and learned preferences SHALL be locally scoped, reproducible and removable without altering originals.

#### Scenario: Opt-in semantic index
- **WHEN** a user deletes learned preferences
- **THEN** retain files and manual tags; do not repopulate preferences silently

### Requirement: Reject unsupported matches
The application SHALL exclude the conflicting number from exact matches and show uncertainty without auto-tagging.

#### Scenario: Reject unsupported matches in production
- **WHEN** a retrieval query names Atlas 60 and only Atlas 80 is available
- **THEN** exclude the conflicting number from exact matches and show uncertainty without auto-tagging
