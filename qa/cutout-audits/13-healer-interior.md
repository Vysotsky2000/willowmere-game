# Cutout audit — The Healer’s Cottage — interior

Review date: 2026-11-07. Images in this location were checked for the correct **scene versus isolated sprite** role, using a checkerboard montage of the existing rasters and the registered SVG cutout reviews.

## Full scenes / portraits — intentional backgrounds

- `healer/healer-house-v1.webp` — full walkable overhead room (scene)
- `healer/healer-battle-room-v1.webp` — complete combat backdrop (scene)
- `healer/healer-wall-boards-v1.webp` — solid wood panel used as a story/door illustration (scene)
- `healer/healer-portrait-v1.webp` — portrait with backdrop (scene)
- `healer/lockpicks-discovery-v1.webp` — tabletop discovery portrait (scene)
- `healer/moth-freed-portrait-v1.webp` — talking-cat portrait (scene)
- `healer/moth-possessed-portrait-v1.webp` — possessed-cat portrait (scene)

## Standalone sprites — require transparent alpha

- `healer/healer-npc-v1.webp` — transparent NPC with boots, cloak and no floor
- `healer/moon-shade-v1.webp` — translucent moon shade with no corridor background
- `healer/moth-freed-sprite-v1.webp` — transparent cat, no floor patch
- `healer/shadecat-v1.webp` — transparent possessed cat, no room patch

## Layer inspection

The entire illustrated room is a background; individual opaque sprites are layered above it. Existing wall/door depth checks must prevent the hero from drawing over furniture or through the barricade.

## Verify

- `node --test tests/healer-wall-occlusion.test.mjs tests/healer-mobile-framing.test.mjs tests/indoor-geometry.test.mjs`
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck on Android at 393×852 while walking behind/in front of room furniture and during battles; static alpha alone cannot certify moving depth order.

**Static result:** Existing cutouts have visible transparent surrounds; full room and portrait paintings are correctly classified as scenes. No new playable mechanics.

