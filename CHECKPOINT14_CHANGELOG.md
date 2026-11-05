# Willowmere TypeScript/PixiJS — Checkpoint 14 (2026-11-02)

**Offline source checkpoint. NOT deployed to the private Site.**

## Baseline and remote status

- Started with `/Multiplication Game/willowmere-elevation-shadow-checkpoint13.zip`, the newest complete source checkpoint visible in Library. Previous standalone checkpoints and `willowmere-renderer-fallback-update.zip` were inspected for lineage, not blindly reimported.
- The canonical private Site homepage and `/classic/` could not be fetched. No `Sites get_site`, repository checkout or publication action is exposed in this runtime, so the current live version and whether the prepared fallback patch was deployed remain **unverified**. No remote writes or GitHub operations were performed.

## Concrete improvement: smoother collision-safe bridge and village navigation

The PixiJS walking preview previously turned at every quarter-grid A* waypoint, making the hero visibly zigzag at bridge approaches and around building corners.

- Added `canTraverseSegment` to `src/engine/navigation.ts`: samples straight paths every one-eighth of a collision cell, requires walkable cells throughout, and forbids diagonal corner cutting. Optional `stayOnRoad` keeps a segment inside the protected paved-road raster.
- Added `smoothRoute`: greedily collapses short stair-stepped segments (maximum ten quarter cells) while checking continuous physical collision and retaining safe-road runs.
- Updated `src/renderer/pixi-preview.ts` tap-to-walk controller to follow the smoothed route. The underlying Build26 collision grid and the original A* algorithm are unchanged; this is preview-only.
- Added `tests/route-smoothing.test.mjs` with blocked-corner, wall, safe-road and real Build26 bridge/tavern/smith navigation regressions. Four sampled real routes shortened from 27/9/15/26 waypoints to 4/2/3/5 without invalid segment crossings.
- Updated compiled TypeScript outputs in both the migration tree and static `dist/` and `dist-cdn/` preview packages.
- Preserved the classic Build26 RPG, combat, quests, the `math-quest-willowmere-v3` save key, original scene images, bridge sprites and GPU fallback unchanged.

## Verification performed

- `tsc --noEmit` and `tsc`: PASS.
- 31 Node migration tests PASS, executed in batches because the legacy VM-heavy tests are unusually slow here (24 normal + 3 navigation + 2 Build26-world + 2 Pixi-adapter).
- `tests/scene-assets.py`: PASS (100 scene sprites, 33 unique source images, bridge layers, 7 lights).
- `node ../tests/check-release.mjs`: 18/18 PASS.
- `python tests/canvas-proof-browser.py`: PASS, Chromium 393×852, 100 sprites, 40 decoded images, movement, lighting, and bridge composition. **This exercises Canvas2D composition, not PixiJS/WebGL.**
- Attempted local GPU preview using Chromium at 393×852: navigation to `http://127.0.0.1:5181/pixi-preview.html` failed with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No real PixiJS/WebGL or physical Android validation was possible.

## Next steps

1. Obtain current Site version and compare with completed Work changes before any deployment. Keep `/classic/` playable and saves compatible.
2. Test true PixiJS WebGL2 startup, buildings/trees/bridge/hero visibility, actor movement and collision at 393×852 on a real Android device.
3. Improve bridge terrain/elevation integration and contact shadows after inspecting real GPU screenshots.
