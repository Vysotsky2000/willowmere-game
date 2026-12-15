# West Stable and the western forest

The lane sign opens a separate stable yard. The western gate opens the forest. Each scene uses the hero’s feet for both movement and depth.

| Asset | Layer and inspection |
|---|---|
| `west-forest/forest-art/scene-raster.json` | Fixed scene. The split oak, hut, glade and slate pool use the reviewed forest painting. |
| `west-forest/stable-art/scene-raster.json` | Fixed scene. Three stalls face the open yard. |
| `west-forest/bridle-sign.svg` | Raised cutout. Only the plank, horseshoe, post and lamp are visible. The village blocks the post’s foot. |
| `west-forest/stable-boy.svg` | Painterly Rowan actor with separate contact shadow and light. Clear space surrounds the tines, lantern handle and boots; no ground. The stable draws him at his feet only after a successful Search. |
| `west-forest/rowan-moves-v1.svg` | Twelve full-body transparent poses, registered at Rowan’s boots. Check alternating hands against the rungs, the gap between the running legs and the release in front of his sleeve. The contact shadow follows him separately. |
| `west-forest/rowan-timber-v1.svg` | Five isolated props on the aisle side of the east stall. Air shows between ladder rungs, under both braces, through the hanging loop and between loose straw tips. The sheaf and dry clump travel separately from their floor shadow. No floor, wall, glow or scenery in the alpha. |
| `west-forest/pony.svg` | Actor cutout. Air shows through the legs and around the mane and tail. Physical contact uses a shallow ellipse at the hooves. |
| `west-forest/west-rail.svg` | Raised cutout from the west paddock rail. The two boards and four posts retain the paint from the yard. The space below and between the boards is transparent. |
| `west-forest/east-rail.svg` | Raised cutout from the east paddock rail. Its foot line follows the rise towards the eastern post. |
| `west-forest/lower-west-rail.svg`, `west-forest/lower-east-rail.svg` | Original timber from the two rails south of the road, with transparent space between and below the boards. Contact follows the post feet. |
| `west-forest/bale-art/bound.svg` | The living bale carries its rough straw fringe and both ties. It sorts at its feet in the aisle. The shadow is drawn separately. |
| `west-forest/bale-art/fallen.svg` | Loose shafts and curled twine have a transparent contour down to the straw tips. The floor shows around the heap. |
| `west-forest/interior-art/scene-raster.json` | Original 1536 × 1024 room painting at the same scale as the yard. |
| `west-forest/inner-left-door.svg`, `west-forest/inner-right-door.svg` | The painted open leaves at the threshold. Their lower edges define angled contact lines. |
| `west-forest/inner-west-stall.svg`, `west-forest/inner-middle-stall.svg`, `west-forest/inner-east-stall.svg` | Rear stall boards and posts cover the bodies of horses standing inside the stalls. The aisle is always behind the player. |
| `west-forest/fork-pines.svg` | Raised needle pixels at the fork into the fern glade. Transparent gaps expose the underlying scene and any actor behind the branches. |
| `west-forest/moonlit-art/scene-raster.json` | Optional lighting for the same forest map. |
| `west-forest/fork-pines-moonlit.svg` | The existing pine alpha with needle colors sampled from the moonlit map at (438, 444). |

The ground, hoofprints, and baked shadows are drawn before the actors. Only the transparent object images are eligible for a later pass.

## Woodland understory

Both 1536 × 1024 paintings share world coordinates. The renderer draws each actor onto a small transparent canvas at the current camera transform. It uses the plant alpha to erase only the actor pixels behind that plant’s foot line. This exposes the original, already-lit painting through the silhouette, including overlapping branches and the gaps between them. The rider, horse, and painted torch share one pass. The same alpha serves daylight, torchlight, and moonlight.

