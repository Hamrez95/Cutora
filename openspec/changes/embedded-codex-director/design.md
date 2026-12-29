## Context

At main #78 (`38ed29f`), Cutora has local catalog, shared story/approval/render, editable phrase captions, creative motion packs, design-time Qwen-assisted recipes, existing plan-login code, local vision, and a manual director-job handoff. D12 added `$cutora-direct-edit` and a private TinyASR feasibility probe. The latest native desktop execution is unverified (Electron 0x80000003), including a real creator's user journey. Do not equate any worker proof with native acceptance. The prior [direct production bridge](../../runbooks/direct-codex-production.md) remains an immediate fallback; it should stop being necessary for the everyday workflow once D13 passes.

Current source map:
- `src/main/chatgpt-plan.ts`: opt-in OAuth/PKCE/signature/subject/scope handling and in-memory session/model catalogue; does not yet prove refresh lifecycle or app-server access.
- `src/main/director-job.ts`, `production-service.ts`: versioned approved handoff, production stages, local package; script `scripts/inspect-director-job.mjs` validates handoff and source hashes.
- `src/main/reel-factory.ts`, `src/shared/reel-story.ts`, `scripts/reel-factory/worker.py`: local shared stories and rendering; use existing attempt ledger and worker checks, do not bypass them.
- `src/main/creative.ts`, `src/shared/creative.ts`, `src/shared/shot-gap.ts`, creative scripts: catalog identity, reusable motions, disclosed concept illustrations; #49 remains open.
- `src/renderer/production/{ProductionStudio,StoryEditor,ResolveReview,Packaging}.tsx`, `src/renderer/studio/MediaBrowser.tsx`: integrate existing panels rather than building duplicate editors.
- `src/main.ts`, `src/preload.ts`, `src/shared/contracts.ts`: narrow, typed IPC. Main handles privileges, renderer never gets secrets or arbitrary filesystem access.

## Goals / Non-Goals

**P0 (next user-visible milestone):** select footage or projects and converse with Codex in Cutora in Persian, propose a credible story, review editable cuts/motions/captions/cover/copy, request a local sample, revise it and approve the exact requested final deliverables, without opening Codex UI. Sign-in browser is allowed only as the official interactive login flow. Finish this vertical slice before broad autonomous-engine expansion; work on #12 normal Windows launch in parallel because native acceptance is required. Narrow dependency tasks from RF/CAL are allowed if necessary.

**P1 (after P0 acceptance):** make common tasks cheaper/faster using deterministic local processing and local models; prefer no remote call for operations whose input/output is known. Gradual rollout behind explicit capability flags, compare against P0. Keep manual and Codex paths available. This is a secondary development track, not authorization to run unattended recurring jobs in the user's account.

**Non-goals:** generic IDE/chat clone, replacing DaVinci, unrestricted shell chat over personal disks, private media upload, paid API fallback, subscriptions or posting, live social-account integration, copying reference artwork/music, developing a full NLE, or promising unlimited plan tokens. P0 cover generation uses local frames/graphics/typography; image generation is not assumed to be available through the selected provider. Existing process and release safeguards remain in force.

## Decisions

### D13.1 — User journey and product surface

1. **Start**: entry from library/tag selection, content project, or direct Assistant tab; choose current brand/project and destinations (Reels/Shorts/YouTube, custom). Show selected clip count, offline/unsupported states, actual duration, optional uploaded brand assets and explicit permission scope.
2. **Conversation**: persistent local project threads in RTL with assistant/model responses, short actionable step indicators (not hidden reasoning), stop, retry and ask for confirmation. Typed suggestion cards coexist with natural language; thread switching does not move jobs or leak context.
3. **Creative proposal**: source evidence card with clip IDs/time ranges and uncertainty, 1–3 plausible variants when material permits; absent steps use D11's three choices (record list, alternative, labelled conceptual motion). No fabricated completed reveal or brand facts.
4. **Preview**: user selects a recipe, sees rendered sample, compares/corrects Persian caption style/words, motion, crop and color; optionally requests actual local cover variants and draft publication text. Scope each revision to requested fields. Restore prior version; style-only operations reuse cut and transcript.
5. **Deliver**: show exact requested outputs per destination, version hash and size estimate; click explicit approval. Render local final and verify source integrity, audio, decode, timing, style and file manifest. Offer copy/download/open-folder controls. Posting remains manual and outside this change.
6. **Continue**: reopen same local chat and job after restart, restore current committed plan/preview and usage ledger. Failed provider/invalid plans leave previous approved recipe intact. Local edits/manual renderer stay usable when Codex limit is reached.

