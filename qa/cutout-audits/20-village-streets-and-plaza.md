# Cutout audit — Village streets, square and doors

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `village-2d/willowmere-overworld-lamps-v2.png`
  - `village-2d/village-life.js`
  - `assets/boarded-door-planks-v1.svg`
  - `assets/portrait-alchemist-quest-v1.webp`
  - `assets/portrait-flower-villager-v1.webp`
  - `assets/portrait-gardener-quest-v1.webp`
  - `assets/asset-142e3e8a69ca36dc.webp`
  - `assets/asset-3fc77c54815aa8cb.jpg`
  - `assets/asset-e70b48167016299a.jpg`

## Scene/sprite boundary

The cobblestones, lantern light and gardens are part of the full map. Boarded door planks use isolated true alpha and must align only over the doorway. The three NPC quest pictures and legacy scene illustrations are portraits/backdrops, never a sprite layer.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/boarded-overworld-art.test.mjs tests/village-life-polish.test.mjs tests/road-follower.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.


### West garden fence

- `village-2d/west-garden-fence.svg` preserves the painted rails and posts as an independent cutout. The gaps stay transparent at source and phone scales.
- The exterior post contacts are solid. The south rails continue through the old gap near the front post. Existing saves inside the enclosed plot use the normal nearest-valid-position recovery.

- `village-2d/west-outdoor-pieces-1.svg`, `village-2d/west-outdoor-pieces-2.svg`, `village-2d/west-outdoor-pieces-3.svg`, `village-2d/west-outdoor-pieces-4.svg`, `village-2d/west-outdoor-pieces-5.svg`, `village-2d/west-outdoor-pieces-6.svg` · Packed transparent silhouettes from the original bank painting. Each group has individual bounds and ground contact. Rail gaps, open wells and pavilion openings retain alpha.
