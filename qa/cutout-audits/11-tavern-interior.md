# Cutout audit — The Lantern Tavern — interior

Review date: 2026-11-07. Images in this location were checked for the correct **scene versus isolated sprite** role, using a checkerboard montage of the existing rasters and the registered SVG cutout reviews.

## Full scenes / portraits — intentional backgrounds

- `tavern/tavern-interior-v1.webp` — full walkable top-down room (scene)
- `tavern/tavern-battle-v1.webp` — complete combat backdrop (scene)
- `tavern/last-candle-scene-v1.svg` — complete opaque story illustration (scene), not a foreground layer; phone portrait modal keeps the 760 × 507 painted frame uncropped and actions below it.
- `tavern/mara-portrait-v1.webp` — portrait with intentional room background (scene)
- `tavern/boarded-tavern-door-v1.svg` — door close-up (scene)
- `concept-art/tavern-basement-v1.png` — complete basement environment concept (scene; never a foreground cutout)
- `concept-art/tavern-second-floor-v1.png` — complete upstairs floor and bedrooms concept (scene; never a foreground cutout)

## Standalone sprites — require transparent alpha

- `tavern/mara-sprite-v1.webp` — standalone Mara; transparent cloak and boots surround the figure
- `tavern/duke-gnaw-v1.webp` — standalone giant rat; paws and tail retained, no cellar floor

## Layer inspection

Inspect top-down tables, counters and stairs as part of the room painting; do not treat them as exported foreground sprites. Standard room collision and mobile visibility tests protect hero interactions.

## Verify

- `node --test tests/tavern-character-saves.test.mjs tests/indoor-mobile-visibility.test.mjs`
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck on Android at 393×852 while walking behind/in front of room furniture and during battles; static alpha alone cannot certify moving depth order.

**Static result:** Existing cutouts have visible transparent surrounds; full room and portrait paintings are correctly classified as scenes. No new playable mechanics.


## Mara’s counter

- `tavern/mara-counter.svg`, `tavern/mara-service.svg`, `tavern/mara-pan.svg` and `tavern/mara-kettle.svg` are close-view paintings with intentional kitchen backgrounds.
- `tavern/mara-menu.svg` contains framed still lifes of nine recipes and three coins.
- `tavern/mara-hand.svg` is a transparent painted hand and cuff. The spaces between the fingers and beyond the wrist show the counter beneath.
- `tavern/mara-preparation.svg` contains six framed kitchen scenes for smoking salmon, clam stew, roasted vegetables, pie, delivery soup and burdock brew.
