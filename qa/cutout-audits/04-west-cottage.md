# Cutout audit — West Cottage

- **Location:** overworld building 4 of 10, `village-2d/index.html` `buildings[3]`.
- **Painted source:** `village-2d/willowmere-overworld-lamps-v2.png` (a **scene**, not a separate transparent building image).
- **Foreground layer:** `shape` polygon clips the painted roof/walls from the master; the separate `foundations[3]` polygon controls collision. Never copy a rectangular patch of the master onto the hero.
- **Visual landmarks inspected:** ridge at (175,320), chimney at (96,278). small sloping blue roof; nearby bushes, glowing path and flowerbeds stay outside.
- **Related artwork:** assets/portrait-flower-villager-v1.webp (dialogue portrait, not a cutout)
- **Reproduce visual review:** `HOUSE_DETAIL=4 node qa/house-cutout-review.cjs` for the overlaid close-up; `HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs` to review the entire extracted silhouette on a neutral background.
- **Automated checks:** `node --test tests/house-mask-precision.test.mjs` samples architecture and nearby scenery; `npm run verify:assets` verifies nonlegacy isolated artwork.

**Static review:** The painted building, mask outline and footprint were inspected on 2026-11-07. The sample checks pass, with no large rectangular garden or floor patch in the upper house mask. No artwork or game geometry is changed by this audit record. Phone-scale moving-hero occlusion is a separate interactive acceptance test, not claimed here.

