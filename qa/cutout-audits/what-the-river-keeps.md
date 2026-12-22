# What the River Keeps

The chapter draws six new opaque paintings and the existing Garden Cottage
under separate alpha layers. The SVG wrappers contain WebP images. Source
and phone-scale checkerboards show the silhouettes separately from the
ground. Actors sort by their feet, with collision footprints defined in
`floor.js`. The light, shadows, sound rings, water and movement masks
stay separate from the paintings.

## Garden Cottage

- `village-2d/river-keeps/art/table.svg` includes the four legs, both bowls, spoons and folded paper. The floor shows through the legs. The feet of a walker behind the table go under the painted tabletop. The filled base blocks walking across it.
- `village-2d/river-keeps/art/worry.svg` keeps Toma's cap, raised arm, coil and boots. His standing pose and the hearth room are unchanged originals.
- `village-2d/river-keeps/art/lamp.svg` is the handle, glass and brass base. It starts on the stool, leaves when Toma lends it, and reappears in the water or down in the city. Each glow is drawn separately.

## Willow Bend

- `village-2d/river-keeps/art/bank.svg` is the scene. It owns the mud, the ferry rope, the willow net and the stone drain.
- `village-2d/river-keeps/art/ferry.svg` and `village-2d/river-keeps/art/net.svg` contain only the two witnesses, their clothes and what they hold. The riverbank shows through the open net and between their boots.
- `village-2d/river-keeps/art/boot.svg` and `village-2d/river-keeps/art/paw.svg` are impressions laid on the ground below the actors. The chipped heel, pads and grains of dirt stay with each print. These marks also lead away from the winch.
- `village-2d/river-keeps/art/wool.svg` includes the green strands and their small brass ring. The rope and reeds remain on the bank.

## Flooded Sluice

- `village-2d/river-keeps/art/sluice.svg` is the scene. The steps, arches, wet stone and water belong to that layer.
- `village-2d/river-keeps/art/signal.svg` keeps Ned's finger, boat and boots. `village-2d/river-keeps/art/grip.svg` and `village-2d/river-keeps/art/pull.svg` preserve the joined hands and air between the figures. The pair move across the landing and down the stairs together.
- `village-2d/river-keeps/art/pebbles.svg` includes the stones alone. `village-2d/river-keeps/art/eel.svg` and `village-2d/river-keeps/art/fin.svg` keep translucent fins and barbels. The wakes and the splash they follow are drawn separately.

## Drowned Mine

- `village-2d/river-keeps/art/mine.svg` is the scene with its tracks, broken cart, walk and side shaft.
- `village-2d/river-keeps/art/hide.svg` is Rill's crown, paws, scarf and tail. The ground stays visible under his curl. His other pose is the original crowned rat.
- `village-2d/river-keeps/art/stone.svg` and `village-2d/river-keeps/art/claw.svg` keep the rock shell, claws and open space between the limbs. The stoneback stays on the rails during the side trip.
- `village-2d/river-keeps/art/empty.svg` and `village-2d/river-keeps/art/cart.svg` keep the tub, wheels and load as applicable. Open gaps under the carts show the rails as they roll.
- `village-2d/river-keeps/art/pin.svg` and `village-2d/river-keeps/art/brass.svg` keep the pin and handle. The eye and spaces between spokes show the shaft. `village-2d/river-keeps/art/bucket.svg` and `village-2d/river-keeps/art/cage.svg` include only the ore bucket and chain or the car, hook and slats. The chain rises as the car descends.

## Winch Gallery

- `village-2d/river-keeps/art/gallery.svg` is the scene. It owns the winch, rope, water and both passages.
- `village-2d/river-keeps/art/flinch.svg` and `village-2d/river-keeps/art/shield.svg` show Ned and the girl drawing back. Sleeve edges, fingers and skirt are clear against the stone. The standing girl uses the original Nera painting.
- `village-2d/river-keeps/art/run.svg` and `village-2d/river-keeps/art/race.svg` keep the girl's flying hair, lifted skirt and separate legs. Ned reuses his two original running poses.
- `village-2d/river-keeps/art/moss.svg`, `village-2d/river-keeps/art/crouch.svg`, `village-2d/river-keeps/art/sprint.svg` and `village-2d/river-keeps/art/bound.svg` show Moss before the call, scared and running. Each keeps only fur, collar and tag. The floor shows beneath the belly and between the paws.

## Echo Pools and the buried city

- `village-2d/river-keeps/art/echo.svg` is the scene with both arches and pools. The tracks are ground decals. Only one set disturbs the water.
- `village-2d/river-keeps/art/mimic.svg` keeps the hood, reaching claws and separated strips of cloth. The figure can change sides without moving any of the arch behind it.
- `village-2d/river-keeps/art/mica.svg` contains the silver flake. Light on the rim and reflected light on the pool are separate.
- `village-2d/river-keeps/art/city.svg` is the full view from the rock. The three walkers, lantern and lit panes are moving or timed layers. The ledge bounds the hero's feet at the top of the drop.

## Repeat the checks

Run `npm run verify:assets`, `npm run preview:cutouts` and
`node --test tests/river-keeps.test.mjs`. With Playwright and Chromium
available, set `WM_SHOTS` to a temporary directory and run
`WM_DEPTH=1 node qa/river-keeps-portrait.cjs` for both phone sizes. Inspect the table
from its four walkable sides, the witnesses, the crossing, both mine routes,
the sprint out of the gallery, the reflection, and the three walkers in
the city. The phone checks use Android emulation.

## Lantern Quay

- `village-2d/river-keeps/art/quay.svg` owns the shuttered street, towpaths, canal, stairs and stone landings. The lamps, brass wheel and actors sit above this painting. The winch base and canal block walking.
- `village-2d/river-keeps/art/deck.svg` contains the timber, bolts and iron straps alone. Water shows around the tapered edges. Only the latched deck carries a walker between banks. It stays below the walker as they cross.
- `village-2d/river-keeps/art/weight.svg` keeps the iron weight and open lifting ring. The four selectable controls add their own numbers and attachment marks. Neither cutout contains ground or water. Both were inspected on checkerboards and in the two phone layouts.
