# East Village and the bell below the well

The five locations use fixed paintings. Walls, furniture, water and roofs in those backgrounds define the edges of the walkable paths. Only independent character silhouettes draw over them.

| Scene | Painted boundary or landmark |
| --- | --- |
| `east-village/art/district.svg` | Cobbles lead past the amber bakery window, between the bell shop and Oren’s cottage, to the shut gate. Foreground roofs mark the bottom edge of the lane. |
| `east-village/art/blackwater-row.svg` | Undimmed stream-side night painting under the separately rendered lights. Platforms and rooflines are not foreground pixels. The stone-gate artwork is kept separately for the other town. |
| `east-village/art/bakery.svg` | The rear oven and benches enclose the floured stone floor. The front threshold remains visible. |
| `east-village/art/oren-home.svg` | A timber cottage with a human bed, cooking hearth, supper table, and workroom door. The checks around the open floor follow the bed foot, hearth and table bases. |
| `east-village/art/oren-closeup.svg` | Full dialogue scene with Oren by the hearth; used only inside his modal. No alpha compositing, floor occlusion, or gameplay geometry changes. |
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

## Blackwater Row’s passing Shade (draft)

- `east-village/art/canal-shade.svg` reuses the approved preview alpha without raster changes. The high-contrast checkerboard reveals the clear space between the three tapering cloth strands and the empty margin around the figure. No terrain or cast ground shadow is part of the cutout. The mobile renderer waits for its decoded pixels before starting the harmless light effect.

### Culvert foreground
Original pixels, traced narrowly against the revised unlit art. The glowing surfaces use the same scene light within the cutout, not a light painted over the surroundings. Foot positions and collision remain tied to the road.

- `east-village/art/culvert-rail-west.svg`
- `east-village/art/culvert-rail-center.svg`
- `east-village/art/culvert-rail-bend.svg`
- `east-village/art/culvert-rail-east.svg`
- `east-village/art/culvert-post.svg`

## The girl's trail

These scene illustrations appear when the player inspects a witness's evidence. Each includes its own background inside the dialogue panel.

- `investigation-art/brina.svg` shows the copper fox button from the bakery.
- `investigation-art/oren.svg` shows the two different wrist straps and the claw cuts.
- `investigation-art/edra.svg` shows Edra's lantern on the wet well steps.

## Portrait battle paintings and three separate actors

- `east-village/art/fight-lane.svg`, `east-village/art/fight-bakery.svg`, and `east-village/art/fight-cistern.svg` are fixed backgrounds. Road, flour-dusted floor, and slate platform belong to the background only.
- `east-village/art/fight-oven-briar.svg` is the ember-ribbed low root beast. `east-village/art/fight-wellroot.svg` is the thin wet root stalker. `east-village/art/fight-bellbound.svg` is the broad underground guardian with a bronze bell. Their alpha silhouettes are independently isolated on a checkerboard, with clear air between limbs and detached specks removed. The shadows are separate stage effects; no terrain pixels are baked into the actors.
- The hero uses the existing combat-painted idle, lunge, brace and down frames. Actor positions keep the same floor baseline when the math panel changes.

## House stories

The well house and bakery keep their original floor paintings. Bed and chest bases have their own collision footprints. The moving hero, Pip, and solid props use their feet for depth. Wall fixtures, the floor drain, and the tracks sit below the actors. The well-house door is a fixed fixture beyond the floor boundary.

| World painting | Silhouette and placement |
| --- | --- |
| `east-village/art/house-basket.svg` | Wicker basket, small loaves and faded linen only, with no porch or floor. |
| `east-village/art/house-bed-home.svg` | Curled terrier and teal linen stay inside the wicker edge; no floor or ground shadow. |
| `east-village/art/house-bed.svg` | Blanket and wicker only; the low bed has no floor or ground shadow attached. |
| `east-village/art/house-chest.svg` | The knotted twine, cloth, and wood belong to the chest; its contact shadow is drawn separately. |
| `east-village/art/house-door.svg` | This rectangular timber fixture is mounted beyond the floor boundary, with independent alpha outside its frame and no surrounding wall. |
| `east-village/art/house-drain.svg` | Iron bars and the little rim surround the drain. No cobbles or lane shadows are attached. |
| `east-village/art/house-order.svg` | Paper, dark order board and its pin only; the wall and counter remain in the room painting. |
| `east-village/art/house-pip.svg` | Two isolated terrier poses, transparent air between the legs, no floor or cast shadow. |
| `east-village/art/pip-stick.svg` | The hazel twig and its red yarn move together. Clear space between the yarn ends shows the cottage floor or Pip’s muzzle. The shadow stays on the floor during the throw. |
| `east-village/art/house-prints.svg` | Four separate wet pawprints on clear alpha, without a piece of painted pavement. |
| `east-village/art/house-rope.svg` | The coiled lead and brass snap are separate from the floor. Gaps between coils retain alpha. |
| `east-village/art/house-shutters-open.svg` | Open shutters, sill, and the two neighbors behind it. Facade and paving are transparent. |
| `east-village/art/house-shutters.svg` | Shutters, hinges, frame and sill only; the wall stays in the original street painting. |

