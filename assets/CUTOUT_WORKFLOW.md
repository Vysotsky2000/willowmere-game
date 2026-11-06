# Clean-art workflow for every future Willowmere asset

**Foreground art includes only the object itself.** The background map owns all
grass, floor, paths, trees behind objects, ground shadows and water. A house's
roof and chimney are part of its silhouette; the garden around it is not.

1. Generate/edit with a transparent background. Do not request a painted scene,
   grassy island, ground base, floor tile or rectangular background. Keep at
   least two transparent pixels on each image edge.
2. Import a transparent PNG/WebP/SVG (not JPEG) for a foreground object. Put
   environmental paintings and portraits in a **scene** layer, never in the
   foreground occlusion layer.
3. Register every new/modified image in `assets/cutout-review.json`. Existing
   unmodified images are grandfathered by checksum; never append a new asset
   to `CUTOUT_BASELINE.txt` merely to silence the guard.
4. Run `npm run preview:cutouts`. Inspect the checkerboard contact sheet at
   `/tmp/willowmere-qa/new-asset-cutouts.png`: look for leftover green/brown
   landscape, white fringes, rectangular corners, detached background pixels,
   and roof/chimney edges clipped by accident. Also inspect against the painted
   map and at a 393 × 852 phone viewport.
5. Only **after** inspection, set both `review` booleans to true with an honest
   explanatory note. Run `npm run verify:assets` and `npm run test:cutouts`.
   The Bitbucket Pipelines configuration also runs these on PRs and `main`
   when Pipelines is enabled for the repository.

Example foreground manifest entry:

```json
{
  "path": "shop/new-iron-lantern-v1.webp",
  "role": "cutout",
  "kind": "prop",
  "usage": "overworld foreground occlusion and light fixture",
  "review": {
    "checkerboard": true,
    "noTerrain": true,
    "notes": "Checked all sides on checkerboard and the village map; no wall or ground pixels remain."
  }
}
```

Example legitimate opaque image (not a foreground asset):

```json
{
  "path": "healer/new-battle-room-v1.webp",
  "role": "scene",
  "usage": "interior combat background only",
  "reason": "The room deliberately includes floors and walls, but it is never drawn as a world foreground object."
}
```

**Limit:** No automatic pixel classifier can perfectly decide whether a green
pixel is moss attached to a roof or grass in the background. The checksum gate,
transparent margins, non-rectangular silhouettes and ground-color heuristic
catch common errors; the required visual review catches semantic mistakes.

For buildings baked into `village-2d/willowmere-overworld-lamps-v2.png`, use the
separate, precise foreground polygons in `village-2d/index.html`. Run:

```
HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs
node --test tests/house-mask-precision.test.mjs
```

The roofs, eaves and chimneys should appear, but surrounding gardens should
not. Do not modify the separate foundations just to improve a visual cutout.
