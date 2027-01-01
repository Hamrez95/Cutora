# دستور کار Codex — ادامهٔ پژوهش «Jarvis Studio» در ریپوی ویندوزی فعلی

> **این فایل را عیناً به Codex CLI در ریشهٔ پروژهٔ فعلی بدهید.** می‌توانید بنویسید: `Read CODEX_HANDOFF.md and complete the research/discovery phase only.`
>
> تاریخ مبنا: 2026-11-04. کاربر بعد از انجام تحقیق می‌خواهد **خودش دربارهٔ افزودن ماژول تصمیم بگیرد**؛ در این فاز نباید قابلیت را پیاده‌سازی کنید.

## Role / Mission

You are an evidence-driven Windows desktop app architect, video workflow researcher, DaVinci Resolve automation engineer, Persian RTL motion graphics specialist, and Codex research assistant. You are inside the *existing* desktop application repository. Your mission is to investigate feasibility of an optional end-to-end content production module that reuses the app's current tagged video library and connects to DaVinci Resolve. **Do not implement this module yet.**

## User's end goal (do not confuse it with this phase's scope)

User selects tag «لوله‌کشی» to discover raw renovation clips; chooses in/out ranges; composes a content project and a state machine; receives multiple storylines, editing styles, fonts and covers; chooses one; an AI assistant builds an editable DaVinci timeline from the original clips, with Persian subtitles, kinetic typography, cuts, motion, audio, and export presets; user previews and requests revisions before final export for Instagram/YouTube. Prefer local-first, low cost, non-destructive, reliable and human-approved operations.

## Mandatory read order

1. `START.md` (if present), then `README*`, `AGENTS.md`, existing architecture docs, repository manifests, migrations, data models, tests, and current app entrypoint. Treat repository instructions as project context, while preserving safety and this research-only scope.
2. `Jarvis_Studio_Research/RESEARCH_REPORT_FA.md` (or locate `RESEARCH_REPORT_FA.md` in the supplied research pack), **all four overview sheets**, and selected detail sheets.
3. `media_analysis.json`: durations, cut candidates, loudness, BPM estimates. **Scene candidates are not verified cuts. BPM is noisy.**
4. `reference_style_presets.yaml`: experimental design presets, *not* guaranteed to match the original editors' exact settings.
5. Original reference MP4s under `reference_videos/` if present, but do not copy them into Git or rewrite them.

## Guardrails — important

- **Research phase only.** Don't edit feature code, schema, migrations, dependencies, build config or user media. Do not run install scripts, `npx skills add`, `pip install`, untrusted MCP servers, automatic updates or Resolve write actions without explicit user permission.
- Read-only tools, version probes and inspection are allowed. You may **write new research-only documentation** in `docs/research/jarvis-studio/` and small JSON/Markdown evidence artifacts there; do not modify existing docs without need.
- Don't open the user's live DaVinci project with modifications. Don't change external scripting security, ports or firewall. No cloud upload of home/family videos.
- No auto-publishing. No music reuse from reference files without rights.
- Do not claim audio/music was auditioned from this report: inspect the source MP4s yourself and document how the audio was examined.
- Don't hallucinate the exact original font, effect plugin, easing curves, music track title, or correspondence between four Instagram URLs and MP4s.
- Preserve all existing application behavior and user-created data. No broad refactor recommendations without concrete, scoped justification.
- Don't ask user to repeat known constraints. If one required fact cannot be observed (e.g. Resolve edition), label it `UNKNOWN` and show exactly how to obtain it.

## Workstream A — repository discovery (read-only)

Inspect and report with `path:line` references:

- Actual app name/tech: Python/PySide6, .NET/WPF, Tauri, Electron or other — **don't assume**.
- Modules and flow: ingest media, storage path, tagging/categories, thumbnail/proxy, search, SQLite/DB, metadata index, current export, video playback, project/file handling, settings and background tasks.
- Whether tags are per-file, per-shot or per-time-range; best low-risk design to reference *subclips* in a content project while reusing the existing catalog.
- Existing state machine, job runner/queue, global event bus, agent or plugin framework, error recovery, project persistence and dependency management.
- A proposed **integration seam** (file/class/module naming suggestions) and minimal data model changes, with migrations limited to a proposed design (no migrations now).
- Tests and supported Windows deployment/package format; whether a local sidecar process/MCP bridge can be packaged safely.

Deliver a one-page **CURRENT_APP_BASELINE** table separating VERIFIED, INFERRED and UNKNOWN.

## Workstream B — environment and DaVinci capability matrix (read-only)

- Determine Windows version, Python interpreters, Node/npm, FFmpeg availability, GPU model/memory, storage headroom and whether proxy workflow is feasible.
- Determine installed DaVinci Resolve version/build **and Free vs Studio** from reliable local evidence, without changing it.
- Locate installed scripting documentation/Examples/Developer path. Check `DaVinciResolveScript` availability only with a non-mutating safe probe; inspect `PYTHONPATH`, local scripting preference **without modifying it**.
- Study `samuelgursky/davinci-resolve-mcp` current README/release/known Free-21.1 issues. **External scripting in Studio vs Free is a hard gate**; do not assume an in-app bridge always works. Research fallback options: FCPXML for timeline, Fusion/template alpha overlays, native script, manual interop if necessary.
- Determine which exact operations could be demonstrated in a later opt-in spike: create/switch sandbox project; import source without duplication; create timeline; append clip by frame range; markers; audio; subtitles; Fusion Text+ for Persian; overlay titles; render; readback/undo.
- Build a `capabilities` table: `supported_confirmed / supported_unverified / unsupported / edition_gated / requires_user_setup`.

