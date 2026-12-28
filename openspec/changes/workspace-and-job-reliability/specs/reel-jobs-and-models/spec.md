## ADDED Requirements

### Requirement: Workspace isolation
Jobs, usage, cached transcript and output SHALL belong to the initiating workspace/project; switching workspace MUST NOT move them.

#### Scenario: Workspace isolation
- **WHEN** two brands use the same filename or tag while one job runs
- **THEN** keep jobs, output, preferences and usage separate

### Requirement: Durable recovery
The scheduler SHALL recover committed items and identify incomplete/uncertain operations across process death.

#### Scenario: Durable recovery
- **WHEN** the application exits mid-stage
- **THEN** resume only verified safe work and do not duplicate paid/uncertain requests

### Requirement: Bounded local analysis
The application SHALL offer queued or explicit CPU/manual continuation, reuse verified stages and avoid implicit cloud fallback.

#### Scenario: Bounded local analysis in production
- **WHEN** the GPU is busy or a job resumes after cancellation
- **THEN** offer queued or explicit CPU/manual continuation, reuse verified stages and avoid implicit cloud fallback
