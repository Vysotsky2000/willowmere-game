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

## Alden’s bedside memories

The dialogue shows each of these painted scenes in a small oval beside Alden.

- `healer/alden-memory-bed.svg` shows the quilt and pillow in the candlelit cottage.
- `healer/alden-memory-bell.svg` shows the bronze bell against the village at dusk.
- `healer/alden-memory-seal.svg` shows the closed eye pressed into black wax on the wooden door.
- `healer/alden-memory-stranger.svg` shows the cloaked visitor holding a page on the library steps.

## Standalone sprites — require transparent alpha

- `healer/healer-npc-v1.webp` — transparent NPC with boots, cloak and no floor
- `healer/moon-shade-v1.webp` — translucent moon shade with no corridor background
- `healer/moth-freed-sprite-v1.webp` — transparent cat, no floor patch
- `healer/shadecat-v1.webp` — transparent possessed cat, no room patch

## Foreground alpha extraction

`healer/foreground-alpha.js` samples the original `healer-house-v1.webp` once
through individually hand-traced paths into 28 offscreen transparent bitmaps:
the bed, bedside table, shelves (with holes between books and jars), stool legs,
broken chair parts, workbench, mantel, beams, individual hanging herbs, lantern,
barricade, and foreground stonework. Their original color pixels remain intact.

The *right-side* `stone-alcove-wall-face` is a solid stone wall and now has
its own physically bounded alpha silhouette, rather than the old rectangular
background redraw or the subsequent accidental exclusion of all stone pixels.
It conceals heroes behind the wall but never replays the wooden floor below
the facade. A foot-span constraint prevents it from clipping a hero standing
beside the wall. The *left fireplace* also has a stone wall with a visible
lower face that must hide the hero standing **behind** it.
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

## Native-pixel occlusion editor

`/qa/occlusion-editor/` is a separate touch-first inspection page for the
unchanged 1122 × 1402 painting. It displays the current alpha layers over the
painting in hot pink or on a checkerboard; allows pan, pinch and fine zoom;
places the animated hero on either side of a silhouette; previews original
versus edited masks; and allows additive/erasing brush edits at actual source
pixels, undo/redo, and feet-depth adjustments. No game saves or painting
bytes are modified by this page. Browser edits are **not** published until
reviewed; Export produces a text JavaScript replacement for
`healer/foreground-mask-edits.js`, in alpha run-length form. The gameplay
alpha renderer can decode that file synchronously, use the original room
painting for RGB, and preserve unrelated masks already approved. The checked-in
default edit file is empty to leave current masks intact.

The independent mask editor is an authoring tool, not a claim of perfect
automated segmentation. Review checkerboard edges at 100% or higher, the
moving hero in both depth orders, and the 393×852 composites before accepting
any generated edit file.

### Phone-first smart masking and floor safety

The editor now proposes control-point outlines from the original reviewed
paths, with small paint-edge snapping. Users can move or insert a boundary
point using a floating offset 10× magnifier, or adjust it in exact one-pixel
steps without finger-tracing an outline. No suggestion replaces the mask until
the user explicitly presses **Apply outline**. Existing lantern and herb holes
are cut back out of the east stone wall, so the proposal cannot duplicate
those fixtures as masonry.

The editor's `smart-mask.js` records conservatively confirmed floor regions
in this painting (including wooden planks and floor rugs). Each of the 28
current alpha silhouettes has **zero** opaque pixels inside these protected
regions. All newly brushed or outlined alpha is stripped against the guard
before preview and export. If the user taps additional flooring, a bounded
same-tone region is presented in cyan as a suggestion and must be confirmed;
uncertain pixels are **not** automatically treated as floor or foreground.
Additional user-confirmed floor protection is preserved in exported JS as
`protectedFloorRuns`, without modifying game assets or saves. A generated
outline and newly confirmed floors still require visual QA and a reviewed PR.

The existing collision bases were checked against the table, bed, chairs,
hearth, and pillars. A valid position behind the workbench is `(850, 665)`,
a valid position in front is `(850, 745)`, and `(850, 718)` remains blocked.
The mask renderer is tested with a shifted camera translation and three walking
animation frames in each generated proximity sample.

Reviewed checkerboard montage: 28 original-resolution alpha crops, with special
attention to the two broken chairs, workbench gap, medicine shelf, fireplace,
new fireplace stone wall/cap beam, and lower stone wall. Transparent gaps are genuine alpha; sample fully opaque
pixels match the source painting byte-for-byte. Reviewed 393×852 viewport
composites around the hearth, sickbed, workbench and broken chair from four
directions. Some boundary-stress screenshots intentionally place a hero at an
unreachable location to check alpha coverage; those are **not** proof that the
collision rules permit movement there.

## Verify

- `node --test tests/healer-foreground-alpha.test.mjs tests/healer-wall-occlusion.test.mjs tests/healer-mobile-framing.test.mjs tests/indoor-geometry.test.mjs`
- `node qa/healer-alpha-preview.cjs [output-directory]` — regenerate 28
  checkerboards, 336 393×852 object composites and 30 matched before/after
  regression comparisons, including 3 animation frames.
- `npm test` — entire current production test set.
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck in a physical Android browser while walking behind/in front of
  room furniture, particularly on the table/chair edges and during quests.
  Offline raster review does not constitute hands-on interactive Android QA.

**Static result:** 28 individual fully transparent-on-empty masks, with
unmodified source pixels and separate collision bases. No gameplay mechanics,
quests, art, assets, music, saves, or character dimensions were changed.


### Wandering cottage creature art
- `healer/floorboard-wisp-painterly-v2.svg` — independent painted smoke and gauze silhouette; translucent tips, no terrain or framing.
- `healer/cursed-hairball-painterly-v2.svg` — independent textured fur and lint, no floor shadow or backdrop. The image envelope preserves real alpha around fine strands.

## Moth by the hearth

- `healer/moth-hearth.svg` contains the full painted rug, stool, baskets and fireplace.
- `healer/moth-poses.svg` contains nine isolated painted cat poses. Each pose retains its own alpha around the fur, paws, ears and tail.
- `healer/moth-gifts.svg` holds the three small objects that appear on the rug.
- `healer/moth-bell.svg`, `healer/moth-button.svg` and `healer/moth-drawing.svg` are framed still lifes for the Pack.
- `healer/moth-wool.svg` isolates the wound ball and its loose fibers. The three answer balls share this cutout. Their contact shadows and numbers are separate from the wool.
