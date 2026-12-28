## ADDED Requirements

### Requirement: Camera and crash recovery
Supported filesystem and camera import SHALL visibly report source interruption and recover only verified files; unsupported MTP SHALL provide card-reader fallback.

#### Scenario: Camera and crash recovery
- **WHEN** source disconnects mid-copy
- **THEN** preserve completed files, identify source and resume safely
