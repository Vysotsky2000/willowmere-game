# Willowmere development rules

Applies to every agent or developer editing this Bitbucket repository. Before
editing, inspect the latest remote `main` and preserve concurrent changes.

## Willowmere build skill

Before editing the game, read [Willowmere Build](.agents/skills/willowmere-build/SKILL.md). It applies to all Willowmere art, interaction, dialogue, performance, and gameplay work. Use its relevant review pass and the project rules below.

## Timed defense math

For a block, dodge, escape or interception with a countdown, use the shared
`WillowmereLegacyEncounters.defenseQuestion()`. It subtracts a single digit
from a two-digit number without borrowing. Keep the same question when the
player switches the timer on or off.

## Foreground art: clean cutouts are mandatory

### Foreground occlusion: use real alpha, never a background repaint

- **Required method (1):** Any scenery that can overlap a moving character
  must be composited from an independently inspectable **transparent alpha
  silhouette**, with the original painted object pixels intact. It may be
  stored as PNG/WebP/SVG or sampled once into an offscreen alpha canvas at
  scene initialization. In either case, the actual gameplay pass draws only
  that transparent layer, not a clipped portion of the whole room/map.
- **Forbidden method (2):** Never clip the flattened background/room image
  with a rectangular, coarse polygon, or wide coordinate region and redraw
  it after a character. A close-looking polygon is not equivalent to an
  isolated cutout. Never let floor, walls, empty space, or shadows painted
  on the ground become foreground pixels.
- Split complex objects into separately depth-sorted opaque pieces where
  needed (e.g. cloak versus shelf, chair spindles versus seat and rockers).
  Preserve transparent spaces between parts and their natural edge
  antialiasing. Use the hero's **feet** for depth, not the center of the sprite.
  Collision bases are separate from alpha silhouettes.
- **Floor pixels can never be foreground-opaque.** For the healer cottage,
  `qa/occlusion-editor/smart-mask.js` records conservatively verified floor
  regions. Every proposed/painted mask must be stripped against that guard
  before preview/export, and regression tests must confirm zero overlap.
  A similar-looking wall/wood color is NOT enough to classify unknown pixels
  as floor: mark uncertain boundaries for review, and only extend the guard
  after confirming the proposed region. Never make the guard erase legitimate
  walls, fixtures or furniture simply to satisfy an automated test.
- Inspect every new or changed foreground alpha on a checkerboard at source
  scale and at 393×852 Android gameplay size. Check approach from all four
  directions, crossing boundaries, standing beside props, camera movement,
  and at least three animation frames. A green automated test suite without
  rendered screenshots is not acceptance.
- Existing legacy polygon-repaint systems elsewhere in the game are
  migration debt, **not an approved pattern for further work**. Upgrade
  them one interior/location at a time without rewriting unrelated gameplay.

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
- Houses painted into the overworld master still contain historical tight
  roof-occlusion polygons. Treat these as legacy debt; convert each to an
  independently reviewed alpha layer before touching its occlusion again.
  Retain a separate narrow collision footprint, and preserve walking behind
  houses. Render `HOUSE_CUTOUT=1 node qa/house-cutout-review.cjs`, inspect
  every edge, and run `tests/house-mask-precision.test.mjs` during migration.

Preserve the 49.6-world-unit overworld hero, original music, saves, quests,
interiors, road paths and the ability to move **behind** houses. Publish through
Bitbucket `main`, not the old ChatGPT Site.

## Publishing when terminal Git cannot authenticate

- Reading or cloning Bitbucket successfully does **not** prove `git push` access.
  If a push reports missing HTTPS credentials, do not retry blindly or report
  local commits as deployed.
- When the authenticated Atlassian/Bitbucket connector is available, use its
  repository operations to create a branch from the **latest** `main`, create
  commits with the **complete current contents** of changed text files, open a
  pull request, check its mergeability, and merge only after relevant QA passes.
  The connector's file input takes complete text files, not patches or diffs.
- For raster assets in a text-only publishing route, the existing
  `tools/assets/embed-raster-svg.mjs` can wrap the **unchanged** PNG/WebP bytes
  in a text SVG. Update every reference, the `dist` copy when applicable, and
  `assets/cutout-review.json`; then run `npm run verify:assets` and
  `npm run preview:cutouts`. Inspect the actual silhouette. Do not substitute
  hand-drawn vectors or silently omit images.
- Run `npm test`, review the remote PR diff, and ensure it contains no unrelated
  changes. Check that the live Bitbucket Pages site serves new assets after
  merge. Preserve all other agents' newer work.
- If neither authenticated publishing route is available, provide a complete
  recoverable patch or bundle and report the blocker. Never ask the user to
  paste an access token or private SSH key into a conversation.

## Overworld startup bundles

The live `village-2d/index.html` groups adjacent eager scripts under
`village-boot:` markers. Edit the existing source files or the ordered URL list
in the relevant marker, not the generated bundle. If changing a grouped
source, run `npm run build:village-boot` and commit the regenerated HTML and
new bundle(s). Keep parser-sensitive scripts and async/defer tags independent.
A new bundle has a content-addressed URL; during rollout keep older bundle
files so an already-cached page can still load. The test gate checks that every
currently referenced bundle matches its source and URL exactly.
