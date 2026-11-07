# Cutout audit — Crow nest and campsite

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `assets/creature-dusk-crow-v1.webp`
  - `village-2d/forest-exploration.js`
  - `village-2d/willowmere-overworld-lamps-v2.png`
  - `assets/forest-battle-clearing-v1.svg`

## Scene/sprite boundary

Crow is an isolated transparent black-feather sprite with claws and wings, not a cropped forest rectangle. Forest/campsite scenery is painted in the master or the complete combat backdrop, so terrain must never be included in a crow foreground layer.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/forest-crow-nest.test.mjs tests/outdoor-boundaries.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.

