## ADDED Requirements

### Requirement: Full library relocation
The application SHALL preview total size, verified snapshot and new root; only switch catalog references after all required verification, preserving prior root.

#### Scenario: Full library relocation
- **WHEN** the transfer fails or is interrupted
- **THEN** retain prior root and recover without overwriting existing files
