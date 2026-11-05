# Willowmere TypeScript + PixiJS — Checkpoint 11 (2026-11-02)

**Standalone, offline development checkpoint. NOT published to the private ChatGPT Site.**

## Baseline and remote reconciliation

- Started from the latest completed archive found in `/Multiplication Game`: `willowmere-alchemist-light-checkpoint10.zip` (modified 2026-11-02 00:39 UTC). Earlier checkpoint9, fallback update and Build26 migration archives remain intact. No newer completed Astra/Work archive was visible in that Library folder at the start of this run.
- The canonical private Site could not be opened by the available web client (`not accessible`). No Sites/source-repository or publishing actions were exposed in this runtime. Thus the current Site head, any in-progress Work changes and whether an older fallback patch was deployed cannot be independently confirmed. **Do not deploy this archive without comparing against the current Site source and testing real Android WebGL.**

## Concrete improvement: single-pass bridge geometry

- Fixed a physical layering error in `scripts/build-preview-bridge.py`: the bridge-back image formerly contained the **entire bridge**, while the near parapet was painted a second time in bridge-front. This duplicated translucent/antialiased pixels and made occlusion behavior inconsistent when the actor crossed the near wall.
- Split the source bridge image into **complementary alpha masks** before applying the same affine world-space transform. The deck and rear wall are now in the static bridge layer; the front parapet is exclusively in the depth-sorted foreground world-object layer. The bridge still has its original painterly pixel texture and lantern art.
- Rebuilt `public/assets/pixi-bridge/bridge-back.webp` and `bridge-front.webp`, `public/preview/bridge-sprites.json` and `scene-build26.json`, and synchronized the corresponding `dist` assets and scene manifest. New bridge-back bounds: 330×148; front: 244×121. World placement and actor depth relationship are preserved.
- Added an image-level regression test in `tests/scene-assets.py` measuring actual WebP alpha overlap and bridge coverage. It rejects double-painted parapets and lost stonework. This pass measured only 11 pixels with alpha >40 in both layers, versus the previous fully duplicated near wall; combined bridge coverage remains about 26.7k pixels.
- Repaired a stale Canvas browser test assertion that expected six lights despite Checkpoint10 already adding the seventh (alchemist window). Also corrected the same stale assertion in `test_site.py` (whose browser navigation is still blocked).

## Verified in this run

- TypeScript: `tsc -p migration-source/tsconfig.json` **PASS**.
- Migration Node tests: **25/25 PASS**, with temporary `migration-source/dist-cdn -> ../dist` symlink required by the existing CDN test. The symlink is not included in this checkpoint.
- Image/scene regression: **PASS** (100 sprites, 33 unique image files, both bridge layers, 7 local lights, no duplicate parapet).
- Release checks: **18/18 PASS**.
- Real Chromium 393×852 **Canvas2D** asset test: PASS (raster atlas mean pixel difference 0.0).
- Real Chromium 393×852 **Canvas2D** walking-demo test: PASS (100 sprites, 40 decoded images, 7 occluded lights, player movement, bridge screenshot). This is **not a Pixi/WebGL GPU test**.
- Classic RPG at `dist/classic/index.html` remains unchanged; no save-key or gameplay changes.
- Real PixiJS/WebGL2 on Android: **NOT TESTED**. `test_site.py` browser navigation failed with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. CDN and production deployment were not attempted.

## Next safe work

1. Compare this checkpoint with the actual latest Site source and any completed Work deployment. Preserve `/classic/` and `math-quest-willowmere-v3`.
2. Test PixiJS on physical Android at ~393×852, with buildings, trees, actor, both bridge layers and alchemist visible. Confirm the front parapet covers the actor only when behind it.
3. Improve bridge elevation/stream alignment and directional, occluded lighting without introducing large glow halos.
