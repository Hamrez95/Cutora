# creative-assets specification

## Purpose
Versioned local assets and compositing with verified identity and provenance.

## Requirements

### Requirement: Catalog validation
A catalog SHALL include stable ID/version, kind, tags, render and thumbnail hashes, dimensions/timing, origin and license; missing, duplicate or corrupted resources SHALL fail visibly.

#### Scenario: Catalog validation
- **WHEN** an asset is read or installed
- **THEN** verify metadata and actual hashes without substituting a different asset

### Requirement: Overlay controls
Supported local alpha overlays SHALL expose editable order, start/end, speed, position, color and size; preview and approved export SHALL use the same recipe.

#### Scenario: Overlay controls
- **WHEN** a user adds, removes or changes up to three ordered overlays
- **THEN** preserve source and expected audio, changing only approved presentation

### Requirement: Offline package
An asset pack SHALL verify its manifest and install without network; removal SHALL affect only verified pack-owned files.

#### Scenario: Offline package
- **WHEN** a user modifies a pack file or adds unrelated files
- **THEN** preserve modified/unrelated files and report them

### Requirement: Editable rig pilot
The Blender pilot SHALL provide source editable rig and distinct GLB actions with tested mesh motion, not imply complete rig or production integration.

#### Scenario: Editable rig pilot
- **WHEN** the programmer/presenter or mechanical robot pilot is reopened and exported
- **THEN** verify skin/weights, action identity, deformation or rigid distances as appropriate

## Baseline evidence and limitations
Sources: scripts/creative/{blender_rig.py,blender_robot.py,check_rig.py,check_robot.py,alpha.mjs,bundle.py,install_bundle.py}, scripts/reel-factory/motion01.json and motion3d.json, src/main/creative.ts and tests/creative.test.ts. 27 2D and 32 3D transparent loops, 3 pilot characters, 12 prior motions, 20 objects, 3 scenes. #65/#66 Blender actual Linux reimport only, not runtime alpha/picker. Issue #49 remains open.
