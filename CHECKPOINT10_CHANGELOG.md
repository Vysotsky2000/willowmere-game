# Willowmere PixiJS migration — Checkpoint 10 (2026-11-02)

**Offline development checkpoint; NOT deployed to the private ChatGPT Site.**

## Reconciliation

The latest accessible Library source was `willowmere-pixi-context-recovery-checkpoint9.zip` (2026-11-01 23:10 UTC). The Library also contains earlier checkpoint8 variants, the renderer fallback update and Build26 source. No newer completed Work/Astra archive was present in `/Multiplication Game` when checked. The private Site URL could not be opened or its source revision read in this runtime, so this package must be compared with the Site remote head before publication. Do not overwrite any intervening Work changes.

## Code improvement

- Added an optional world-space **directional light cone** to the typed `SceneLight` contract, including strict direction/angle validation and cache-fingerprint coverage.
- Applied a feathered angular falloff to source-local light sampling, avoiding a round, building-centered teal halo.
- Exported a **restrained blue-green exterior light from the alchemist's right-hand window**, derived from the building's actual world sprite position, with existing building-footprint occluders. The original painterly alchemist bitmap is unchanged.
- Preserved all six original streetlamp lights; the exported scene now contains seven sources and 100 sprites.
- Added directional lighting and scene-regression tests; updated asset/release assertions to distinguish six lanterns from the additional alchemist window.

## Verified

- TypeScript compile: PASS (`tsc -p migration-source/tsconfig.json`).
- Migration tests: **25/25 PASS** (including a temporary `dist-cdn -> ../dist` fixture link; not shipped).
- Release checks: **18/18 PASS**.
- GPU bootstrap fallback tests: **8/8 PASS**.
- Scene assets: **PASS**, 100 sprites, 33 image files, two bridge layers, seven local lights.
- JavaScript syntax checks: PASS.
- Original classic RPG: unchanged, SHA256 `e95db6a041cf75d9a42e4d721eb2258fd0a8c18ca0e1407d8ffacbe1a3aa31eb`.
- Chromium GPU browser: **NOT TESTED**. A real local server was started but Playwright navigation returned `net::ERR_BLOCKED_BY_ADMINISTRATOR` even to localhost. The GPU preview therefore remains unverified on physical Android.
- Production Site: **NOT UPDATED**.

## Next

Reconcile with the live Site head and test PixiJS WebGL2 at 393×852 on an actual Android device, confirming architecture, trees, bridge, actor and new alchemist light. Next improve bridge deck/near parapet depth transitions and physical foundation shadows. Preserve `/classic/` and save key `math-quest-willowmere-v3` until gameplay parity.
