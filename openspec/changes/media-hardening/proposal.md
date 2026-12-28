## Why
Original media workflow has partial desktop delivery, but physical storage, full library relocation and camera/codec recovery remain.

## What Changes
Finish T01–T06, T09–T11 and explicit safe media contract.

## Capabilities

### Modified Capabilities
- `media-ingest`: extend acceptance and behavior described in the delta.
- `media-storage`: extend acceptance and behavior described in the delta.
- `media-preview`: extend acceptance and behavior described in the delta.

## Impact
- [Full legacy media contract](../../evidence/baseline-f7ebf7c/docs/specs/MEDIA_WORKFLOWS.md) · [T01–T11](../../evidence/baseline-f7ebf7c/docs/implementation/TASKS.md)
No paid services, private uploads, destructive operations, publishing or production deployment. Existing working behavior is preserved unless explicitly changed.

## Creator workflow · T09

Video analysis needs inexpensive visual evidence without moving camera originals. Private proxy inspection extends this change under the existing media-preview capability. See [measurements and scope](../../evidence/creator-direction-2026-12-28.md). Pilot results do not establish native acceptance.
