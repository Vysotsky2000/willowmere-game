# Regular shield equipment artwork

## Delivered rasters

Both files are SVG transport envelopes containing one painted WebP raster, not
vector reconstructions. `tools/assets/embed-raster-svg.mjs` embedded the final
WebP bytes without changing them. Original game artwork remains untouched.

| Asset | Raster dimensions | SVG bytes | Intended layer |
| --- | --- | --- | --- |
| `assets/wooden-shield-v1.svg` | 1254 × 1254 | 454017 | Inventory/shop miniature and held equipment prop |
| `assets/hero-combat-unshielded-v1.svg` | 1536 × 1024 | 475621 | Combat hero pose atlas for a hero without an equipped shield |

The shield is bare oak with grain, split seams and scratches, a dark forged iron
rim, rivets and a small iron boss. There is no hanging chain, hand, heraldry,
floor, scenery or ground shadow. The silhouette is entirely separate from its
surroundings. Clear alpha extends through its curved corners and outside its rim.

The hero retains the existing face, dark armour, red cloak, boots and wooden
sword. Every hero pose has an empty left hand or visible clothing where the
old painted shield had been. The original atlas stays available for the
Bellwraith and shield-equipped presentation. The new atlas's lower beetle row
is not intended to replace existing enemy artwork.

## Exact source rectangles

Use these rectangles for the **new shieldless** hero, in idle, strike, raised
empty hand, and defeat order:

```js
[[0, 0, 350, 490], [390, 0, 445, 490],
 [840, 0, 310, 490], [1180, 0, 356, 490]]
```

The third rectangle differs from the original atlas. A targeted second edit
moved its cloak away from the preceding strike cell. Do not use the original
`[835, 0, 290, 490]` rectangle for this new atlas: it clips the right boot.
The other three rectangles are unchanged.

## Inspection

- Inspected the original combat atlas and the forge shield before authoring.
- Inspected both new cutouts on checkerboards at source resolution.
- Inspected the shield at 44 px (shop/gear) and 90 px (held prop).
- Inspected all four hero source rectangles separately at approximately
  196 px cell height, including gaps and cloak tassels. No neighboring sprite
  pixels appear in any delivered source rectangle.
- Ran the repository's `inspectPixels` against the actual embedded rasters.
  Both returned zero errors. Visible bounds at the gate's alpha threshold:
  shield `(116,92)–(1123,1158)`; hero sheet `(6,57)–(1528,954)`.
- No background repaint, flattened room crop, synthetic icon substitution,
  terrain patch or new ground shadow is present.
- Scene integration, movement/contact frames and the 393 × 852 / 320 × 680
  gameplay review are performed by the battle-route QA, separately from these
  source-art inspections.

Manifest classification: shield `role: cutout`, `kind: prop`; hero sheet
`role: cutout`, `kind: character`. Both have checkerboard and explicit no-terrain
review. The manifest does not support a separate `atlas` kind.

## Generation and packaging provenance

Used the built-in image-generation editor, with actual transparent-background
output. No API-key fallback or hand-drawn replacement was used. Exported WebP
at original dimensions (quality 85 shield / 83 hero), preserving alpha, and
wrapped the raster unchanged. The full generated PNG sources were retained in
the task's generated-images directory.

Shield edit prompt: create one standalone inexpensive round wooden shield from
the inspected hanging forge-shield reference; remove chain, hand, red paint and
lion; use worn dark oak planks, clearly painted grain, seams, battle scratches,
dark iron rim/rivets/boss, restrained warm upper-left light and deep lower-right
shadow. Match the existing intricate hand-painted dark-fantasy texture. Center
the complete shield with clear margin on a transparent square. Only shield
pixels: no scene, shadow, halo, flecks, text or smooth cartoon/icon outline.

Hero edit prompt: remove the round shield from each of the four existing hero
poses, naturally restoring the hidden clothing/forearm. Keep the same man,
face, hair, red cloak, dark armour, boots, wooden sword, pose positions and
1536 × 1024 canvas. Preserve the four distinct standing, thrusting, raised-arm
and defeated poses. Keep genuine alpha around all silhouettes with no labels,
scene, ground shadow or new costume. A second targeted edit shifted only the
third top-row hero to the right so its complete cloak clears the previous
hero's `x=390..834` source cell. Final usable source rectangles are listed above.


## Buckler and Runed Shield

`assets/buckler.svg` and `assets/runed-shield.svg` each contain one transparent WebP. The round buckler has a hammered bronze boss. The taller steel shield has three pale engraved runes. Both have a clear margin around the rim. The combat renderer mounts them on the free hand of each shieldless pose. The same cutouts appear in Torren’s shop, Pack, the Dressing Room, and the potion fights.