Default layout: left project/thread list, central conversation with actions, right project context / storyboard / output panel, full-width preview when needed. On small window collapse side panels instead of shrinking Persian text; keyboard accessible, focus visible, status announced; use existing Cutora theme and layout language, no duplicate full timeline editor. Use natural Persian labels; distinguish کپشن انتشار from زیرنویس گفتار.

### D13.2 — Official app-server bridge

Use a main-process service (for example `codex-director`) wrapping an explicitly discovered/pinned official Codex CLI/app-server binary with version and protocol capability probe. No custom ChatGPT website automation, fake session login, scraping credential files or unofficial backends. Prefer stdio JSON-RPC newline-delimited framing and `spawn` with argument arrays, no shell interpolation; discard/redact stderr and cap line/message buffers, event backlog and concurrent jobs. Validate schemas generated/documented by the selected binary, not assumptions from another version. Verify `initialize`, `initialized`, thread creation/resume, turn start, streamed deltas, tool/approval events, status/error and interrupt. Correlate requests with monotonic IDs, thread/turn/project IDs, handle out-of-order/disconnect/unknown events, timeouts and child exit. Only documented success state is success; do not silently retry uncertain turns. No open TCP listener by default.

Official resources:
- https://developers.openai.com/blog/codex-as-a-platform
- https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server
- https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations
- https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions
- https://github.com/openai/codex

Where eligible, the documented open-source Sign in with ChatGPT route uses a user-approved OAuth access token and configured Responses provider with HTTP/SSE; the app owns refresh and restarts app-server before resuming the saved thread. Model/list is a catalog, not proof of entitlement. Verify eligibility, account scope, workspace and actual selected model; private/internal Cutora distribution must meet the chosen official route's terms. Alternatively assess the official locally installed Codex account mode for personal usage; explicit user sign-in and capability check are required, not token copying. No account login or real inference occurs until user separately authorizes. If neither route works, show unsupported and retain D12/manual/local choices. No separate API key, automatic paid fallback or hidden usage. Account-specific subscription limits still apply.

The SIWC preview excludes some hosted tools (including hosted image generation, file search, Code Interpreter, native computer use and transcription endpoints; audio/video inputs are unsupported on this route). Do not promise full Work feature parity or direct video upload. Local ASR, analysis, motion and rendering are existing tools. Cover generation may use local approved frames and typography/artifacts. If a desired tool/provider requires additional access or cost, report unavailable unless separately approved.

### D13.3 — Safe context, tools and permissions

Use app-owned project/brand/thread identifiers, resolved path bindings, immutable input hashes, a scratch workspace, and versioned job manifests. Raw paths, tokens, private transcripts and images are not automatically inserted into remote prompts. Identity consent is distinct from scoped permission for model processing: UI shows provider, category (brief text, approved transcript excerpt, selected frame or none), bounded size/count, source scope, purpose and duration. No raw video/audio upload, no broad library scan, no cloud transcription. User can revoke scope; revoke prevents further dispatch and cancels/blocks active jobs when possible; cannot undo data already sent. Default local processing; test that logs, errors and tool outputs cannot leak credentials/private paths.

Use a restricted local execution/tool bridge with allowlisted operations and parameters such as:
- `catalog.query`, `clip.probe`, `analysis.local`, `asr.local`, `evidence.select`: return bounded, redacted result refs and allowed metadata, not media bytes.
- `story.propose`, `recipe.validate`, `motion.place`, `captions.review`, `cover.preview`, `copy.propose`: structured operations with known schema and project ownership; changes create a version and invalidate stale approvals.
- `render.preview`, `render.approved`, `package.export`: local jobs with path containment, source hashes and exact plan/approval validation. Only renderer-driven explicit approval can issue one-time final-render token; a model message or tool result is not approval.
- Local Resolve/Blender capability probes; only supported working functions, not claims of native control.

