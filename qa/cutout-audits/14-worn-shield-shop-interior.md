# Cutout audit — The Worn Shield — shop interior

Review date: 2026-11-07. Images in this location were checked for the correct **scene versus isolated sprite** role, using a checkerboard montage of the existing rasters and the registered SVG cutout reviews.

## Full scenes / portraits — intentional backgrounds

- `shop/village-outfitter-v1.webp` — complete furnished room (scene)
- `shop/shop-interior-v1.webp` — alternate painted room and dialogue scene (scene)
- `shop/boarded-outfitter-door-v1.svg` — close-up illustration (scene)
- `shop/torren-blacksmith-v1.webp` — portrait with transparent figure suitable for dialogue, not ground-based gameplay

## Standalone sprites — require transparent alpha

- `shop/torren-world-painterly-v2.webp` — transparent standing blacksmith, no shop floor

## Layer inspection

Do not place the portrait's framing/background in the walking occlusion layer. Interior floor, counter, shelves and walls remain baked into the room scene; verify the standing blacksmith's feet rather than his portrait frame.

## Verify

- `node --test tests/shop-interior.test.mjs tests/indoor-mobile-visibility.test.mjs`
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck on Android at 393×852 while walking behind/in front of room furniture and during battles; static alpha alone cannot certify moving depth order.

**Static result:** Existing cutouts have visible transparent surrounds; full room and portrait paintings are correctly classified as scenes. No new playable mechanics.

