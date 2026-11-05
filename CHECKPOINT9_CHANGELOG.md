# Willowmere PixiJS Migration — Checkpoint 9 (2026-11-02)

**Status: offline development checkpoint only. NOT deployed to the private Site.**

## Baseline and source reconciliation

Built from the latest accessible Library archive `willowmere-pixi-startup-checkpoint8.zip` (modified 2026-11-01 22:29 UTC). The separate `willowmere-renderer-watchdog-checkpoint8.zip` (22:25 UTC) was inspected; it uses a 20-second scene timeout and lacks the later source's detailed progress reporting and 30-second startup budget. Checkpoint 9 preserves the later 30-second implementation. `willowmere-renderer-fallback-update.zip` is older. Current remote Site source/version and Work in-progress state cannot be queried with the tools available in this session; this package must be reconciled with the Site before any deployment.

## Concrete improvements

1. **WebGL context-loss fallback on Android.** A real Pixi canvas can lose its GPU context after the village has already loaded (tab suspension, GPU memory pressure). The GPU bootstrap now captures `webglcontextlost` at the stage, calls `preventDefault`, aborts outstanding startup, and redirects to the same-origin Canvas2D walking preview. A one-shot guard prevents duplicate navigation if context loss races a startup timeout.
2. **Late-import safety.** If the GPU context is lost while the Pixi CDN module is still downloading, its eventual completion cannot start a stale renderer.
3. **Visible-stage verification.** A successful `start()` must have actually appended a canvas to the stage; otherwise the GPU path falls back rather than reporting a blank screen as successful.
4. **Scene completeness gate.** Before allocating Pixi textures, the preview checks for the hero, both bridge layers, tavern, blacksmith, alchemist and stable, and at least 50 scenery sprites. This guards against an incomplete Build25-style export, although it does not prove actual GPU visibility.
5. **Regression tests.** Added tests for context loss after success, context loss during CDN download, missing GPU canvas, one-shot fallback, and critical scenery presence.

## QA performed

- TypeScript `tsc -p migration-source/tsconfig.json`: PASS.
- JavaScript syntax checks for bootstrap and compiled Pixi entry: PASS.
- `node tests/check-release.mjs`: **17/17 PASS**.
- `node --test tests/gpu-bootstrap-runtime.test.mjs`: **8/8 PASS**.
- `node --test --test-concurrency=1 migration-source/tests/*.test.mjs`: **24/24 PASS**, with a temporary `dist-cdn -> ../dist` fixture symlink for a test; not included in package.
- `python migration-source/tests/scene-assets.py`: PASS; 100 sprites, 33 unique image files, 2 bridge layers, 6 lamps.
- Actual Chromium Canvas2D composition at **393×852**: PASS, 40 decoded image sources, 100 sprites, 6 lights, hero moved on a valid route; screenshots refreshed under `migration-source/tests/`.
- Classic RPG HTML unchanged: SHA-256 `e95db6a041cf75d9a42e4d721eb2258fd0a8c18ca0e1407d8ffacbe1a3aa31eb`.
- Real PixiJS/WebGL, physical Android performance and Site deployment: **NOT TESTED**. This environment cannot reach the private Site and browser navigation is blocked by `net::ERR_BLOCKED_BY_ADMINISTRATOR`. A Canvas2D screenshot is not GPU proof.

## Next

Reconcile with the latest Site source, test GPU rendering on a real Android 393px portrait browser, verify actual trees/buildings/bridge/hero visibility and movement, then deploy only if the Site's classic game and newer Work changes remain intact. Gameplay parity remains incomplete: the new renderer is still a walking preview; `/classic/` contains the full RPG and owns saves (`math-quest-willowmere-v3`).
