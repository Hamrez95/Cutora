## ADDED Requirements

### Requirement: Blender overlay pipeline
A Blender-produced motion SHALL be an additive cataloged alpha asset with real geometry motion, validated source and render hashes, preserving existing IDs.

#### Scenario: Blender overlay pipeline
- **WHEN** the robot Wave action is rendered and chosen
- **THEN** the worker resolves robot-rig-wave without changing existing robot-nod and approved preview/export retain exact timing and audio

### Requirement: Reusable rigged character library
The library SHALL provide original editable compatible rigs/actions, distinct pose or face controls, reproducible renders and license metadata.

#### Scenario: Reusable rigged character library
- **WHEN** a new animated asset is added
- **THEN** verify actual deformation, temporal motion and editable source before counting it

### Requirement: Complete local templates
The library SHALL support parameterized R01–R11 templates, objects, scenes, caption styles and motion/audio assets with safe fallbacks and manual configuration.

#### Scenario: Complete local templates
- **WHEN** a template is selected without adequate inputs
- **THEN** show missing requirements and fallback instead of inventing source or data

### Requirement: Local reference paths
Cutora SHALL transfer numeric position timing from a supported local Lottie layer onto a chosen overlay without loading reference media or executing expressions.

#### Scenario: Applying a reference path
- **WHEN** a user selects a compatible animated 2D position and applies the path
- **THEN** preview and approved export follow the same normalized samples over the chosen layer interval and preserve audio

#### Scenario: Unsupported motion
- **WHEN** there is no compatible motion or the file exceeds 2 MB
- **THEN** the picker reports the limitation and keeps the existing layer unchanged

### Requirement: Reusable creator templates
The application SHALL identify the missing input and let the editor replace or omit the affected beat without fabricating product claims.

#### Scenario: Reusable creator templates in production
- **WHEN** a recipe, renovation, product or software template lacks a mandatory asset
- **THEN** identify the missing input and let the editor replace or omit the affected beat without fabricating product claims

### Requirement: Disclosed conceptual motion

The application SHALL distinguish explanatory graphics and AI-generated conceptual motion from recorded footage and require explicit choice and review. A generated substitute SHALL NOT be represented as evidence of a physical event or actual product result.

#### Scenario: Concept asset on an unsupported step

- **WHEN** an editor chooses an illustration for a missing shot
- **THEN** show a visible concept disclosure during that layer in both preview and approved export, even in a clean caption style, preserve audio and existing asset identities, and do not add fictional evidence.
