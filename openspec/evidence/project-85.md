# Project boundary after #84

2026-12-30, Windows NT 10.0.26300, Node 24.22.3, Python 3.12.10, FFmpeg 9.1 / 9.0.2, Electron 45.1.0. [#79](https://github.com/Hamrez95/Cutora/issues/79).

Before this fix knowing another batch UUID allowed inspection of its status, files or preview regardless of the configured CUTORA_PROJECT_ID. Check the existing input manifest before directory, status, history, control, approval or review, exclude foreign batches before history truncation, reject mismatched IDs, missing manifests and multiply linked manifests. Original schema-1 batches without project metadata remain personal only. This is application scoping, not protection against someone who can rewrite local files. Environment-based project selection still needs a native workspace UI.

PASS node node_modules/vitest/vitest.mjs run tests/reel-factory-history.test.ts (10), npm.cmd run typecheck and the 7 story tests per [commands](local-director-84.md). Isolated evidence A:\workspace\story-smoke\batches\39ad2099-8b84-45cb-99cf-f18917d78347 and 4907e0fe-5040-4b0b-b97d-9dd78a7be01d. PASS node node_modules/vite/bin/vite.js build --config vite.production-smoke.config.ts.

FAIL with fresh APPDATA and LOCALAPPDATA under A:\workspace, Start-Process node_modules/electron/dist/electron.exe -ArgumentList '--user-data-dir=A:\workspace\electron85','--enable-logging=stderr','tests/electron-production-smoke.cjs' -RedirectStandardError ../electron85.err -RedirectStandardOutput ../electron85.out -WindowStyle Hidden -PassThru. Exit -2147483645, no stderr. Normal interactive session NOT RUN. Next run the same pinned production smoke in a disposable desktop profile.
