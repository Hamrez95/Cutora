---
name: cutora-free-motion
description: Design locally generated motion titles and editable Fusion graphics for Cutora and DaVinci Resolve using free tools. Use for title treatments, Persian RTL typography, graphic previews and Fusion export QA; this does not establish a live Resolve connection or produce an edited video by itself.
---

# Cutora free motion

Use the approved Cutora style and supplied edit references. Keep private media local and originals read-only. Use native Fusion/Text+ and installed FFmpeg first. No paid APIs, credit-based generation, Pro-only templates, cloud media uploads or telemetry commands are authorized by the free-only request.

Read [local-tools.md](references/local-tools.md) for the app's actual export workflow, analysis evidence and integration limits. When editing a Cutora director job, also apply `$cutora-director` and validate the production ID, revision, current conversation authorization and source hashes. Never resume a paused edit as a side effect of installing or testing a skill.

## Make the motion serve the edit

- Separate speech captions from editorial emphasis titles. Never invent transcript text from silent footage. For ambience-only clips, use factual short titles and retained location sound; choose music only with a known license.
- Use short phrases with one visual focus. For Persian, verify connected letters, RTL, mixed Latin/digits, punctuation and line wrapping in a real rendered frame. A font being installed does not prove correct shaping. Retain the panel's typography when available, and document font substitution.
- Choose placement against the actual frame and each platform's safe areas. Keep faces, tools and important action visible. Design 9:16, 4:5 and 16:9 separately rather than assuming one crop works everywhere.
- Use motivated easing, entrance, hold and exit. Preserve a comfortable reading interval. Prefer authored geometry and adjustable Text+ nodes over flattened title videos. Avoid adding effects that obscure the work being shown.

## Verify the output honestly

The current app exports three authored treatments: calm, lilac emphasis and pop. The standalone HTML is a design preview; it is not a video or proof of native render parity. The `.setting` is an experimental editable Fusion graph, not an installed title preset.

Import into a separate test composition/timeline when Resolve is actually available. Check frame dimensions/rate, transparency, entrance/exit, text fitting and Persian shaping. Render a short pilot, inspect first/hold/last frames and watch with audio before considering it usable. If unavailable, deliver the files as unverified exports and state the missing check. Never silently modify an active project or claim a title has rendered because export succeeded.

## External references

Research links and license distinctions live in the repository's `openspec/evidence/baseline-f7ebf7c/docs/research/CONTENT_AI_TOOL_RADAR_2026-11-13.md`. HyperFrames' local core is an optional future engine, not a dependency installed by this skill. Its upstream style-sampling route includes Pro-only templates and telemetry commands; neither is authorized here. Remotion's conditional engine license requires separate evaluation. Do not copy downloaded skills wholesale or run their commands without inspecting license, network behavior and effect on local files.
