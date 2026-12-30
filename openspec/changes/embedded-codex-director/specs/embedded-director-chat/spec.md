## ADDED Requirements

### Requirement: In-app project director conversation
Cutora SHALL provide an in-app persistent, Persian-friendly conversation for a selected content project, brand, tags or clips, with explicit context and streamed work/status. The creator SHALL NOT need to open a separate Codex UI for supported production steps.

#### Scenario: Creator starts a project conversation
- **WHEN** a user selects two tags and requests three renovation reels in Persian
- **THEN** the app opens a project-bound thread, displays the selected context, produces reviewable proposals, and exposes progress and explicit choices in the app rather than delegating the conversation to another UI.

#### Scenario: Resume after restart
- **WHEN** the creator reopens an interrupted thread in the same project and account
- **THEN** restore verified history, draft, pending job and last successful state without silently issuing duplicate inference or render requests.

### Requirement: Official bounded Codex connection
The application SHALL use a supported official Codex app-server interface with a verified selected account/model and scoped consent, a controlled child process and typed local operations. The renderer MUST NOT receive credentials or arbitrary execution access. Live unsupported access SHALL fail clearly without hidden paid/provider fallback.

#### Scenario: Provider is unavailable or limited
- **WHEN** account authorization, token refresh, eligible model, quota or app-server capability is unavailable
- **THEN** report the actual state, preserve project work and provide explicit local/manual options or wait for reauthorization; do not switch to a paid API or repeat an uncertain model call.

#### Scenario: Account switch
- **WHEN** the creator changes account or workspace
- **THEN** separate credentials, grants, conversation and usage; never resume a private thread under the new account silently.

### Requirement: Scoped local editing operations
The director SHALL use bounded, versioned and validated operations for media catalog, analysis, transcript, story, motion, cover and rendering. Original files SHALL remain read-only by default and private data SHALL NOT be transferred without explicit scoped permission. No unrestricted shell, arbitrary model commands or uncontrolled tool escalation.

#### Scenario: Malformed or unauthorized tool request
- **WHEN** a proposed tool call references an ungranted file, stale hash, another project, unsafe path, executable string or unauthorized transfer
- **THEN** reject it before execution, preserve existing data and show the relevant approval or error.

### Requirement: Evidence grounded creative alternatives
The director SHALL derive shot suggestions from available source evidence, identify uncertainty and show D11's three missing-footage options, with disclosed conceptual motion highlighted and no invented event.

#### Scenario: Missing final reveal
- **WHEN** required final room footage cannot be verified
- **THEN** allow the user to record it later, propose an alternate available story or explicitly select labelled conceptual graphics, without claiming the missing event occurred.

### Requirement: Preview revision and explicit final delivery
The director SHALL expose editable plan, style and local rendered preview, support scoped revisions and undo, and only produce final deliverables after explicit approval of the exact selected version and destination.

#### Scenario: Creator requests different motion or subtitles
- **WHEN** the user revises a presentation-only option
- **THEN** retain locked source ranges and audio, reuse existing transcription and plan, show the revised preview and require fresh approval of changed output.

#### Scenario: Stale or unapproved export
- **WHEN** the user or agent changes the recipe after preview or attempts final render without current approval
- **THEN** refuse final render until exact new preview/plan is reviewed and approved, preserving previous completed outputs.

### Requirement: Editable reference-inspired brand style
The director SHALL transform an authorized reference or style brief into an original, reviewed brand-scoped preset with editable layout, pacing, caption, motion and cover parameters. Distinguish observed traits from inferred design. Scoped revisions SHALL preserve unaffected cuts, audio and settings.

#### Scenario: Creator supplies a reference and changes placement
- **WHEN** a user asks to match the reference's pacing and move a subtitle or animation to the left
- **THEN** show the observed style and a local representative preview, apply only the requested editable settings, preserve other approved settings, invalidate approval of the modified preview, and let the creator confirm the new version and save it within the selected brand.

#### Scenario: Reuse an approved style in another project of the same brand
- **WHEN** the creator selects a previously reviewed style preset
- **THEN** reuse validated parameters and catalog identities with no unnecessary reference reanalysis, resolve actual target aspect and footage availability, and disclose any unsupported or changed assets rather than inventing a substitute.

### Requirement: Footage quality review and selectable looks
The director SHALL diagnose source quality locally and suggest optional repairs and editable color/lighting looks, showing an original comparison. The creator SHALL select the correction and preview before approval; flicker repair and creative grade are separate. Do not silently convert HDR or claim detail recovery.

#### Scenario: Creator supplies dim flickering renovation footage
- **WHEN** a selected clip has uncertain lighting or suspected flicker
- **THEN** inspect actual motion/color metadata, suggest bounded local corrections and comparable looks without automatic grading, preserve source/timing/audio, show supported versus unavailable repairs, and let the creator select the exact preview before rendering.

#### Scenario: Source is HDR or a look changes
- **WHEN** the clip is HLG/PQ/10-bit or user adjusts only the grade parameters
- **THEN** preserve native color unless a reviewed explicit conversion is approved, reuse source analysis/transcript and local cut without additional model inference, invalidate only changed preview approval.

### Requirement: Simple first-clip production path
The main Cutora app SHALL provide an obvious route from the content desk and video library to local content production with one or more explicitly selected clips. Advanced configuration and manual Resolve planning SHALL be optional. Local editing SHALL not require a provider account or model selection. Status and history SHALL NOT cover media selection controls. Show actual source ranges and the supported shot duration bound; no final export without explicit preview approval.

#### Scenario: Creator starts from a single library video
- **WHEN** the creator opens the content desk, chooses video selection, and selects one available video (or uses its dedicated edit button)
- **THEN** show the selected source and editable local draft immediately, with a clear build-preview action, optional caption/color/layout controls and no required brief form or login; an available short clip uses its full supported range, and a longer clip shows the editable per-cut bound.
- **AND** queue exactly the selected source identity, preserve it across incidental refreshes, keep the draft available on a queue error, show preview status without obscuring the library, and expose explicit approval of the preview before final output.

#### Scenario: Creator selects multiple clips or uses advanced planning
- **WHEN** more than one video is selected, or a creator deliberately chooses the advanced two-tag or manual Resolve flow
- **THEN** retain the selected media context, distinguish one combined narrative from separate/three-reel workflows, and show additional controls only when requested.

### Requirement: Fixed playable editing style samples
The main app SHALL offer bundled, locally playable short original samples for each supported editing style, using the same illustrative scene for comparison. Sample playback and preset selection SHALL NOT call a model or start a render. Previewing the creator's own footage SHALL remain a separate explicit action.

#### Scenario: Choose cinematic without spending tokens
- **WHEN** a creator plays the cinematic sample and selects its style
- **THEN** apply the local presentation preset without changing source ranges, captions, audio or overlays, and wait for an explicit build-preview action before rendering the selected footage.

#### Scenario: Preserve manual edits when choosing a style
- **WHEN** a creator selects a style on a draft with explicit ranges or a color grade
- **THEN** preserve those ranges and grade; offer separate explicit local actions for the suggested grade and shortening long shots to the pace cap, disclosing possible speech loss. Do not start a preview or model job.