The following paintings include their own surroundings inside the thought bubble. Individual scene subjects distinguish the clues, the witnesses’ imagined threats, and the results of a completed favor.

| Story painting | Subject |
| --- | --- |
| `east-village/art/homes/basket-at-shutters.svg` | A full basket lifted up to the partly-open shutter. |
| `east-village/art/homes/bread-neighbors.svg` | A family reaching through the reopened shutter for rolls. |
| `east-village/art/homes/bread-order.svg` | Brina’s flour-dusted order slip, with loaves sketched on it. |
| `east-village/art/homes/bread-packing.svg` | Flour-dusted hands packing rolls in a checked cloth. |
| `east-village/art/homes/bread-siblings.svg` | Two children sharing a roll from the bread basket. |
| `east-village/art/homes/children-at-window.svg` | Hungry children watching the bakery across the lane. |
| `east-village/art/homes/cold-oven.svg` | An empty bread basket by a cold arched oven. |
| `east-village/art/homes/counterweights.svg` | Weights and the pan that lifts the grate in Oren’s house. |
| `east-village/art/homes/dog-bed.svg` | The terrier’s empty wicker basket and crumpled blanket. |
| `east-village/art/homes/dog-drains.svg` | Oren’s wiry russet terrier fleeing toward the drains. |
| `east-village/art/homes/dog-reunion.svg` | The terrier greeting Oren in the well house. |
| `east-village/art/homes/dog-stones.svg` | The wet terrier waiting beyond the raised drain stones. |
| `east-village/art/homes/door-scratches.svg` | Pale claw marks low on Oren’s timber door. |
| `east-village/art/homes/door-unbarred.svg` | A loosened iron bolt and the hearth beyond. |
| `east-village/art/homes/edra-torch.svg` | Edra passing a light to the child at the gate. |
| `east-village/art/homes/empty-bucket.svg` | The empty staved bucket hanging over the well shaft. |
| `east-village/art/homes/empty-lead.svg` | Oren holding up his dog’s empty teal lead. |
| `east-village/art/homes/gate-root.svg` | A lit thorn root slipping under Edra’s shut gate. |
| `east-village/art/homes/gate-window.svg` | Edra sees a cold bakery window with an ember still burning inside. |
| `east-village/art/homes/gold-steps.svg` | Oren shows the gold light on the well steps. |
| `east-village/art/homes/lead-taken.svg` | A child fastening Oren’s lead to Pip’s collar at the drains. |
| `east-village/art/homes/oren-bedtime.svg` | Oren’s wood-frame bed, mended indigo blanket and carefully paired boots. |
| `east-village/art/homes/oren-supper.svg` | Oren’s clay bowl of stew, rough bread and Pip’s little dish. |
| `east-village/art/homes/oven-relit.svg` | Brina’s fired oven throws a shadow across the peel and loaf. |
| `east-village/art/homes/pip-asleep.svg` | Pip asleep in the coat-lined dog basket at home. |
| `east-village/art/homes/pip-follows.svg` | Pip walking on a slack lead toward the well house. |
| `east-village/art/homes/pip-shadow.svg` | Opaque scene: the shadow reaches for Pip’s memory in the lantern-lit culvert. Not a cutout. |
| `east-village/art/homes/pip-found.svg` | A lantern lights Pip’s face behind the wet stones of the drain arch. |
| `east-village/art/homes/rumor-brina.svg` | Brina remembers dark hair reaching across her oven fire as she raises her lantern. |
| `east-village/art/homes/rumor-oren.svg` | Oren remembers black hair beside the well, Pip a few steps away and pawprints on the wet stones. |
| `east-village/art/homes/rumor-sella.svg` | Sella remembers seeing the dark-haired silhouette through her barred workshop door. |
| `east-village/art/homes/sealed-delivery.svg` | A tied and sealed parcel on the bakery counter. |
| `east-village/art/homes/shade-hair.svg` | Nera’s memory of the color draining from a lock of hair. |
| `east-village/art/homes/shutters-barred.svg` | Frightened villagers drawing their shutters. |
| `east-village/art/homes/sounding-plate.svg` | The bronze plate bearing the three tally cuts beneath the well. |
| `east-village/art/homes/still-bells.svg` | Sella’s two hanging workshop bells, with the hammer resting on the bench. |
| `east-village/art/homes/well-shadow.svg` | A child’s lowered torch on an empty village lane. |
| `east-village/art/homes/wet-rope.svg` | Wet pawprints beside the well keeper’s rope. |

## Oren’s Rootwood plans

Three separate painted furniture silhouettes retain clear alpha around the object. The platform sits below Pip’s existing raised wicker bed, using the same tested bed obstruction. The rope rack holds a rope and a bucket, with gaps through the shelves. The chest bench has an iron catch and transparent space around its legs; the front and back edges are drawn at their actual depth. The rack and chest enable narrow collision footprints only when the corresponding plan is completed. No sprite contains the room floor, walls, or cast shadow.

