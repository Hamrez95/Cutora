## ADDED Requirements

### Requirement: Opt-in semantic index
Semantic labels, timed retrieval and learned preferences SHALL be locally scoped, reproducible and removable without altering originals.

#### Scenario: Opt-in semantic index
- **WHEN** a user deletes learned preferences
- **THEN** retain files and manual tags; do not repopulate preferences silently
