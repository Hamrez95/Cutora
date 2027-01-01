# Resolve aspect support · Linux development evidence

Base: 23eae1c (#104). The existing Electron/React Amber handoff now permits portrait 1080×1920, landscape 1920×1080 and square 1080×1080. The selected aspect flows through the local preview, editable shot dimensions, HTML/alpha artwork, Lua timeline/render settings, cover and output verification. Each variant still requires its own preview and approval; no Resolve automation or publishing is activated.

New packages include `resolve-assets.json`: relative filenames, sizes, SHA-256, frame count and aspect. The batch pins its hash; Cutora checks the inventory and linked files before copying the Resolve command or verifying delivery. Keep the package together when moving a DRP. Older portrait batches without the inventory remain readable.

## PASS
- Linux `npm run typecheck` and 42 focused Vitest cases in resolve-assets, reel-story, reel-factory-history, chatgpt-plan and quick-production-ui (mocked IPC).
- Four Python tests: real FFmpeg synthetic landscape/square preview decoding and frame count, generated Lua and HTML dimensions with mocked artwork and shot renderer, five-source plan and title timing, source hashes and relative inventory. Tampered assets, traversal, duplicates and incorrect aspect rejected in TypeScript tests.
- Worker SHA pin checked by the focused suite. No original media or live account used.

## NOT RUN
Actual Chrome artwork rendering and native Windows Resolve Studio horizontal/square project generation, independent DRP reimport/relink, audio/alpha round-trip, human playback and caption review. Full installer/regression not run. T08 and T07/T08 acceptance remain open.

```powershell
npm.cmd run typecheck
node node_modules/vitest/vitest.mjs run tests/resolve-assets.test.ts tests/reel-story.test.ts tests/reel-factory-history.test.ts tests/chatgpt-plan.test.ts tests/quick-production-ui.test.tsx
# With the provisioned local Reel Factory Python/runtime and FFmpeg:
python -m unittest discover -s scripts/reel-factory -p test_resolve_aspects.py
```
For the remaining Windows gate, use only a new isolated synthetic project with five clips. Generate and explicitly approve each aspect separately. Open the generated Lua in the Resolve console, export the DRP and video, then import the DRP into a separate project and verify relinking from the package, timing, alpha and audio. Do not overwrite any existing Resolve project.
