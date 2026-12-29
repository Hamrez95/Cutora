## ADDED Requirements

### Requirement: Native release acceptance
A Windows release SHALL be accepted only after the actual current package opens and completes its supported workflows on an isolated native desktop.

#### Scenario: Native release acceptance
- **WHEN** an installer and app are tested
- **THEN** record separately build, installer, launch, in-app flows and any unavailable clean machine

### Requirement: Native creator session
The application SHALL support tag selection, three previews, seeking, layer edits and one approved delivery without touching originals.

#### Scenario: Native creator session in production
- **WHEN** an editor opens the isolated four-source renovation project
- **THEN** support tag selection, three previews, seeking, layer edits and one approved delivery without touching originals

### Requirement: Offline Windows trial
The alternate Windows client SHALL invalidate export approval when editing settings change.

#### Scenario: Changed selection
- **WHEN** an editor changes the order after preview
- **THEN** a fresh preview and explicit approval are required before delivery
