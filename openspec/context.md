# Cutora project context and current decisions

**Read this instead of the former parallel SDD planning structure.** Baseline [PR #66](https://github.com/Hamrez95/Cutora/pull/66). Detailed earlier decisions and original evidence are preserved in [historical snapshot](evidence/README.md); current state and work order are in [status](status.md).

## Product direction

Cutora is a local-first Windows desktop tool for secure video library, indexing, direct ingest from camera/card/storage, independent backups, SSD/HDD working copies, and practical personal video production. No manual copying across dozens of directories. Later direction expands Reel Factory into tag-driven stories and Persian speech captions, show creative options before approving output, cover/title/caption metadata and flexible formats. A separate Content Studio provides structured planning and handoff to DaVinci/Jarvis. DaVinci remains a main editor for handoff workflows but **not a dependency for Reel Factory**; do not build a competing general-purpose timeline editor.

The target user chooses tags such as «خرید کاشی» and «کاشی‌کاری», gets three distinct, editable reel suggestions, reviews cuts, pace, color, motion, Persian captions, cover and selects outputs. Original audio and media are preserved. Missing source is disclosed; no fabricated footage, results, metrics, prices or quote. A separate idea-to-video flow may build synthetic original scenes without existing clips. Workspace/brand data is isolated (Mazeduneh, renovation, Hamrez, LifeMate, Stratino, Gymrez and other user-defined spaces), not automatic cross-brand sharing. General assets share only intentionally. Persian captions are a core feature, not optional functionality in the product definition; user may choose clean export with audio.

## Architecture and versions

| Component | Current repository / observed version |
|---|---|
| Application | package.json 0.2.14 |
| Electron / Forge | 45.1.0 / 8.0.1 |
| React / TypeScript / Vite | 19.3.1 / 7.0.2 / 8.3.5 |
| Node | package >=22.17; prior Windows 24.22.3, Linux 24.24.0 |
| SQLite binding | better-sqlite3 13.0.3 |
| FFmpeg/FFprobe | Windows bundled 9.0.2; historical system 9.1 |
| Python | Windows test 3.12.10 |
| Local ASR / text | faster-whisper 1.2.1 / HyperFrames 0.8.159 (prior Windows test) |
| Blender | 4.3.2 Linux pilot, not installed or verified on current Windows by migration |
| OpenSpec | 2.4.2 CLI; project-scoped Codex skills, spec-driven schema |

Main process handles privileged IPC, SQLite, filesystem and worker orchestration; renderer is not a trusted filesystem/process execution surface. Python worker and FFmpeg execute validated render plans, not arbitrary model commands. Projects/episodes/shots reference immutable identities and timed ranges. Originals, transcriptions, credentials, models and artifacts remain external to Git. SQLite/file operations must reconcile rather than assume atomic cross-resource transaction. User paths configurable; never hardcode machine identity/drive. See capability specs for contracts and runbooks for exact operations.

## Decision register (current)

- D01: Local-first, no paid subscriptions/API, no automatic cloud fallback or private upload. Official optional ChatGPT account connection requires scoped consent; live sign-in not established by static code. Token attempts are not billed tokens or dollars. Distinguish application requests from development allowance.
- D02: Asset identity uses full file hash; tags/projects don't move files. Unknown metadata/recovery status remains unknown. Only explicit selected-file trash from UI with confirmation, native trash and no permanent fallback; cleanup/release of relocation source is separate and requires verified destination and independent retained copy plus explicit per-operation authorization.
- D03: Old archive index is read-only; backup physically independent, not another partition. Restore and relink verify hash; previous roots preserved until acceptance. Test with synthetic media, no real-library mutation.
- D04: User prefers polished Persian RTL/LTR when translated, Vazir/Inter provenance, pastel visual direction with neutral VS Code Dark Modern-style dark theme/lilac accent (older purple dark rejected). Date display Persian Jalali / English Gregorian; missing capture stays null with file-date fallback. Selection/rename preserve source extension and identity.
- D05: Local Reel Factory supports optional cloud plan, local visual/manual alternatives, compare exact same clip/cut/transcript, final requires approval. HyperFrames and FFmpeg path distinct from manual libass story labels. For silent clips, no hallucinated speech or hidden muting. Preview/export styles cannot trigger needless reanalysis.
- D06: Creative library offline, original designs with provenance and license, editable rigs and genuine temporal motion. R04/R11 priority; existing 2D and rigid 3D assets retained. Quality-first, no color/speed variants inflated as new models. User wants full issue #49 scope; no claim that pilot reaches targets.
- D07: User authorizes ordinary implementation, focused tests, commits, pushes and merging tested PRs to main. Preserve dirty changes; no reset, force push or rewriting history. No public installer, social posting, private media or account action without specific approval. Use local app install only when explicitly authorized; current acceptance uses isolated profile.
- D08: Recommend lightest suitable model for 1–3 tasks, Persian reason/upgrade condition, never silently switch. Graphify only for dependency questions; avoid duplicate scans, full renders, log dumps or parallel agents without need.
- D09: OpenSpec is the active SDD source of truth. Baseline specs articulate observed/mandatory current behavior; incomplete enhancements remain deltas. Historical details are evidence, not instructions. User guide and visual design assets remain in docs/ because they are not competing SDD.
- D10: User requested Astra on Windows after this repository migration. Review #65/#66 independently and test real latest code. Avoid parallel changes; leave exact evidence for next agent.

## Decisions still pending (not routine blockers)

Explicit location/permission for real personal files; destructive release; paid or private/cloud account action; publication; significant changes to scope/architectural cost. Product technical choices may proceed safely on synthetic fixtures. True Windows GUI/clean install, physical disks, camera/MTP, Resolve integration and ASR quality are technical gates, not approvals that should prevent unrelated development.

## Reference material

Visual mockups and assets: [docs/design](../docs/design) (historical concept examples, not current UI evidence). User-facing [Persian user guide](../docs/USER_GUIDE.fa.md). Historical [Notion/brief, architectural reports, exact decisions, implementation history, plans and issues](evidence/README.md). Local artifact build [scripts/creative/README.md](../scripts/creative/README.md).

## 2026-12-29 · Missing footage decision

D11 (user confirmed option 4, with preference for option 3): when required footage has no reliable evidence, present all three choices, not a mandatory default: (1) missing-shot checklist, (2) alternative narrative using only verified footage, (3) concept motion graphics/animation to illustrate the missing idea. Feature option 3 prominently because the creator expects to use it most often; improve local AI-assisted motion quality in CAL. Never silently fill a missing real event or treat generated illustration as documentary evidence. The user explicitly chooses and previews. Where a graphic explains an unrecorded beat, render a clear concept disclosure even in caption-off exports. Metadata matches are leads, not proof.

## 2026-12-29 · Direct production bridge and ASR decision

D12: Until the autonomous engine is sufficiently capable, the creator may produce content directly using Codex and local editing tools, independently of Electron and app development. Use the project-scoped cutora-direct-edit skill and direct production runbook; preserve editable evidence and brand/style continuity, user approval, originals and local privacy. Do not fork the application or make the bridge another mandatory runtime. Evaluate Telegram TinyASR as a small offline Persian backend candidate, including the en-fa pack, using identical speech fixtures and license review before changing the default or including it in a distributed app.


## 2026-12-29 · D13 — embedded Codex Director is the next P0

Owner approved: put the content-production chat inside Cutora. Select project/tags/clips and ask in Persian for story/edit, motion, Persian subtitles, cover design, publication caption, hashtags, title and other platform deliverables; Codex helps generate and revise them in the app, with local tools, visible preview and explicit approval. Avoid switching to the separate Codex UI for supported jobs. Use official Codex app-server integration only, verified actual account/model and permission, not a separately paid API or unofficial authentication workaround. No bypass of plan limits. Raw media remains local and permitted scope governs any data sent to a model.

[Change: embedded-codex-director](changes/embedded-codex-director/proposal.md) / [GitHub #79](https://github.com/Hamrez95/Cutora/issues/79) sets the new priority. P0 CD01–CD14 first, with native Windows #12 in parallel; use existing RF/CAL and Content Studio primitives for the smallest complete creator workflow. D12 direct Codex skill remains a bridge/fallback. After P0 acceptance, complete and improve the autonomous local engine as a secondary development track (LE01–LE06), reduce the parts Codex has to do, make requests smaller and reusable, and measure actual quality/usage against a common baseline. Do not set up background schedulers or consume quota without authorized jobs. This ordering supersedes earlier directions to finish broad CAL/autonomous-engine scope first; prior evidence and open tasks remain valid.

## 2026-12-29 · D13 refinement — reference and editable style
The creator may supply an authorized reference sample or describe style in chat: pace/cuts, image/split layout and crop, subtitle placement, type, color, size, emphasized word, motion asset/position/interval/easing, cover and brand. Analyze only permitted local source evidence; translate observed visual traits into an original editable style preset, not a reconstruction of another creator's protected media. Show representative preview; scoped natural-language changes update only affected fields and invalidate changed preview approval. Save reviewed style versions per brand/project to reuse without re-explaining or re-analyzing. Distinguish reference clips, observed style and final content. User retains explicit selection and approval.

## 2026-12-29 · D13.7 — footage quality suggestions and looks
Owner requested quality correction for real clips (poor light/color, flicker, reduced apparent resolution) and selectable presets rather than silent automatic grading. Direct-edit skill should inspect source, offer original plus fitting comparison looks, show evidence-backed options and prompt user selection; functional correction per shot remains separate from brand color look. Preserve actual materials/skin/brand colors, input SHA, audio and timing. Use local tools without model requests for repeat adjustments. Respect HDR/HLG/10-bit metadata; no hidden tone mapping, artificial detail or paid service. See [quality runbook](runbooks/footage-quality.md). Later embed this operation in CD09/CD11 UI and local engine with exact preview/final parity.

## 2026-12-30 · D13.8 — one simple creator entry
Owner could not get a single selected video into content production. Keep the existing main Cutora app, not a separate editor. Make the ordinary route library or content desk → one or more videos → editable preview → explicit approve/export. No required sign-in, brand form, project title, Resolve handoff or model request for a local preview. Advanced production planning, multiple narratives, asset catalog, grading and caption/motion controls remain available without blocking the default route. A card-level edit starts only that clip; selection-level edit uses the explicitly selected video set. Show the real selected source(s), preserve the original, explain the current 15-second-per-cut bound, and never describe preview/worker proof as native Windows acceptance.

## 2026-12-30 · Fixed style samples
The creator can browse four bundled silent six-second original illustrative style samples (natural documentary, cinematic, dynamic promo, warm vlog) before choosing a style. Playing a sample and choosing its local preset never requests a model, touches source footage or queues rendering. Previewing the creator's own clip is a separate explicit action. Samples illustrate pacing, fade and grade, not an exact prediction of user footage. Presets update presentation only; existing source ranges, captions, audio and overlays are retained. Color corrections require compatible SDR or explicit confirmation for untagged sources.
