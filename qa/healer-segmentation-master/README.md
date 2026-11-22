# Healer cottage: native-pixel segmented foreground master (candidate v1)

This is the actual original 1122×1402 room painting and a layered, separately editable set of **28** native-pixel alpha masks. The source RGB remains untouched. The transparent floor is never repainted after the hero.

## What changed in the playable game

`foreground-mask-edits.js` supplies the revised right stone wall, left fireplace masonry, left fireplace cap beam, and a disabled overlay for the inaccessible upper-right boarded door (`depth: 0`). The other 24 game cutouts remain the reviewed live masks until replacement masks pass depth and visual QA. All current save, quest, music and collision code remains untouched.

## Generation

`rebuild.py` is a reproducible **classical computer-vision (OpenCV GrabCut)** refinement, guided by older mask silhouettes and verified-floor exclusion polygons. It is **not a pretrained SAM model** and cannot semantically infer hidden objects in this flattened scene. Each proposed object is an editable PNG under its real painted coordinates, and manifest.json records coordinates and depth. The checkerboard image shows missing artwork visually. The generated RLE format is compatible with the current `healer/foreground-alpha.js` `decodeMask` function.

## Quality bar

- 28 independent alpha layers; original RGB sampled on every live draw.
- Verified floor guard: 212,512 floor pixels, none opaque in the master candidate.
- Tested 6 sample hero positions at 393×852, with and without new wall masks; example references are in `phone-regressions.png`.
- `verify_master.py` asserts floor safety, exact alpha, and core occlusion behavior.
- Headless Chromium smoke was **blocked by environment policy**; interactive Android QA and full `npm test` against latest remote dependencies remain pending.

## Remaining uncertainty

The original art has no underlying PSD/semantic layer information. Auto-segmentation may still include adjacent details, especially around the shelf, plants, and fireplace mantel. The remaining 24 masks are reviewable proposals; **do not deploy them unreviewed**. Importantly, all screenshot samples are static rasters, not proof of physical Android control behavior.

## Content

- `healer-foreground-master.png`: combined *transparent* foreground artwork (all 28 candidate layers).
- `healer-master-checkerboard.png`: exactly the same alpha on a checkerboard.
- `healer-pink-occlusion-cyan-floor.png`: diagnostic overlay; cyan is guaranteed transparent floor.
- `*.png` by layer: individual 8-bit alpha masks, never copied room pixels.
- `foreground-mask-edits.js`: four conservative live overrides.
- `rebuild.py`, `verify_master.py`, `manifest.json`: regeneration, validation, metadata.

## Prior art

Source: Willowmere v82 Bitbucket-ready original painting, same 1122 × 1402 dimensions and 238,324-byte file size as the latest Bitbucket `main` asset metadata. Foreground source: the game's transparent foreground composite from the prior occlusion pass.