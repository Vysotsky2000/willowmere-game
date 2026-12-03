# Cutout audit — the garden cottage in the square

This audit records the painted cottage that formerly served as the Old Mill. The current Old Mill stands across the stone bridge and uses its own transparent building art in `village-2d/old-watermill.svg`.

- **Location:** overworld building 6 of 10, `village-2d/index.html` `buildings[5]`.
- **Painted source:** `village-2d/willowmere-overworld-lamps-v2.png` (a **scene**, not a separate transparent building image).
- **Foreground layer:** `shape` polygon clips the painted roof/walls from the master; the separate `foundations[5]` polygon controls collision. Never copy a rectangular patch of the master onto the hero.
- **Visual landmarks inspected:** roof at (980,470), chimney at (938,400). tiled roof and tall masonry chimney; flower trough and street cobbles remain out of roof mask.
- **Related artwork:** No separate indoor map or new house-specific cutout exists in this build.
- **Reproduce visual review:** `HOUSE_DETAIL=6 node qa/house-cutout-review.cjs` for the overlaid close-up; `HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs` to review the entire extracted silhouette on a neutral background.
- **Automated checks:** `node --test tests/house-mask-precision.test.mjs` samples architecture and nearby scenery; `npm run verify:assets` verifies nonlegacy isolated artwork.

**Static review:** The painted building, mask outline and footprint were inspected on 2026-11-07. The sample checks pass, with no large rectangular garden or floor patch in the upper house mask. No artwork or game geometry is changed by this audit record. Phone-scale moving-hero occlusion is a separate interactive acceptance test, not claimed here.

