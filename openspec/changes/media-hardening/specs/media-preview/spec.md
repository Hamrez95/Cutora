## ADDED Requirements

### Requirement: Complete derivative lifecycle
The system SHALL safely cancel proxy jobs and recover cache independently of source and show correct offline/codec states.

#### Scenario: Complete derivative lifecycle
- **WHEN** a conversion is interrupted
- **THEN** cleanup only app-owned temp files and retain source

### Requirement: Private proxy inspection
The application SHALL map proxy selections to the original timebase and reject stale derived evidence.

#### Scenario: Private proxy inspection in production
- **WHEN** a variable-rate clip is inspected and later replaced at the same path
- **THEN** map proxy selections to the original timebase and reject stale derived evidence
