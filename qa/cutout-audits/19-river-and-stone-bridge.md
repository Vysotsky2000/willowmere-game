# Cutout audit — River and stone bridge

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `village-2d/willowmere-overworld-lamps-v2.png`
  - `village-2d/river-swim.js`
  - `assets/river-apparition-v1.svg`

## Scene/sprite boundary

River foam, bridge paving, water reflections and riverbanks belong to the master scene. The apparition is a genuinely alpha-separated ghost image. No rectangular crop of water may sit above the walking hero as a foreground cutout.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/river-swim.test.mjs tests/outdoor-boundaries.test.mjs tests/road-follower.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.

### Deep river encounter (WM8)
- `village-2d/river-wraith.svg`: isolated character with translucent fins and rough painted grain. Reviewed at 393 px over checkerboard and blue; no water pixels, floor, background rectangle, or bridge art belongs to the sprite. The encounter's water color is an independent UI layer, not part of the actor asset.

### Bridge parapet depth and footing

- `village-2d/bridge-north-parapet.svg` and `village-2d/bridge-south-parapet.svg` carry the original painted masonry as antialiased raster alpha.
- The north span uses the rear stone edge and the seam on the deck side for collision. The south span follows the deck contact along the stone cap. Local depth follows the curvature of each span.
- The alpha ends at the tower joins and keeps the banks, deck paving, river and ground shadows on the underlying scene.

### Water traversal and entry

- `village-2d/bridge-river-span.svg` contains the painted capstones, deck, lanterns and arch masonry. Its alpha removes only overlapping swimmer and wake pixels until the current carries them in front of the west pier.
- `village-2d/river-entry-poses.svg` contains six transparent poses. The splash highlights leave gaps through which the bank painting shows. The river scene is drawn separately.
