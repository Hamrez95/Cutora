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
