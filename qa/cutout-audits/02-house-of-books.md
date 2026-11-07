# Cutout audit — House of Books

- **Location:** overworld building 2 of 10, `village-2d/index.html` `buildings[1]`.
- **Painted source:** `village-2d/willowmere-overworld-lamps-v2.png` (a **scene**, not a separate transparent building image).
- **Foreground layer:** `shape` polygon clips the painted roof/walls from the master; the separate `foundations[1]` polygon controls collision. Never copy a rectangular patch of the master onto the hero.
- **Visual landmarks inspected:** ridge at (920,164), chimneys (876,78) and (965,79). blue roof ridge and both parapets; flowerbeds and the lantern-lined approach stay outside.
- **Related artwork:** house-books/library-interior-v1.webp (separate room scene); house-books/inkbound-librarian-cutout-v2.svg (combat sprite in the interior PR)
- **Reproduce visual review:** `HOUSE_DETAIL=2 node qa/house-cutout-review.cjs` for the overlaid close-up; `HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs` to review the entire extracted silhouette on a neutral background.
- **Automated checks:** `node --test tests/house-mask-precision.test.mjs` samples architecture and nearby scenery; `npm run verify:assets` verifies nonlegacy isolated artwork.

**Static review:** The painted building, mask outline and footprint were inspected on 2026-11-07. The sample checks pass, with no large rectangular garden or floor patch in the upper house mask. No artwork or game geometry is changed by this audit record. Phone-scale moving-hero occlusion is a separate interactive acceptance test, not claimed here.

