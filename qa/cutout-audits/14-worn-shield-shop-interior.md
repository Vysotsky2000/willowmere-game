# Cutout audit — The Worn Shield — shop interior

Review date: 2026-11-07. Images in this location were checked for the correct **scene versus isolated sprite** role, using a checkerboard montage of the existing rasters and the registered SVG cutout reviews.

## Full scenes / portraits — intentional backgrounds

- `shop/village-outfitter-v1.webp` — complete furnished room (scene)
- `shop/shop-interior-v1.webp` — alternate painted room and dialogue scene (scene)
- `shop/boarded-outfitter-door-v1.svg` — close-up illustration (scene)
- `shop/torren-blacksmith-v1.webp` — portrait with transparent figure suitable for dialogue, not ground-based gameplay

## Standalone sprites — require transparent alpha

- `shop/torren-world-painterly-v2.webp` — transparent standing blacksmith, no shop floor
- `shop/damaged-racks/broken-shelf-wide.svg` and `shop/damaged-racks/broken-shelf-low.svg` — standalone empty raided shelves with actual transparent air between broken boards and no floor pixels. The worn plank color and bolt edges were reviewed on a checkerboard and at 393×852. Both add only grounded shelf contacts to movement; shadows are drawn separately.

## Layer inspection

The room painting remains intact as the background. As of the alpha repair,
`shop/foreground-alpha.js` extracts isolated transparent offscreen layers
**once** from the original painting: counter, sword rack, barrel, shelves and
hanging cloaks. During gameplay, no polygon is allowed to replay the original
room over the hero. Holes between sword blades and the floor under the counter
are transparent. The shelves and the lower hanging cloaks have separate
feet-based depth thresholds.

These are independently inspectable alpha canvases, not newly repainted art.
Do not place the portrait's framing/background in the walking occlusion layer.
Keep collision bases separate and preserve the standing blacksmith's placement.

## Verify

- `node --test tests/shop-interior.test.mjs tests/indoor-mobile-visibility.test.mjs`
- `node --test tests/shop-foreground-alpha.test.mjs` checks actual rendered
  RGBA pixels, transparent gaps, source-pixel preservation and camera offsets.
- `node qa/shop-alpha-preview.cjs` writes checkerboards and 393×852 screenshots
  across 6 positions and 3 animation frames per furniture group. Review the
  images visually; checks alone cannot certify a path.
- `npm run preview:cutouts` and `npm run verify:assets` for the newer isolated art.
- Recheck on Android at 393×852 while walking behind/in front of room furniture and during battles; static alpha alone cannot certify moving depth order.

**Static result:** The room furniture and the two added shelf sprites have verified alpha surroundings. Original room and portrait paintings remain scenes. Other
interiors/overworld still require their separate alpha-migration passes.
No new playable mechanics were added.


## The Missing Buckles repair bench

- `shop/torren-bench.svg` holds the 1080×720 workbench painting behind the buckles. The bench, folded mail, hammer, and work pad belong to this scene.
- `shop/torren-mail-bench.svg` holds a 960×640 close view of the shirt. The existing links frame a tear and show the leather pad through their openings.
- `shop/torren-strap.svg` contains the leather buckle tab and iron tongue. The checkerboard is visible on both sides of the tongue and around the silhouette.
- `shop/torren-ring.svg` and `shop/torren-rivet.svg` are separate 112×112 iron fittings. The ring has a transparent centre. Both pieces have transparent margins and retain their painted metal contours at 18, 24 and 30 pixels.

The close views appear in the repair dialog. The moving hero and room furniture use their original layers.

## Optional paid repairs

- `shop/paid-repairs.svg` holds four overhead workshop scenes. Hands, bench, cloth and metal form each full background. The mail and plate stations overlay the reviewed ring and rivet fittings.
- `shop/paid-orders.svg` shows Torren folding, stacking or packing the finished order. Each painting fills the bench view after payment.

## Torren’s memory of the lane

- `shop/torren-first-night.svg` holds three full-width paintings of the shield sign and lane. The horizon, rooster and approaching creatures belong inside these dialogue illustrations. Each appears in its own thought bubble above Torren’s existing portrait.

## Rescue at the forge

- `shop/forge/battle.svg` is the full portrait battle painting. The walking room retains its original background.
- `shop/forge/bristle.svg` and `shop/forge/hook.svg` contain the two raiders, their clothing and carried tools through to their soles. Ground contact shadows are drawn separately.
- `shop/forge/hearth.svg`, `shop/forge/rack.svg` and `shop/forge/hammer.svg` are separate room props. The raised hearth legs and gaps between blades are transparent.
- `shop/forge/rope.svg` contains the binding and its knot. It moves independently when freed.
- `shop/forge/wheel.svg` and `shop/forge/shield.svg` are the working wheel and hanging shield. Their silhouettes stay separate from the scene as they turn and swing.
- `shop/forge/bench.svg` contains the painted front bench, its tools, legs and shelf. It sits in front of Hook until he jumps out. The floor between the legs stays transparent.

### Broken compass and memory
- `shop/sister-compass-v1.svg` is a full opaque painted closeup, shown only in the compass dialogue.
- `shop/sister-compass-back-v1.svg` is the same prop from the reverse, shown only in the compass dialogue.
- `shop/sister-memory-v1.svg` is a full opaque painted memory, shown only inside the thought bubble.
None of these three scenes is used as a foreground mask, obstacle or map layer.

## Optional forge orders

- Scene: `shop/forge-workbench-art.svg` is an opaque three-panel close-up used
  behind the tool controls. It includes the complete anvil, brick hearth and
  balance workbench; it never enters the room's foreground or collision passes.
  Each panel was rendered and checked as the original portrait-phone UI background.

- Scene: `shop/forge-workbench-finishes.svg` is the concept board prepared as
  three opaque finish backgrounds. The draggable controls are independent
  HTML UI elements. None of the art overlaps the world avatar or adds collision.
