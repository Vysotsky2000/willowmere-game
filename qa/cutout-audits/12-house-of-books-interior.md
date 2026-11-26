# Cutout audit — House of Books — interior and Inkbound Librarian

Review date: 2026-11-07. Images in this location were checked for the correct **scene versus isolated sprite** role, using a checkerboard montage of the existing rasters and the registered SVG cutout reviews.

## Full scenes / portraits — intentional backgrounds

- `house-books/library-interior-v1.webp` — complete walkable book-room painting (scene)
- `house-books/inkbound-librarian-v1.webp` — complete *portrait* with intentional library background (scene; retained only in narrative dialogue and reward)

## Standalone sprites — require transparent alpha

- `house-books/inkbound-librarian-cutout-v2.svg` — newly alpha-extracted isolated combat opponent; no shelves, floor, stone backdrop or room candles

## Library Moon Shades

- `house-books/library-battle-hall-v1.svg` is the eye-level floor and shelves behind the two library Moon Shade fights.
- `house-books/shelf-shade-v1.svg` contains the translucent figure alone. In the walkable room the two existing central shelf alpha layers clip the sprite using its feet. In battle the same silhouette keeps its soft edges against the new hall.

## Layer inspection

The pre-existing character drawing with a full library background was incorrectly reused as a combat sprite. The combat-only reference now uses a distinct transparency-preserving alpha WebP wrapped inside an SVG for Bitbucket publication. Original illustration and room geometry remain unchanged.

## Verify

- `node --test tests/inkbound-cutout.test.mjs tests/library-quest.test.mjs && npm run verify:assets`
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck on Android at 393×852 while walking behind/in front of room furniture and during battles; static alpha alone cannot certify moving depth order.

**Static result:** One real background-as-sprite defect found and repaired in this location PR; original portrait deliberately preserved.


## Book close-ups

- `house-books/chronicle-table-v1.svg` is the painted desk and open book behind the torn-page puzzle.
- `house-books/chained-spread-v1.svg` and `house-books/chained-desk-v1.svg` are the open volume and its matching tabletop behind the closing cover.
- `house-books/chained-cover-v1.svg` is a separate beveled leather and iron cover. The corners and margins are transparent on the checkerboard. The light, wood and chains belong to the tabletop layer.
