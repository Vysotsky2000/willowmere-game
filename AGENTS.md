# Willowmere development rules

Applies to every agent or developer editing this Bitbucket repository. Before
editing, inspect the latest remote `main` and preserve concurrent changes.

## Foreground art: clean cutouts are mandatory

- **No terrain baked into a foreground asset.** Buildings, roofs, chimneys,
  characters, monsters, lamps and props must have transparent surroundings;
  never include adjacent grass, floor, paths, river, background trees, sky,
  shadows painted on the *ground*, or a rectangular piece of the original map.
- Paint environmental scenery as part of the underlying scene/background.
  Keep contact shadows separate when they need to follow the terrain. Natural
  moss or vines **on** a building can remain; flowers or grass **beside** it cannot.
- Generate/edit cutout art with a transparent background, retaining a small
  transparent safety margin around the actual silhouette. Remove accidental
  detached pixels and traces of the generation background. JPEG is never a
  foreground-cutout format. Alpha-masked PNG/WebP/SVG is suitable.
- All new or changed raster/SVG files used by the live game must be registered
  in `assets/cutout-review.json` as `cutout` (foreground) or `scene` (background,
  interiors, portraits, battle illustrations). State the intended layer and
  review what belongs *inside* the silhouette. Do not put new assets into
  `assets/CUTOUT_BASELINE.txt`: that file only records untouched legacy art.
- Run `npm run verify:assets` before submitting any image changes and
  `npm run preview:cutouts` for visual inspection on a checkerboard. Inspect
  the silhouette at phone scale as well as full resolution. Registration,
  automatic alpha checks, and explicit no-terrain visual review are all
  required; an automated pixel check alone cannot understand the artwork.
- For houses painted into the overworld master, use a tight roof/architectural
  occlusion polygon and a separate narrow collision footprint. Never use a
  rectangular crop, garden polygon, or ground patch for roof occlusion. Render
  `HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs` and inspect *every* roof,
  chimney and bottom edge against the painted original; update and run
  `tests/house-mask-precision.test.mjs`.

Preserve the 49.6-world-unit overworld hero, original music, saves, quests,
interiors, road paths and the ability to move **behind** houses. Publish through
Bitbucket `main`, not the old ChatGPT Site.
