## Why
Windows service-level tests and package extraction passed, but native Electron failed 0x80000003; latest #65/#66 were Linux Blender only.

## What Changes
Prove actual latest-main GUI and clean install, resolve environment failures, confirm user journeys.

## Capabilities

### Modified Capabilities
- `desktop-platform`: extend acceptance and behavior described in the delta.

## Impact
- [RF12 / issue #12](https://github.com/Hamrez95/Cutora/issues/12) · [snapshot](../../evidence/baseline-f7ebf7c/issues/12.md)
- Prior precise Windows commands: [runbook](../../runbooks/reel-factory-windows.md).
No paid services, private uploads, destructive operations, publishing or production deployment. Existing working behavior is preserved unless explicitly changed.

## Creator workflow · RF12

The worker can render while the desktop still fails before first paint. Native creator session extends this change under the existing desktop-platform capability. See [measurements and scope](../../evidence/creator-direction-2026-12-28.md). Pilot results do not establish native acceptance.
