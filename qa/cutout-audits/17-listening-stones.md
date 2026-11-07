# Cutout audit — Listening Stones discovery

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `assets/forest-listening-stones-v1.svg`
  - `assets/forest-battle-clearing-v1.svg`
  - `village-2d/forest-exploration.js`

## Scene/sprite boundary

The circle of stones and ground are intentionally a complete dialogue illustration, not a foreground occluder. The battle clearing likewise contains ground intentionally and stays behind combat actors. No isolated standing stone cutout is required in this version.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/listener-encounter.test.mjs tests/forest-exploration.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.

