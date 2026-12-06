# East Village and the bell below the well

The four locations are fixed paintings. Walls, furniture, water and roofs in those backgrounds define the edges of the walkable paths. Only independent character silhouettes draw over them.

| Scene | Painted boundary or landmark |
| --- | --- |
| `east-village/art/district.svg` | Cobbles lead past the amber bakery window, between the bell shop and well house, to the shut gate. Foreground roofs mark the bottom edge of the lane. |
| `east-village/art/bakery.svg` | The rear oven and benches enclose the floured stone floor. The front threshold remains visible. |
| `east-village/art/well-house.svg` | The well rim and timber posts stand above the open floor. The player approaches the bucket from the front. |
| `east-village/art/underwell.svg` | The ladder, stone causeway and dry landing trace the walkable route between flooded arches. |

## People and guardian

The checkerboard review shows open margins around each figure and transparency between the legs. The engine can place shadows separately on the walking surface.

- `east-village/art/brina-standing.svg` contains Brina and her bread peel. Her shoes and the lower hem have separate edges.
- `east-village/art/oren-standing.svg` contains Oren and his coil of rope. The gaps beside the loose rope reveal the room.
- `east-village/art/bellbound-root.svg` contains a walking mass of roots and its bronze bell. Water and stone remain visible in the gaps around the dangling branches.

## Moving well hardware

- `east-village/art/dry-bucket.svg` preserves the painted oak bucket and two iron lugs. The well-house plate contains the empty shaft behind it, so the rope can draw up a visibly empty pail.
- `east-village/art/well-grate.svg` isolates the hinge, rim and intersecting bars. The gold in the well remains visible between the bars as the counterweights move the grate.

## Dialogue paintings

These square crops come from the original **Willowmere East Village - Four Houses** painting. They retain the surrounding room inside the panel.

- `east-village/art/brina.svg` shows Brina, her oven, and the roots on the flue.
- `east-village/art/oren.svg` shows Oren and the empty bucket above a glint of light.
- `east-village/art/sella.svg` shows the workshop bell above Sella’s bench.
- `east-village/art/edra.svg` shows Edra, her map and the barred view of the East Gate.

## Nera in the lane

- `east-village/art/nera-standing.svg`: Original character-only alpha, inspected on a checkerboard at asset and game sizes. Both boots and clear negative space retained; no cobbles, scenery, or baked shadow. The street draws a small independent contact shadow at her boots and uses foot depth.
- `east-village/art/nera-portrait.svg`: Head and shoulders from the same artwork, with four transparent pixels of added pad. The speech bubble owns the separate backdrop; no street pixels in the portrait.
- On both 393×852 and 320×680, a real street interaction can reach the woman from outside her footprint and read her optional conversation without advancing quests.

## The girl's trail

These scene illustrations appear when the player inspects a witness's evidence. Each includes its own background inside the dialogue panel.

- `investigation-art/brina.svg` shows the copper fox button from the bakery.
- `investigation-art/oren.svg` shows the two different wrist straps and the claw cuts.
- `investigation-art/edra.svg` shows Edra's lantern on the wet well steps.

## Portrait battle paintings and three separate actors

- `east-village/art/fight-lane.svg`, `east-village/art/fight-bakery.svg`, and `east-village/art/fight-cistern.svg` are fixed backgrounds. Road, flour-dusted floor, and slate platform belong to the background only.
- `east-village/art/fight-oven-briar.svg` is the ember-ribbed low root beast. `east-village/art/fight-wellroot.svg` is the thin wet root stalker. `east-village/art/fight-bellbound.svg` is the broad underground guardian with a bronze bell. Their alpha silhouettes are independently isolated on a checkerboard, with clear air between limbs and detached specks removed. The shadows are separate stage effects; no terrain pixels are baked into the actors.
- The hero uses the existing combat-painted idle, lunge, brace and down frames. Actor positions keep the same floor baseline when the math panel changes.