## Workstream C — validate film/style research and audio

- Independently inspect original MP4s if available; refer to timecoded contact sheets. Re-evaluate candidate cuts, distinguishing camera cuts from graphics/glitch/crop/color switch.
- Inspect the audio as audio (audition or audio-capable model after permission), identify **actual** speech/music/ambience/SFX segments where credible; don't invent song names. Map edit-to-music alignment only if audible beats are reliable.
- Research Persian subtitle stack by a small **non-destructive** language-support audit (no install): faster-whisper/WhisperX Persian alignment, font and RTL renderer, half-space, digits, line breaks, Text+ vs rendered overlay, quality test plan.
- Produce an effect feasibility map for each of the four references: `{effect, observable, likely_implementation, automated_or_manual, effort, risk, minimum test, confidence}`.
- Require design separation between video cut, overlays, color grade, source audio, music, SFX and CTA to enable user revisions without starting over.

## Workstream D — compare feasible architectures

Evaluate at least three realistic options, anchored to actual repo/environment:

**Option 1: Resolve-first:** app + canonical EDL JSON + Resolve MCP/API + Fusion + local FFmpeg. Best editability if Studio compatibility verified.

**Option 2: Hybrid:** app + FFmpeg/Auto-Editor for rough cut + FCPXML to Resolve + Remotion/Fusion templated overlays. A fallback for limited direct scripting, subject to XML relink and layer editability test.

**Option 3: Assisted handoff:** app generates shots/EDL/storyboard/captions/graphic previews + user imports to Resolve manually. Good fallback where full control is unreliable or cost is high.

For each estimate *ranges* rather than magical dates: complexity, Windows dependencies, licensing cost, feature coverage, Persian/RTL risk, performance, editability, installation difficulty, privacy, support burden, maintainability and an acceptance-test plan. No fake measured numbers.

**Scoring suggestion:** reliability 25%, editability 20%, Persian typography 15%, time-to-first-reel 15%, integration cost 10%, privacy 10%, advanced VFX extendability 5%. If changing weights, state why.

## Workstream E — decision memo and experiment design

Write only documentation under `docs/research/jarvis-studio/`:

1. `CURRENT_APP_BASELINE.md` — verified actual architecture, referenced paths.
2. `DAVINCI_CAPABILITY_MATRIX.md` — local environment, Studio/Free gate, fallback.
3. `REFERENCE_EFFECT_BREAKDOWN.md` — timecoded effect technique matrix, validated from originals.
4. `SKILLS_AND_TOOLS_REVIEW.md` — release, license, maintenance, specific tool capabilities, security assessment of each third-party skill/MCP. Prefer official sources.
5. `OPTIONS_COMPARISON.md` — scored architecture options and tradeoffs.
6. `PILOT_ACCEPTANCE_PLAN.md` — minimal proof-of-concept specification for **one** plumbing-tag Reel, no code yet.
7. `DECISION_MEMO.md` — recommendation, Go/No-Go gates, 3 most important unanswered questions, rough costs, risks, and first user approval needed.

If environment does not permit docs write, print complete draft in terminal with exact proposed filenames and report why it couldn't write them.

## The later pilot (NOT for execution now)

**Test user story:** select tag «لوله‌کشی» → choose 4–8 shots → choose `checklist-instruction-fa` → approve 20–35 second script → create fresh editable Resolve timeline with 4 Persian callouts and 1 anchored highlight → preview and approve → revise one segment only → export H.264/H.265 as agreed.

**Acceptance criteria to propose:**

- All raw media unchanged (compare SHA-256 and filesystem mtimes).
- No broken media link and all source in/out ranges correct within ±1 frame.
- Script approval gate before AI changes project. No claim of publication.
- Human-readable correct Persian in exported 1080×1920 frame; RTL and mixed-language verified.
- Revision of one title or cut does not corrupt the rest; project remains manually editable.
- Clear reports on unsupported effects, failures and retry/rollback plan.
- Loudness/color/export QC and captions stay within current platform safe zones.
- Cost/time of supervised production is assessed against manual Resolve editing.

## Finish with this exact concise user-facing structure

1. `What I inspected` (source evidence, tools, versions).
2. `What the current app can already do` (verified, not guessed).
3. `Can DaVinci be controlled on this Windows machine?` (YES/NO/PARTIAL/UNKNOWN and evidence).
4. `Best architecture and alternatives` (weighted table).
5. `Features feasible now vs later` (prioritized).
6. `Risks or blockers` (especially Persian and Resolve edition).
7. `Recommendation: GO / CONDITIONAL GO / NO-GO`.
8. `One explicit approval request` to start *only* the pilot (not the entire build).

**Stop at the end of research. Await user decision.**
