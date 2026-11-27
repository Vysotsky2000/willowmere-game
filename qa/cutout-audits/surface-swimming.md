# Surface swimming assets

- `village-2d/surface-bank-v1.svg` is a whole river scene placed behind every interactive or animated element. The distant lantern and stone landing are visual wayfinding; do not use its opaque water as a foreground sprite.
- `village-2d/surface-swimmer-v1.svg` is the isolated rear swimmer. Only hood, fabric, arms and hands contribute opaque pixels, including real transparent gaps around the arms and shoulders. Alpha is independent of the scene. Blend the lowest garment edge into the moving water during runtime, not by baking in a water patch.