Use official app-server dynamic tools/approved local interfaces if available in the tested configuration. Container/sandbox, filesystem permissions and network restrictions must actually prevent escape and exfiltration; simply telling Codex not to read files is insufficient. Prefer projecting a sanitized manifest and opaque references; media workers access only authorized sources and do not send raw output to the model. The Codex process is not given personal archive roots or unrestricted shell by default. Allow only an isolated scratch folder and explicit tool grants, deny/require approval for unknown actions, read-only originals, no credentials inherited by invoked editing tools, no model-generated shell/FFmpeg filter execution. Test path traversal, symlinks/reparse, malicious prompts in media filenames/metadata, cross-project requests, stdout/stderr leakage and protocol surprises. If safe restrictions cannot be enforced, do not enable live integration. Main owns secrets and policy; preload exposes limited methods; renderer receives sanitized status/deltas, not arbitrary JSON-RPC access.

### D13.4 — Artifacts, local persistence and quality

Reuse SQLite and current Content Studio production version/manifest contracts. Proposed new local records: project/thread mapping, message/event summaries, grants, job state, provider usage/unknown flags, tool results/artifact refs, draft/approval/output IDs. Use migrations/rollback and bounded retention; preserve history and privacy; support project deletion only under explicit policy without removing originals. Agent session IDs are associated with account/workspace and never silently resumed on a different identity. Keep large audio/video, raw files, caches and credentials outside Git. Store secure credential/session separately from artifact metadata; no plaintext tokens in records, IPC or logs.

Each final package references exact source hashes, shot ranges, caption transcript revision and style, asset IDs/versions/hashes, concept disclosure states, preview/render recipe version, selected cover and publish copy by destination. Render 9:16 or other selected ratio and requested quality/size, clean + captioned variants where chosen, SRT/VTT, thumbnail and editable TXT/JSON title/caption/hashtags/description/chapter data. Keep cuts and audio same for presentation-only restyles. Validate cover safe areas, font and RTL at mobile preview, brand palette and approved text. Never invent quotes, medical/nutrition claims, product availability/prices, renovation facts or performance promises. No API calls to social platforms; copy/export for manual publishing.

### D13.5 — Model budget and progressive local engine migration

Use existing RF05 attempt ledger and extend it to director requests/tool loops. **One user turn may create multiple inference requests**; count actual provider-reported requests/usage separately, reserve atomically for attempts under configured per-project/batch limits, and handle unknown usage honestly. Show model, configured cap, observed consumption, reset/retry action when known; interrupt/cancel safely. Never infer tokens from attempts or promise lower plan-limit usage without measurement. Make expensive remote inference explicit; no retry on timeout/unknown if it risks duplicate consumption, no fallback to paid or unauthorized account.

P0 context reduction: only scoped source IDs, short timed transcript/scene summary approved for transfer, exact user brief, relevant brand preferences and differences from prior version; no whole-repo scan, full video/frame dump, full chat replay or entire asset catalog. Use local index/search, cache keyed by workspace/account, source hash, model/backend/version, prompt/recipe, input selection and current consent. Cache never crosses brands/accounts; invalidate only changed dependency. Preserve exact prior plan; style-only, format-only, caption corrections, motion positioning, cover layout and output render should ordinarily be local operations with zero additional remote editing requests. Ask the user before sending expanded context or a new expensive turn.

**After CD14 is accepted, execute local engine evolution in normal development**:
- Stage LE01: deterministic orchestration/routing for media I/O, asset lookup, subtitle styling, packaging, versioning, preview/approval, local cache. Codex calls typed narrow tools or receives only a compact outcome.
- LE02: compare TinyASR/Whisper and local visual evidence models, preserve real timings/uncertainty, index only relevant source windows and reusable per-brand decisions (RF04/RF10/RF11). Keep chosen backend configurable; no unsupported or GPL-distribution assumption.
- LE03: semantic search and local rule/Qwen story planner for common repetitive narratives, with per-step structured schema/missing option, confidence and source proof. Codex handles ambiguous/high-creative choices and final critical review when user requests.
- LE04: local editable concept recipes, verified original visuals, camera/rig/motion templates, captions/cover and multi-destination packaging; no cloud unless explicitly authorized. Reuse accepted style/brand knowledge (CAL, RF06–RF10).
- LE05: progressively shrink remote prompts and requests: route simple intents to local tools, send only necessary deltas, reuse validated output and expose quality/usage regressions. Use selected model with user preference; explicit choices where unavailable.
- LE06: comparative acceptance on identical briefs/media from CD14 baseline. Record end-to-end creator time, quality/readability, correction time/count, time to preview/render, memory/CPU, number of actual provider attempts/requests, input/output tokens or billed values only when reported, cache hits, local failures, source SHA/audio. Compare before promotion; preserve manual/Codex fallback and rollback. Success is less remote dependence at equivalent or better output quality, not arbitrary token percentage.

