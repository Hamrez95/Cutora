# CD02 initial offline Codex app-server probe

Development-only probe, no account, credentials, inference, media access or runtime dependency. The selected official CLI candidate is **@openai/codex 0.180.0**. Do not start a subscription/login flow, use developer authentication or expose the raw transport to Electron renderer as a side effect of this check.

## Reproduce

Install the pinned official package in a separate developer environment if needed (not the app's package.json or installer), confirm provenance and executable:
```powershell
codex --version
codex app-server generate-json-schema --out "<external fresh schema directory>"
node scripts/dev/probe_codex_app_server.mjs "<absolute path to official codex.exe>"
```

The probe requires the actual executable, not a .cmd shim. It rejects versions other than 0.180.0, spawns with a newly created isolated temporary Codex home/workspace, sanitized environment, no inherited API keys or existing user profile and stdio transport. It performs initialize/initialized, account/read with refreshToken=false, requires no connected account, then starts an ephemeral read-only thread with approvalPolicy=never. It never sends turn/start, login or opens a browser. Incoming server requests receive a denial; protocol exceptions terminate rather than replay. A passing result requires observed thread ID and appropriate sandbox/approval policy, not merely initialize success. Never relax sandbox/approval mode to make the probe green.

The generic `src/main/codex-protocol.ts` is bounded local JSON-RPC framing only. It must remain main-process internal and be wrapped by a narrowly authorized service before any integration. `tests/codex-protocol.test.ts` covers split UTF-8 data, out-of-order results, event delivery, approval/tool denial, oversize/malformed/unmatched RPC, timeout, sanitized errors and child-exit rejection. It does not prove a live model, actual agent sandbox, or complete protocol parity.

## Windows follow-up — 2026-12-30

[Offline start/read/list/unsubscribe and exit passed](../evidence/rc85.md) with no account or turns. Resume and interruption remain fixture-only.

## Actual result — 2026-12-29

Linux cloud; Node 24.24.0, installed host CLI 0.172.0-alpha.2 and isolated official npm @openai/codex 0.180.0. Generated both versions' JSON schema. Exact reviewed stable protocol fields supported initialize, account/read refreshToken=false and thread/start with cwd, ephemeral, read-only sandbox and never approval. PASS initialize and isolated unauthenticated account/read on both. FAIL real thread/start with -32603; independent isolated fresh home with mode 0700, sanitized environment and read-only sandbox also failed: cloud nested sandbox reports "app-server socket directory must be a user-owned directory with mode 0700". No changes made to host restrictions, no account/model use or requests. Test on a normal isolated Windows environment next; CD02 remains open. CD03 live auth, native GUI and unrestricted command controls remain unimplemented.
