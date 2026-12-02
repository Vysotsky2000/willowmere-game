# Beneath Garrick’s Garden

- `garden-roots/scene-raster.json` is the complete 1024×1536 chamber illustration, drawn behind the hero.
- `garden-roots/foreground-alpha.js` provides hand-traced native overhangs. Stone floor, water glints on the ground and open stair treads must remain transparent; only physically raised objects can cover the hero.
- Feet collide independently at the root banks and stone ledge. The stairs remain an open exit approach without walking beyond the map.

- `garden-roots/mill-impression.svg` holds the raster impression of the mill wheel and stairs. It sits inside the stone recess on the back wall and in the close-up. The room paints it before the hero and the existing foreground silhouettes.

- `garden-roots/art/briar-husk.svg` and `garden-roots/art/seedglass-spider.svg` are separate painted creature silhouettes. The path draws each sprite at its feet, ahead of or behind the hero. Both also appear against the reduced chamber painting `garden-roots/art/root-chamber.svg` in shared combat.
- `garden-roots/art/moonflowers.svg` is the painted flower bed. The flying `garden-roots/art/silk-moth.svg`, handheld `garden-roots/art/hand-lantern.svg` and empty `garden-roots/art/willow-cage.svg` have independent alpha. Settled moths appear behind the cage bars.
