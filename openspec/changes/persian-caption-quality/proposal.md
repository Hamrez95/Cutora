## Why
Windows Whisper synthetic reference had errors on mixed Persian/Latin words; current shared-story captions are phrase-level and partially editable.

## What Changes
Complete RF10 and S02/S05. Improve actual transcription, timing and native visual review while retaining clean audio.

## Capabilities

### Modified Capabilities
- `persian-captioning`: extend acceptance and behavior described in the delta.

## Impact
- [RF10 / issue #10](https://github.com/Hamrez95/Cutora/issues/10) · [snapshot](../../evidence/baseline-f7ebf7c/issues/10.md)
No paid services, private uploads, destructive operations, publishing or production deployment. Existing working behavior is preserved unless explicitly changed.

## Creator workflow · RF10

Synthetic speech lost Atlas 60 and hotword prompting sometimes introduced unrelated words. Verifiable Persian terms extends this change under the existing persian-captioning capability. See [measurements and scope](../../evidence/creator-direction-2026-12-28.md). Pilot results do not establish native acceptance.
