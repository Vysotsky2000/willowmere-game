# East Woods — both bridges and the bridle trails

* `east-woods/trails.svg` is the painted ground scene. The roads, river,
  stone bridges and watchtower are background only. The Paths chart uses the
  same painting and world coordinates. No region is clipped out and drawn
  over a moving actor. Travel limits and the deck graph are separate geometry.
* `east-woods/creatures.svg` is an isolated alpha atlas of the Lanternhare,
  Mossback and Fenlight. The ears, haunches, claws, roots and reed gaps have
  clear backgrounds; no terrain, contact shadows or rectangular mattes. The
  same source regions paint the optional encounter portraits. Bodies sort at
  the paws or the projected pool surface below a floating Fenlight.
* `east-woods/foliage.svg` is an isolated alpha atlas. A fern, foxglove,
  spruce sapling and hazel shrub stand on the lane margins. The visible
  frond tips, spaces between flowers, needles and stems are transparent
  silhouettes, with no sampled scene texture. The trunk bases are off the
  navigable trail. Each layer sorts on its own base, not on the hero centre.
* The existing `west-forest/pony.svg`, `west-forest/bridle-sign.svg` and
  common hero appearance are reused at their ordinary scale. The standard
  rider pose stays together with Bracken's feet. Shadows and glints are
  drawn separately and never used as cutouts.

Inspect both atlases in the checkerboard preview. In a disposable selected
profile, open Village Map → East Woods, walk to the bank, enter and inspect
Paths, the first fork, both side clearings, both bridges and the return.
Checked the touch views at 393 × 852 and 320 × 680 in local Chromium.
Run `npm run verify:assets`, `npm run preview:cutouts` and
`node --test tests/east-woods-*.test.mjs` to repeat the automated checks.

- `east-woods/wild-creatures.svg`: a transparent three-cell creature atlas for actual roaming encounters. Reviewed on a checkerboard after transparent matte cleanup: separate grounded Thornboar, spread-wing Gloam Owl, and Briarhart; clear under legs, around feathers and antlers, no terrain or cast shadow. Cropped as separate portraits and actors; existing painting remains behind locomotion.