Keep LE work mapped to the existing RF/CAL/S/T changes and explicitly secondary to delivering the first working in-app assistant. Do not create a new autonomous agent that consumes quota in the background. Use feature flags and small validated PRs. User can always request stronger Codex help for complex work without requiring it for deterministic tasks.

## Risks / Trade-offs

- Actual app-server version/plan entitlement, refresh, scope and tool security are not yet proven. Mock protocol tests and explicit live account/usage permission are separate gates; no unsupported feature assumptions.
- Native Electron failure is a blocking deployment issue; transport and synthetic service tests can proceed independently, but native UX acceptance cannot be claimed until app actually opens.
- Free-form agent execution can lose provenance, run unsafe tools or exhaust quota. Prefer typed operations, bounded context, model output validation, explicit grants/approval, no hidden cloud fallback, and source/media checks.
- Added chat complexity can slow product delivery. Reuse Content Studio and Reel Factory services, keep P0 small but complete, no duplicate pipeline or generic NLE. Favor one genuine workflow with high-quality presets over untested menu count.
- Story/storyboard or copy outputs may hallucinate. Review exact facts against input; concept graphics clearly disclosed; raw ASR vs corrected text kept distinct.
- Local replacement could degrade creative quality. A/B on identical fixtures and creator judgment; do not replace a proven backend on marketing benchmarks alone.

## Migration Plan

1. Official app-server probe + protocol fixture/no account; security/auth design/proofs. Continue #12 diagnosis in parallel.
2. Implement minimal project thread, IPC, approvals/stream/errors, isolated state; build UI.
3. Connect existing typed local editing/packaging services, small synthetic stories, real preview+final with manual approval. Verify no extra model usage for local-only revisions.
4. Test native Windows, with user-authorized live plan and synthetic source first, track failures/limits and installer. Actual real creator media separately and locally only after explicit scope.
5. Record evidence in status/tasks and archive only fully accepted P0 capabilities (split broader tasks if necessary). Continue LE01–LE06 via linked active changes; preserve compatibility, review quality and actual usage baseline before changing defaults.

### D13.6 — Reference-based style and scoped conversational adjustment

Owner refinement: offer reference clip selection plus editable natural-language and visual settings (including where the image, caption and animation appear). Preserve observed facts and uncertainty; do not copy source soundtrack, protected designs or proprietary assets. A clip is an authorized local reference for analysis, not a new output source; additional model data transfer requires scoped permission. Reuse existing reference-style directions and Lottie motion path as supported starting points, but produce independently editable parameters and actual preview. The initial typed `src/shared/director-style.ts` contract defines brand ID, preset ID/revision, aspect, pace/color, normalized canvas regions, captions mode/colors/scale/region, motion asset ID/version/hash and time/speed/region plus reviewed bounded reference observations. It validates ownership, region bounds, counts, identity, time and revision; no file/agent operations. It does not yet compose pixels or prove layout collision/safe zone, actual subtitle style implementation, reference analysis or persistence.

The offline assistant uses bounded local proposals applied explicitly in the shared story modal. Persist only selected presentation fields in the worker plan. Restrict speech revisions to caption edits and validated presentation values, bind to the previous hash, copy cuts and cues, and start with no approval. Compare original and grade at the same first-shot frame before overlays. No renderer credential or shell method.

Later CD09/CD10 and CD08 scoped revision will bind to actual story/caption/overlay and cover services rather than parallel renderer code. Translate one changed field into a version patch, keep other settings and old version, recompute only affected dependencies, and test at actual mobile ratio with rendered preview and user approval. For saved brand presets, use explicit chosen version and local output proof, keep workspace boundaries and verified hashes; error if a catalog identity no longer matches. The goal is to reuse approved style rather than reprompting for each video.
