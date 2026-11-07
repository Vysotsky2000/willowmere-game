# Cutout audit — The Bellkeeper’s Cottage — interior

Review date: 2026-11-07. Images in this location were checked for the correct **scene versus isolated sprite** role, using a checkerboard montage of the existing rasters and the registered SVG cutout reviews.

## Full scenes / portraits — intentional backgrounds

- `forest-cottage/cottage-room-v1.svg` — full painted navigable cottage and furniture (scene)
- `forest-cottage/bellmaker-portrait-v1.svg` — workshop portrait (scene)

## Standalone sprites — require transparent alpha

- `forest-cottage/bellmaker-sprite-v1.svg` — isolated Ilya Thorn character, no room floor
- `forest-cottage/bellwraith-v1.svg` — isolated bell-and-cloth foe without ground

## Layer inspection

Furniture occlusion is computed from tight polygon cutouts in forest-cottage/cottage-geometry.js, not arbitrary rectangular crops of the room. In particular the rocking-chair spindles, bell-table underside and right cabinet must reveal empty floor. PR #33 previously corrected these shapes; this audit protects that result.

## Verify

- `node --test tests/cottage-occlusion-precision.test.mjs tests/forest-cottage-quest.test.mjs`
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck on Android at 393×852 while walking behind/in front of room furniture and during battles; static alpha alone cannot certify moving depth order.

**Static result:** Existing cutouts have visible transparent surrounds; full room and portrait paintings are correctly classified as scenes. No new playable mechanics.

