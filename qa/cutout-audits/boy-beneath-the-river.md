# The Boy Beneath the River

The new paintings are WebP rasters wrapped in SVG. Each room draws one opaque scene at the back. The walking mask, actor footprints, lights and soft contact shadows are independent of the art. Nothing samples a patch of scenery to cover the walker.

## Willow Bank and the swim

- `village-2d/under-river/art/toma.svg` includes Toma's clothes and coil of rope. His feet sort against the village walker beside the garden. The existing road and shore stay open.
- `village-2d/under-river/art/float.svg` includes the cork and its tied rope. The moving ring belongs to the water. The approach is on the dry side of the float.
- `village-2d/under-river/art/run.svg` contains three poses of Toma running west. Checked all three at native size and at walking scale on light, dark and checker backgrounds. His coat, rope and boots stay inside each frame. The contact shadow sits on the lane around the garden.
- `village-2d/under-river/art/cottage.svg` is the opaque Garden Cottage interior. The player and Ned walk from the lower edge to the hearth on the open floor. The table, bed, stove and Toma’s boots are outside that walking area.
- `village-2d/under-river/art/hug.svg` keeps father and son in a single embrace. Clear space around both sets of boots lets the wooden floor show through after the last tap.
- `village-2d/under-river/art/throat.svg` is a full underwater scene. The original swimmer follows the painted rope toward the arch.
- `village-2d/under-river/art/ledge.svg` is the Dry Ledge scene. Feet stop above the pool. The lower rope and upper tunnel connect to the same patch of open stone.

## Spool Market and Chain Court

- `village-2d/under-river/art/market.svg` contains the stalls, red flags, green tunnel and floor. Walk between the stalls or double back to the ledge.
- `village-2d/under-river/art/rill.svg` and `village-2d/under-river/art/crowned.svg` share a narrow foot base. The tail and high crown have open alpha gaps in both overlapping and side views.
- `village-2d/under-river/art/mallow.svg` includes her spoon and apron. The stove stays in the painting. Check the narrow path between her left side and the stall.
- `village-2d/under-river/art/court.svg` is the court, stairs and dais. Its southern neck is the path back to the market.
- `village-2d/under-river/art/king.svg` includes Rusk's mantle, crown and chain. A separate oval blocks the feet. The mantle fades where it would otherwise hide the entire hero walking behind Rusk.
- `village-2d/under-river/art/charge.svg` keeps the swinging chain, moving paws and tail clear of the floor. This pose appears only during the two defense turns.

## Salt Cut and Boat Nest

- `village-2d/under-river/art/cut.svg` is the complete fork above the waterfall. Follow the bridge around its bend. The gap above the central landing is water.
- `village-2d/under-river/art/fenn.svg` contains the bell, clapper and cloaked rat. Check the short right edge of the bridge beside the tail.
- `village-2d/under-river/art/nest.svg` contains the boat roof, bedding, lanterns and floor. Feet stay below the bed and outside the roots.
- `village-2d/under-river/art/seated.svg` leaves bare ground visible around Ned's boots and hands. The red boat rests in his lap.
- `village-2d/under-river/art/ned.svg` shows Ned standing with his boat. The same cutout appears on the bank. His fixed collision base is removed when he agrees to follow the hero.
- `village-2d/under-river/art/stride-a.svg` and `village-2d/under-river/art/stride-b.svg` include scarf, boat and both shoe tips. The strides follow the hero's actual path. Sort the pair by feet, including turns at Salt Cut.

## Mirror Well

- `village-2d/under-river/art/well.svg` is the pool, cave and dry near shore. The pool and far wall are outside the walkable floor.
- `village-2d/under-river/art/bowl.svg` contains just the copper vessel and rim. Drops, ripples and reflected light are separate effects.
- `village-2d/under-river/art/thief.svg` and `village-2d/under-river/art/reach.svg` use isolated, ragged cloth, a mask and fingers. The cave shows through the torn edges. No water moves with either pose.
- `village-2d/under-river/art/boat.svg` keeps only the sail, flag, mast and red hull. The binding follows the two different hand positions. The same boat travels with the hero after the fight.

## How to repeat the checks

Run `npm run verify:assets` and `npm run preview:cutouts`. Inspect the source silhouettes on a checkerboard and compare with the two phone layouts from `qa/river-boy-portrait.cjs`. With Playwright for Node installed, set `WM_SHOTS` to an output directory and optionally set `WM_CHROME` to a Chromium executable.

For the 393 × 852 movement pass, approach each foot base from above, below, left and right. Compare three walking poses, then open and dismiss the conversation to check the camera. Repeat at the river before and after the reunion. The route test checks the four approaches against each footprint and the escort around the waterfall. These checks used emulated phone viewports.
