## ADDED Requirements

### Requirement: Complete derivative lifecycle
The system SHALL safely cancel proxy jobs and recover cache independently of source and show correct offline/codec states.

#### Scenario: Complete derivative lifecycle
- **WHEN** a conversion is interrupted
- **THEN** cleanup only app-owned temp files and retain source
