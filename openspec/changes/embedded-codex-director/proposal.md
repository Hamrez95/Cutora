## Why

D13 (owner approved 2026-12-29): eliminate the need to leave Cutora for a separate Codex conversation when producing content. The direct Codex skill from D12/#78 is a useful manual bridge, but a creator should select footage and complete the editing conversation, review and delivery inside the app. Make this the next highest-priority product increment, with Windows GUI acceptance (#12) as its release gate.

This is not a strategy to rebuild the whole Codex interface or bypass subscription limits. Start with Codex as a supervised director and local tools as execution engines. Once the in-app production flow is accepted, progressively move repetitive work into deterministic and local-model components, so fewer/smaller requests reach Codex and creators can keep working when the model is unavailable.

## What Changes

- Add a dedicated Persian RTL **AI Director / Content Assistant** workspace with persistent project conversations, context selection (tags, clips, brand, destination), streamed progress, explicit data/approval controls, pause/interrupt and resumable jobs. The user communicates in natural language within Cutora.
- Use the official local Codex app-server integration over stdio, with a supported account/plan flow verified for this exact application. The existing direct production skill and local workers remain the creative/processing primitives; no new general-purpose NLE.
- Connect chat to typed local operations for source evidence, stories, timeline edits, motion, Persian speech captions, preview and approved export. The user can also ask for social caption/copy, hashtags, cover/thumbnail, title, video description and other publish-ready metadata. The user can edit those independently and export a complete package.
- Keep Codex's access constrained to user-authorized project context; no unrestricted media access, hidden model calls, raw media upload, automatic posting or paid fallback. The account connection is independent of permission to send project data.
- After P0 acceptance, improve the autonomous engine in the secondary development track (not a user-facing scheduled task). Use the same typed operations and project artifacts to replace repeated model decisions, not a second media pipeline. Demonstrate token/time/quality improvements on matched fixtures before changing defaults.

## Capabilities

### New Capabilities
- `embedded-director-chat`: supervised in-app Codex conversations, project-scoped editing and production control, safe integration, explicit acceptance and local fallback.

### Modified Capabilities
- `content-studio`: conversational editing of the complete publication package including cover and platform-specific copy; confirmed local-only deliverables.
- `reel-jobs-and-models`: bounded model/context usage, cache reuse, resilient provider selection and measured incremental migration to local execution.

## Impact

GitHub [#79 / CD01–CD14](https://github.com/Hamrez95/Cutora/issues/79) is the P0 parent; detailed tasks in this change are canonical. Integrate with RF01–RF12 (#1–12), CAL (#49), T07/T08 and D11/D12, without duplicating their existing acceptance checklists. Likely touchpoints: src/main/chatgpt-plan.ts, director-job.ts, production-service.ts, reel-factory.ts, local-vision.ts, src/preload.ts and shared contracts, renderer/production + studio, worker/creative scripts and SQLite persistence. No existing product capability is declared complete by this proposal.

Official sources: [Codex platform](https://developers.openai.com/blog/codex-as-a-platform), [app-server for Sign in with ChatGPT](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server), [official preview limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations), [Codex source](https://github.com/openai/codex). Validate exact version/protocol and eligibility at implementation. Native Windows release is still blocked; no real authentication, account action or new model calls in this planning change.