| Part of the forest | Independently registered raised subjects |
|---|---|
| Hut yard | `west-forest/woodland/hut-stump.svg`, `west-forest/woodland/hut-spruce.svg`, `west-forest/woodland/glade-spruce.svg` |
| Fern glade | `west-forest/woodland/glade-blossom.svg`, `west-forest/woodland/west-blossom.svg`, `west-forest/woodland/glade-alder.svg`, `west-forest/woodland/fork-brush.svg`, `west-forest/woodland/fork-fern.svg` |
| Oak and eastern lane | `west-forest/woodland/split-oak.svg`, `west-forest/woodland/lane-maple.svg`, `west-forest/woodland/lane-hazel.svg`, `west-forest/woodland/lane-fern.svg`, `west-forest/woodland/east-sapling.svg` |
| Split oak fork and roots | `west-forest/woodland/oak-west-limb.svg`, `west-forest/woodland/oak-east-roots.svg`, `west-forest/woodland/split-oak.svg`. The western trunk, elevated eastern root, and nearest trunk use separate feet planes at world y 425, 431, and 463. Bark and overhead leaf clusters are registered to their original pixels in either light. |
| Hut birches | `west-forest/woodland/hut-birch-west.svg`, `west-forest/woodland/hut-birch-east.svg`. Both white-barked forked trees retain narrow branches and breaks in the leaf cover; their feet planes are at world y 171 and 186. |
| Slate pool and shelf | `west-forest/woodland/slate-spruce.svg`, `west-forest/woodland/slate-fern.svg`, `west-forest/woodland/bank-bracken.svg`, `west-forest/woodland/bank-fern.svg`, `west-forest/woodland/shelf-pine.svg`, `west-forest/woodland/shelf-juniper.svg`, `west-forest/woodland/shelf-juniper-east.svg`, `west-forest/woodland/shelf-log.svg` |

The white images expose the alpha for direct inspection. The paired painted checkerboards show the isolated original colors in both modes. Check the gaps between the blossom clusters, fern leaflets and split oak limbs at native size. Grass, fallen leaves, small ground flowers and shadows belong to the base scene. The contact map in `woodland-ground.mjs` describes the open understory, tree feet, roots, boulders and deep water independently.

The focused tests in `tests/west-forest-woodland.test.mjs` check route connectivity, four-sided trunk contacts, registration of every alpha pixel in both paints, ground beside the sprite, fractional camera compositing and recovery of an old position at the hut sill.

[Portrait playtest frames from the fern glade](west-forest-walk-review.svg)

The dark violet limb at (844,310), (852,319), and (855,327) had been cleared by the previous matte. Both enclosing limbs and the hanging leaves at (855,269) and (862,282) now sample opaque or mostly opaque pixels in both paintings. The sunlit grass at (845,295), (852,301), (856,312), and (859,320) remains fully transparent. The oak alpha planes are disjoint; stationary plants use the painting's native RGB and cover only occupied sprite alpha. White-birch stems by the hut retain their two independent foot planes and transparent windows at (542,112) and (571,145).

The Split Oak windfall in `west-forest/woodland/hawthorn.svg` contains painted hawthorn stems, thorns, leaves and haws. The spaces between stems and the outer margin have transparent alpha. The encounter close-up uses the same prop against the same patch of forest.

## The farrier under the west eave

The original forester’s peg and the feed drop remain at (418,239). The empty western bay has a separate approach at (345,269), just below its worn step at (326,248). Its closed plank door sits in front of the woodpile, below the roof, behind every moving actor. The existing woodland masks, collision contours, road and other doors are unchanged.

| Image | Purpose and depth |
| --- | --- |
| `west-forest/farrier-hearth-v1.svg` | Empty rear plate. It includes the flagged floor, straw, blanket, fire, wall tools and view through the open back door. The rear opening is the sight line to the tracks. The game never redraws any of this plate as foreground. |
| `west-forest/farrier-company-v1.svg` | Clear alpha around each of the three silver mare poses and each of the three farrier poses. Check the foreleg lift, four separate hooves, apron, brass bow and pointing finger. Floor contact is separate. |
| `west-forest/farrier-kit-v1.svg` | Nine separate alpha pieces including the workshop door, shoes, hoof, gauge bar, sliding jaw, work board and worn anvil on its stump. The anvil’s narrow collision base is independent of the horn. Shoe imprints are behind the hero. |

In the room, the stump touches the west wall. Test the north, east and south edges around it. Test all four sides of both actors. Watch the equipped hero move behind, beside and in front of the anvil without erasing the stone between the horn and the base. The measured tool and the actual fitted shoe travel above the work board. Check the lowered head and pointing hand after the fit, both forest lighting modes and the unchanged front step.