- `east-village/art/oren-platform.svg`: low slats and legs only.
- `east-village/art/oren-shelf.svg`: rope and bucket nested in the pegged shelf.
- `east-village/art/oren-bench.svg`: wood and iron hinges, no ground pixels.

The cottage’s oak front door fits inside the existing stone arch in the street painting. Only the door opening changed. The roof, lighting, lane and thresholds retain their original pixels.

### Compass memory and well payoff
- `shop/compass-girl-memory-v1.svg`: Opaque painted memory, not a foreground asset. Distinct short hair, green cape, compass, fox button; no facial features.
- `east-village/art/homes/well-jugs-empty.svg`: Opaque dialogue scene, not drawn in the world. The neighbors wait at a dry spout.
- `east-village/art/homes/well-jugs-full.svg`: Opaque dialogue scene, not drawn in the world. The same people fill their jugs; only torchlight.

### Blackwater bridge and bakery approach

| File | Isolated paint |
| --- | --- |
| `east-village/art/bridge-front-lantern.svg` | Transparent silhouette of the bridge's foreground lantern and masonry support; no paving or adjacent shrubs. |
| `east-village/art/bakery-lane-chimney.svg` | Transparent masonry chimney on the foreground cottage near Brina, without roof, shadows or smoke. |
| `east-village/art/brina-lane-cottage-roof.svg` | Cottage roof traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-cottage-wall.svg` | Cottage wall traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-bakery-roof.svg` | Bakery roof traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-bakery-wall.svg` | Bakery wall traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-bakery-sign.svg` | Bakery sign traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-bakery-breadboard.svg` | Bakery breadboard traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-cottage-garden-rail.svg` | Cottage garden rail traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-cottage-door-rail.svg` | Cottage door rail traced from the unlit street painting. Transparent beyond the visible object. |
| `east-village/art/brina-lane-bakery-garden-rail.svg` | Bakery garden rail traced from the unlit street painting. Transparent beyond the visible object. |

The playable proof covers Brina’s oven-front bakery and the blue-roof cottage immediately uphill. The waterfront cottage beside the bridge keeps its existing chimney. The new pieces use source-image coordinates on the 1536 × 1024 unlit master. Each contact line describes the ground plane across the width of the structure. The collision polygons trace the wall bases and the breadboard and rails. The two rooflines remain walkable from the rear.

| Remaining group | Next survey |
| --- | --- |
| West bridge cottage and southern waterfront sheds | Continue outward from the existing chimney. Separate eaves, porch, rail runs and jetties. Trace the shoreline and the accessible footpaths. |
| Western shutters, Sella’s lane and upper cottages | Trace each cottage and its garden fence independently. Survey the uphill bends and preserve the shutter and workshop approaches. |
| Public well, watch shelter and garden plots | Separate well canopy, posts, stone rim and fence rails. Keep open space between posts and the steps to Edra. |
| Eastern homes and culvert approach | Work from the existing culvert rail and lamp, preserving their separate foot planes. Keep the paths to Oren, Nera and the Towpath open. |

For each group, inspect the original-colored alpha on a checkerboard, probe the clear gaps and compare opaque pixels to the master. Add source bounds and a left-to-right contact line to `buildingPieces`, then add only demonstrably walkable ground and separate collision bases. Extend the local rendering scope when migrating the public well and culvert. Repeat the same touch walks in both phone sizes, including the real doors and older disposable saves.

### West cottage at the uphill bend

The reported boots stand at approximately (371, 466) on the unlit master. The earlier blue cottage begins at x=473. The western cottage has a separate eastern rake and timber gable. The exposed right wall base overlaps a small corner of the previous walk polygon. A five-point footprint closes that corner. The flowers immediately outside it keep their original walkable ground. Three small, independently sorted sprays retain the spaces between the leaves. Each uses the lower contact of its own stem cluster.

The shared atlas keeps its frame centre on the horizontal axis. In the western street pass, each pose aligns the lowest substantial outsole with the ground. A narrow contact follows each actually planted boot and mirrors with side-facing art.

- `east-village/art/brina-lane-west-rake.svg` — Eastern tile run, ridge cap and fascia.
- `east-village/art/brina-lane-west-gable.svg` — Under-eave timber, gable and corner post.
- `east-village/art/brina-lane-verge-upper.svg` — Separate high flowers and near leaves.
- `east-village/art/brina-lane-verge-middle.svg` — Middle spray and low stalk tips.
- `east-village/art/brina-lane-verge-lower.svg` — Short forward leaves along the outside edge.

- `east-village/art/blackwater-outdoor-pieces-1.svg`, `east-village/art/blackwater-outdoor-pieces-2.svg`, `east-village/art/blackwater-outdoor-pieces-3.svg`, `east-village/art/blackwater-outdoor-pieces-4.svg`, `east-village/art/blackwater-outdoor-pieces-5.svg`, `east-village/art/blackwater-outdoor-pieces-6.svg` · Packed transparent silhouettes from the original bank painting. Each group has individual bounds and ground contact. Rail gaps, open wells and pavilion openings retain alpha.
