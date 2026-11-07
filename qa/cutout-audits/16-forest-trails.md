# Cutout audit — Forest trails and hollow

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `village-2d/forest-exploration.js`
  - `assets/forest-battle-clearing-v1.svg`
  - `assets/forest-briar-revenant-v1.svg`
  - `assets/forest-veilmoth-v1.svg`
  - `assets/creature-listener-v1.webp`
  - `assets/creature-shadow-hound-v1.webp`

## Scene/sprite boundary

Forest battle clearing is a full environment illustration. Briar Revenant, Veilmoth, Listener and Shadow Hound are isolated cutout enemies over that scene, without rectangular tree/grass patches. The overworld trees and grass are in the painted master, while the player's forest hiding rule is handled in code.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/forest-exploration.test.mjs tests/forest-and-cottage-integration.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.

