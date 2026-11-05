# Willowmere TypeScript + PixiJS — Checkpoint 12 (2026-11-02)

**Offline development checkpoint only. NOT published to the private ChatGPT Site.**

## Baseline / reconciliation

- Started from `/Multiplication Game/willowmere-bridge-parapet-checkpoint11.zip`, the newest completed checkpoint visible in the Library at the beginning of this run (2026-11-02 01:54 UTC). Checkpoint 10 and earlier migration/fallback archives were older.
- Tried to inspect the canonical private Site at `https://math-quest-willowmere-2026.t6589517.chatgpt.site/`; the web client reported that the URL was not accessible. No Sites source-repository or publication tool is exposed in this session. The live Site revision, whether `willowmere-renderer-fallback-update.zip` was deployed, and concurrent Work changes could not be independently confirmed.
- Never touched the suspended GitHub repository. Never changed or published the private Site.

## Implemented: actor-to-ground contact shadow in the Pixi preview

- Added `src/renderer/contact-shadow.ts`, a deterministic **48×20 RGBA** rasterizer with restrained cool-black opacity, elliptical soft penumbra, and transparent boundaries. This is a *local foot shadow*, not a fake full-building halo or world-sized filter.
- `PixiWorldPreview` now creates **one reusable tiny texture** using PixiJS v8's documented `Texture.from(canvas)`, inserts a shadow sprite in the depth-sorted world-object layer, and places it directly beneath the hero's boots. The bridge deck is rendered beneath this layer; the front parapet retains its existing independent depth sorting.
- On every hero movement, the shadow follows the world-space feet, with `zIndex = hero depthY - 0.25`. Mirroring the hero does not move the shadow to the wrong side. The shadow does not change collision, save data, gameplay, or scene sprite counts.
- A headless/no-DOM test harness can still load a scene without a shadow texture; the browser Pixi path creates it normally.
- Added `tests/pixi-contact-shadow.test.mjs`: tests feathered alpha, size bounds, bridge-compatible feet placement, follow-on-move, ordering and no extra scene count. The original Build26 classic RPG and `math-quest-willowmere-v3` save key remain untouched.

## Checks actually performed

- `tsc --noEmit` and `tsc`: **PASS**.
- `npm test`: **27/27 Node migration tests PASS**, image/scene asset QA **PASS** (100 scene sprites, 33 unique images, both bridge layers, seven lights), legacy import verification **PASS**.
- `node tests/check-release.mjs`: **18/18 release checks PASS**.
- `node --test tests/*.test.mjs`: **11/11 bootstrap/cancellation tests PASS**.
- `python tests/canvas-proof-browser.py`: **PASS** in real headless Chromium at **393×852**, verifying 100 objects, 40 decoded images, 7 lights, visible bridge and actor movement. **This is Canvas2D, not Pixi/WebGL.**
- `python tests/visual-assets.py`: **PASS**, no atlas raster regression.
- `python tests/water-visual.py`: **PASS**, eight river frames.
- `python test_site.py`: **BLOCKED** by Chromium `net::ERR_BLOCKED_BY_ADMINISTRATOR` on navigation. Real Android/PixiJS/WebGL test was not possible; npm registry resolution also failed (`EAI_AGAIN`), so the pinned Pixi dependency was not locally downloaded.

## Next

1. Compare this source with the **actual current** Site source and any completed Work deployment before merging. Preserve the `/classic/` RPG and save compatibility.
2. Run a **real WebGL2/PixiJS v8** test at 393×852 on Android. Confirm building/trees/bridge/actor visibility, depth and new foot shadow. Do not confuse Canvas2D proof with GPU QA.
3. Improve bridge parapet occlusion across both banks and tune subtle terrain contact shadows/lighting based on real screenshots. Publish only after reconciliation and passing device QA.
