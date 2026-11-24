# Alchemist’s Workshop

- `alchemist-workshop/scene-raster.json` is the complete 1024×1536 interior scene, not a cutout.
- `alchemist-workshop/foreground-alpha.js` stores eight hand-traced native contours prepared once into transparent pieces. Verified per-pixel source RGB on opacity, no accessible-floor intersection, excluded shadows under the bench, and no empty floor regions on checkerboard.
- Bench and walls use separate short ground-contact solids. The closed entrance cannot be walked through; it and the room’s Village button share a return route.
