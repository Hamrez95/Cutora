# Director security boundary · 2026-12-30

Base: df5698328f6932d452cc0ca48ad122ad30896b79 (PR #94). Linux, Node 24.24.0, npm 11.21.1. No Windows machine, live login, paid call, private media or model turn used.

## PASS
- `npm run typecheck`
- `OPENSPEC_TELEMETRY=0 npx --yes @fission-ai/openspec@2.4.2 validate embedded-codex-director --strict`
- `node node_modules/vitest/vitest.mjs run tests/director-security.test.ts tests/director-session.test.ts tests/codex-protocol.test.ts tests/chatgpt-plan.test.ts`: 25 tests.
- Synthetic entitlement tests distinguish observations from permission; reject wrong account/workspace/model, traversal, extra fields, shell/upload/export, changed hashes, expired/revoked grants and revocation during lookup. Identity tests use locally generated RSA keys and a mocked token endpoint with loopback callback. Existing approval tests cover stale preview and source preservation.
- Main IPC still checks trusted sender. Only signed-out, isolated, pinned Codex probe is reachable; environment is explicitly constructed, not inherited. No tool dispatch or real account proof is enabled.

## NOT RUN / remaining
- Windows native UI, actual Codex sandbox enforcement and OS ACL review, authenticated account/model eligibility, refresh/revoke/restart and actual tool/turn execution. A catalog or account/read result alone is not entitlement. The internal proof seam has no live provider adapter.
- Full regression, installer and validation of all OpenSpec changes not run in this slice. CD03/CD04 and CD14 remain open. No Windows acceptance is implied.

## Next
Implement the verified official provider adapter and lifecycle with explicit scoped consent, then exercise the typed boundary from a controlled server-request handler only after sandbox and capability enforcement are proven. Test synthetic Windows fixtures and separately request consent for any live turn.

## Probe lifecycle follow-up
The isolated probe now uses a dedicated app-owned directory and cleans only its own freshly created probe after confirmed child exit. Cleanup refuses symlinks, relocated paths, hard-linked files and oversized trees; suspicious or unconfirmed processes leave the probe for review. Linux synthetic executable tests exercise a real child restart and a linked-file refusal. This is not a Windows ACL or sandbox proof.
