# Cutout audit — The Healer’s Cottage

- **Location:** overworld building 5 of 10, `village-2d/index.html` `buildings[4]`.
- **Painted source:** `village-2d/willowmere-overworld-lamps-v2.png` (a **scene**, not a separate transparent building image).
- **Foreground layer:** `shape` polygon clips the painted roof/walls from the master; the separate `foundations[4]` polygon controls collision. Never copy a rectangular patch of the master onto the hero.
- **Visual landmarks inspected:** roof at (440,457), chimney at (452,408). red-tiled gable with chimney; two pink flowerbeds and walkway are excluded from upper occlusion.
- **Related artwork:** healer/healer-house-v1.webp (full-room interior painting; separately audited)
- **Reproduce visual review:** `HOUSE_DETAIL=5 node qa/house-cutout-review.cjs` for the overlaid close-up; `HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs` to review the entire extracted silhouette on a neutral background.
- **Automated checks:** `node --test tests/house-mask-precision.test.mjs` samples architecture and nearby scenery; `npm run verify:assets` verifies nonlegacy isolated artwork.

**Static review:** The painted building, mask outline and footprint were inspected on 2026-11-07. The sample checks pass, with no large rectangular garden or floor patch in the upper house mask. No artwork or game geometry is changed by this audit record. Phone-scale moving-hero occlusion is a separate interactive acceptance test, not claimed here.


- `healer/alden-letter-map.svg`: small muted copy of the original village painting for Alden’s illustrated letter. It is an opaque map, never a world foreground. The cottage marker is layered at the same point as the real door.
