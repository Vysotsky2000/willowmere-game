# Alchemist’s Workshop

- `alchemist-workshop/scene-raster.json` is the complete 1024×1536 interior scene, not a cutout.
- `alchemist-workshop/foreground-alpha.js` stores eight hand-traced native contours prepared once into transparent pieces. Verified per-pixel source RGB on opacity, no accessible-floor intersection, excluded shadows under the bench, and no empty floor regions on checkerboard.
- Bench and walls use separate short ground-contact solids. The closed entrance cannot be walked through; it and the room’s Village button share a return route.

### Alchemist search floors

- `alchemist-workshop/search-attic.svg`: the painterly room is a background painting, never a foreground overlay. Checked the floor route from the stair landing to the crate, notes and lens; only the visible clutter footprints and outer walls are solid.
- `alchemist-workshop/search-cellar.svg`: checked the route through the visible stone floor to the cask, pipes, valve wheel and sealed wall. The background never covers the hero; machinery blocks only its footprint.
- `alchemist-workshop/search-refuge.svg`: checked access to both confrontation points and the final listening point behind the sealed wall. The painted room is a background only; its shelf and furniture bases are solid.

- `alchemist-workshop/ink-moth-v1.svg`: isolated wings, body and antennae, used in the attic and its fight. No ground or additional opaque scenery enters the actor pass.
- `alchemist-workshop/valve-gnawer-v1.svg`: isolated planted claws, body and attached valve shoulders. Verified transparent padding and light contact below the visible claws.

Room and fight use the same cutouts. The second confrontation remains hidden until the first one is completed.
