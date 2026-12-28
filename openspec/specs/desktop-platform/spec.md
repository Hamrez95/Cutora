# desktop-platform specification

## Purpose
Local Windows app shell, native modules, privacy and verified release boundaries.

## Requirements

### Requirement: Local-first boundaries
The app SHALL keep private media, project data, credentials and model weights outside Git; paid services, upload, social publishing and destructive actions require explicit authorization.

#### Scenario: Local-first boundaries
- **WHEN** development or acceptance is performed
- **THEN** use synthetic fixtures unless specific real inputs are authorized

### Requirement: Native runtime
The package SHALL pin Electron/SQLite/FFmpeg runtime provenance and distinguish build/package validation from install and native launch.

#### Scenario: Native runtime
- **WHEN** an installer is built
- **THEN** report unpack/checksum/ABI separately from clean install and GUI pass

### Requirement: Accessible interface
The app SHALL maintain Persian RTL, user-selected theme and reduced motion; avoid fake progress and report unavailable capabilities.

#### Scenario: Accessible interface
- **WHEN** a user performs a background job
- **THEN** show verifiable state and useful error rather than simulated success

## Baseline evidence and limitations
Source package.json (0.2.14), forge config, scripts/prepare-media-runtime.mjs, renderer and Electron smoke tests. Native GUI 0x80000003 in restricted Windows; build/unpack/SQLite SELECT 42 passed in earlier baseline. Main #66 has not been clean-installed.
