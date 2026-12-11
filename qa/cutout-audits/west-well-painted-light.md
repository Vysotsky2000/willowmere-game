# West well square and Healer threshold

- `village-2d/well-painted-night-v1.svg`: feathered dark grade of the registered west-bank painting, background only.
- `village-2d/well-painted-torch-v1.svg`: registered lit crop revealed by the local light mask, background only.
- `village-2d/well-masonry-depth-v1.svg`: isolated well roof, pillars and masonry from the approved preview. Gaps are transparent. It masks the shadow, not the player or terrain.
- `village-2d/well-hero-silhouette-v1.svg`: isolated walking-atlas silhouette with torch removed. The transformed alpha is drawn before the actor and all foreground passes.
- `village-2d/healer-painted-sill-v1.svg`: small, feathered spill from the owner's backlit painting, beneath the player, gated by the existing rescue flag.
- `village-2d/plaza-painted-spill-v1.svg`: separate ground spill under a functioning plaza lamp. It does not replace the lamp's rescue-independent state or occlusion.
- All map crops use original 1536 × 1024 positions, no resizing or shift. No changes to walkability, entrances, progression, indoor lighting, or save schema.
