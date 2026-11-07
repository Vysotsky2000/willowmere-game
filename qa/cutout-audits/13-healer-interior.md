# Cutout audit — The Healer’s Cottage — interior

Review date: 2026-11-07. The original paintings are preserved. This audit
also covers the migration of the **playable healer interior** from the shared
clipped-background redraw to actual foreground objects with transparent alpha.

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

## Foreground alpha extraction

`healer/foreground-alpha.js` samples the original `healer-house-v1.webp` once
through individually hand-traced paths into 27 offscreen transparent bitmaps:
the bed, bedside table, shelves (with holes between books and jars), stool legs,
broken chair parts, workbench, mantel, beams, individual hanging herbs, lantern,
barricade, and foreground stonework. Their original color pixels remain intact.

The former *right-side* `stone-alcove-wall-face` polygon is explicitly **not**
a foreground layer: it was a broad rectangle of static wall painted over the
hero at runtime. In contrast, the *left fireplace* has a stone wall with a
visible lower face that must actually hide the hero standing **behind** it.
That left wall and its timber cap were absent from the foreground silhouettes,
so a 2026-11-07 Android screenshot showed the hero's boots floating above the
mantel. Two separately depth-tested true-alpha fragments now reproduce their
actual visible painted outlines. No collision zone was enlarged: players may
still traverse the area, hidden behind the real wall pixels. Boots to the
right/left of the wall's width do not trigger its overlay even if a large
animation frame overlaps horizontally.
No full-map source, clipped rectangle, broad furniture polygon, carpet, or
painted floor patch is redrawn in the foreground pass. The original image stays
as the scene background. Existing geometry solids remain unchanged; the hero's
feet determine whether an extracted object is in front of him.

The existing collision bases were checked against the table, bed, chairs,
hearth, and pillars. A valid position behind the workbench is `(850, 665)`,
a valid position in front is `(850, 745)`, and `(850, 718)` remains blocked.
The mask renderer is tested with a shifted camera translation and three walking
animation frames in each generated proximity sample.

Reviewed checkerboard montage: 27 original-resolution alpha crops, with special
attention to the two broken chairs, workbench gap, medicine shelf, fireplace,
new fireplace stone wall/cap beam, and lower stone wall. Transparent gaps are genuine alpha; sample fully opaque
pixels match the source painting byte-for-byte. Reviewed 393×852 viewport
composites around the hearth, sickbed, workbench and broken chair from four
directions. Some boundary-stress screenshots intentionally place a hero at an
unreachable location to check alpha coverage; those are **not** proof that the
collision rules permit movement there.

## Verify

- `node --test tests/healer-foreground-alpha.test.mjs tests/healer-wall-occlusion.test.mjs tests/healer-mobile-framing.test.mjs tests/indoor-geometry.test.mjs`
- `node qa/healer-alpha-preview.cjs [output-directory]` — regenerate 27
  checkerboards, 324 393×852 object composites and 30 matched before/after
  regression comparisons, including 3 animation frames.
- `npm test` — entire current production test set.
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck in a physical Android browser while walking behind/in front of
  room furniture, particularly on the table/chair edges and during quests.
  Offline raster review does not constitute hands-on interactive Android QA.

**Static result:** 27 individual fully transparent-on-empty masks, with
unmodified source pixels and separate collision bases. No gameplay mechanics,
quests, art, assets, music, saves, or character dimensions were changed.

