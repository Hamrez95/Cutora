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

## Windows offline provider follow-up on #96

Windows Node 24.22.3, Codex CLI 0.180.0, Electron dependency 45.1.0. Branch feature/director-offline-session. Main-only adapter verifies initialize and account/read with refreshToken false. The isolated signed-out observation carries unknown entitlement and no consent. A main-owned confirmation callback must accept a snapshot of the exact scope. Revocation or proof replacement during confirmation invalidates it. The transport cancels on account notifications, enforces a total output cap and deadline and stops on account, library, renderer or shutdown transitions. No login, model turn, upload or legacy token transfer.

PASS 54 focused tests, two Linux fixture tests skipped, typecheck and sender checks. The platform-dependent test expectation was corrected to use path.join. PASS individual offline and synthetic resume probes with zero model turns. FAIL intermittent Windows EBUSY during temporary database cleanup even with extended retries. The process and cleanup guards reject unsafe cleanup and report cleanup-pending rather than claiming readiness. Earlier unconfirmed probes retained under the isolated temporary root for review. Do not merge this branch until the Windows lock is understood. Native GUI, live provider eligibility, sandbox enforcement and CD14 NOT RUN.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/director-security.test.ts tests/director-session.test.ts tests/codex-protocol.test.ts tests/codex-probe-lifecycle.test.ts tests/chatgpt-plan.test.ts tests/reel-factory-history.test.ts tests/quick-production-ui.test.tsx tests/director-local.test.ts tests/reel-story.test.ts
node scripts/dev/probe_codex_app_server.mjs A:/workspace/cli180/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe
node scripts/dev/probe_codex_app_server.mjs A:/workspace/cli180/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe --resume
$env:OPENSPEC_TELEMETRY='0'
& A:/workspace/spec242/node_modules/.bin/openspec.cmd validate embedded-codex-director --strict
```

Next reproduce the Windows lock with the isolated binary and inspect only the probe-owned handles and child lifetime. Verify graceful cleanup without changing protections. The independent local drafts work was merged in #97.
