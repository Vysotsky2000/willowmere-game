# River fishing
- `village-2d/fishing-twilight-river-v1.svg` is the original panoramic scene. Embedded raster is 1200 × 400 WebP. The middle holds dark, open water, so the animated float and its ripples remain readable on phone. No scene pixels are recomposited as foreground.
- `village-2d/fishing-river-perch-v1.svg` contains only the independent painted perch. Embedded raster is a 317 × 256 alpha WebP with a transparent safety margin around the fins; no scenery or splash baked into the cutout. Inspect against checkerboard and the open water, both at source resolution and at the fishing panel's encounter scale.
- Cork, fishing line, ripples and splash highlights are independently layered over the scene and do not affect any movement or collision on the village map.
- `village-2d/fishing-willow-bank.svg` is the continuous portrait background. The river, far village and near jetty stay on that layer throughout the catch.
- `village-2d/fishing-landing-net.svg` is a separate 636 × 436 transparent raster. The hoop, handle, knots and deep mesh pocket retain alpha between fibres. The moving net carries no water or dock pixels.
