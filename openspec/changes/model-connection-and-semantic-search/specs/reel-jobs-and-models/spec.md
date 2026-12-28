## ADDED Requirements

### Requirement: Official model connection
The application SHALL expose official consent, eligible model discovery and session state with clear revocation/expiry and no credential logging.

#### Scenario: Official model connection
- **WHEN** cloud consent is denied or quota is exhausted
- **THEN** continue through explicit local/manual option or stop, never hidden fallback
