# Cutout audit — Shared combat, hero, inventory and horror art

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `assets/hero-walk-cloth-v2.webp`
  - `assets/hero-walk-leather-v2.webp`
  - `assets/hero-walk-mail-v2.webp`
  - `assets/hero-walk-painterly-v1.webp`
  - `assets/hero-fittings-v1.svg`
  - `assets/field-shortbow-v1.svg` carries a painted WebP cutout of the stave, leather grip and string. Checkerboard review confirmed clear space inside the bow and along its edges. Walking poses and road-rat shots were checked at 320×680 and 393×852.
  - `assets/creature-candlegrin-v1.webp`
  - `assets/night-witness-face-v1.webp`
  - `assets/moon-shade-hollow-choir-v1.webp`
  - `assets/hollow-pilgrim-v1.svg`
  - `assets/asset-7e8e866e56555c1b.webp`
  - `assets/asset-bfaaf01d04c7676e.webp`
  - `assets/asset-d9afb107aefd2322.jpg`
  - `assets/carved-d20-still.webp`
  - `assets/carved-d20-roll.gif`
  - `assets/dice-tray-painted-v1.webp`

## Scene/sprite boundary

All four walking sprite atlases and the equipped-fittings overlay have transparent surroundings; they are not world-ground cutouts. Creature cutouts retain feather/cloth/roots but exclude ground. Dice tray and full-screen math/scene illustrations deliberately include their backgrounds. The pixel alpha gate plus existing appearance/combat tests apply; original music and hero scale remain unchanged.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/hero-appearance.test.mjs tests/horror-stage-one.test.mjs tests/equipment-evasion.test.mjs tests/night-witness.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.


### Hero collection

The framed still lifes in `assets/collection-cabinet-v1.svg`, `assets/collection-gear-v1.svg`, `assets/collection-relics-v1.svg` and `assets/collection-medals-v1.svg` are original raster paintings. The cabinet uses the wood, cloth and object together inside each UI tile. All four are inventory scenes with no world occlusion.
