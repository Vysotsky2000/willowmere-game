# Cutout audit — Shared combat, hero, inventory and horror art

- **Date:** 2026-11-07
- **Relevant source/art:**
  - `assets/hero-walk-cloth-v2.webp`
  - `assets/hero-walk-leather-v2.webp`
  - `assets/hero-walk-mail-v2.webp`
  - `assets/hero-walk-painterly-v1.webp`
  - `assets/hero-fittings-v1.svg`
  - `assets/field-shortbow-v1.svg` carries a painted WebP cutout of the stave, leather grip and string. Checkerboard review confirmed clear space inside the bow and along its edges. Walking poses and road-rat shots were checked at 320×680 and 393×852.
  - `assets/creature-candlegrin-v1.webp`
  - `assets/night-witness-face-v1.webp`
  - `assets/moon-shade-hollow-choir-v1.webp`
  - `assets/hollow-pilgrim-v1.svg`
  - `assets/asset-7e8e866e56555c1b.webp`
  - `assets/asset-bfaaf01d04c7676e.webp`
  - `assets/asset-d9afb107aefd2322.jpg`
  - `assets/carved-d20-still.webp`
  - `assets/carved-d20-roll.gif`
  - `assets/dice-tray-painted-v1.webp`

## Scene/sprite boundary

All four walking sprite atlases and the equipped-fittings overlay have transparent surroundings; they are not world-ground cutouts. Creature cutouts retain feather/cloth/roots but exclude ground. Dice tray and full-screen math/scene illustrations deliberately include their backgrounds. The pixel alpha gate plus existing appearance/combat tests apply; original music and hero scale remain unchanged.

The artwork was visually categorized with a checkerboard review of the original cutout and scene rasters; the existing `assets/cutout-review.json` contains explicit reviews for the newer SVG assets. This record does not reclassify a complete environmental illustration as a foreground sprite.

## Regression checks

- `node --test tests/hero-appearance.test.mjs tests/horror-stage-one.test.mjs tests/equipment-evasion.test.mjs tests/night-witness.test.mjs`
- `npm run verify:assets`, `npm run preview:cutouts`
- Recheck the layers on a physical 393×852 Android viewport; static review cannot prove collision depth, camera movement or animation order.

**Static result:** No newly introduced rectangular cutout or terrain-backed sprite found in the listed location. This is an audit-only change; maps, gameplay, saves and the 49.6-unit overworld hero remain untouched.


### Hero collection

The framed still lifes in `assets/collection-cabinet-v1.svg`, `assets/collection-gear-v1.svg`, `assets/collection-relics-v1.svg` and `assets/collection-medals-v1.svg` are original raster paintings. The cabinet uses the wood, cloth and object together inside each UI tile. All four are inventory scenes with no world occlusion.

## Dressing Room

The fixed portrait includes the torchlit backdrop, ground shadow, bare hands and plain travel shoes.

- `assets/dressing-room/traveller.svg`

The cap and helm follow the hairline. The paired hand and foot fittings share the same pose on both sides. The copper band sits on the hanging hand and is covered by an iron gauntlet.

- `assets/dressing-room/leather-cap.svg`
- `assets/dressing-room/dented-helm.svg`
- `assets/dressing-room/cloth-wraps.svg`
- `assets/dressing-room/worn-gauntlets.svg`
- `assets/dressing-room/patched-boots.svg`
- `assets/dressing-room/hobnail-boots.svg`
- `assets/dressing-room/whisper-ring.svg`

The shin pieces fit between the trouser cuffs and knees. The torso studies meet the cloak fastening and belt. The long quilted coat falls in front of the upper shins.

- `assets/dressing-room/leather-greaves.svg`
- `assets/dressing-room/rusty-greaves.svg`
- `assets/dressing-room/cracked-leather.svg`
- `assets/dressing-room/old-padded.svg`
- `assets/dressing-room/rusted-mail.svg`
- `assets/dressing-room/mail-armour.svg`

Each weapon is painted at its angle of wear. The belt fittings sit in front of the torso, with the free hand in the foreground.

- `assets/dressing-room/wooden-sword.svg`
- `assets/dressing-room/stone-sword.svg`
- `assets/dressing-room/copper-sword.svg`
- `assets/dressing-room/worn-iron.svg`
- `assets/dressing-room/clean-iron.svg`
- `assets/dressing-room/steel-sword.svg`
- `assets/dressing-room/knights-sword.svg`
- `assets/dressing-room/runeblade.svg`
- `assets/dressing-room/tester-sword.svg`
- `assets/dressing-room/duke-needle.svg`
- `assets/dressing-room/shortbow.svg`

- `assets/skill-oak-table.svg` is a complete candlelit oak-table painting behind the independent rotating die. Only wood texture is sampled onto the numbered faces.

- `combat/victory-purse.svg` is a complete painted tabletop scene inside the battle result. The purse mouth receives the animated coins.
- `combat/mill-bell-clue.svg` shows the cracked bell on the mill doorstep as a complete story illustration.

## Road-rat battle painting

- `combat/road-rat-v1.svg` is the same 478 × 307 lossless crop used by the road-rat canvas, including the transparent lower-left corner that excludes the neighboring slime. It has transparent surroundings, no terrain or ground shadow, and keeps the original painted edges and attachment position.
- Only normal road-rat encounters load it in place of the shared foe sheet. Solo rats and big pack rats use this picture. The sheet supplies the fallback if the crop fails and remains the primary source for legacy encounters.
- `combat/lean-road-rat.svg` holds the painted running rat. The long tail, open space between the legs and individual whiskers were inspected against a checkerboard. The feet sit on a separate moving shadow.
- `combat/sickly-road-rat.svg` holds Pale Fang. Transparent space remains beneath the belly and inside the tail curl. The fighter's shadow follows its feet through the venom windup and lunge. Both cutouts were checked in four-rat Hushwood fights at 320×680 and 393×852.

## The Night Witness

- `assets/night-witness-apparition.svg` is the painted face as a transparent WebP inside SVG transport. A softened copy of its own silhouette attenuates the edges, and a radial veil reduces the remaining opacity without blurring the eyes or mouth. A transparent safety margin surrounds the ghost. No backdrop, ground, props or contact shadow are part of these pixels.
- Compared original and treated art on the checkerboard and inspected the capture and lit road in battle at 393×852 and 320×680. The road and bridge remain visible through the ghost; the eye and mouth shapes still read clearly. The tiny window cameo keeps the original asset.
- `qa/night-witness-cold-iron-portrait.py` opens Alden's clue before obtaining iron, checks the ordinary iron’s direct-entry gate and capture blackout, then follows the cold iron sword’s actual capture button into combat for both layouts. It uses disposable profiles and deterministic capture, not a real player's save.
- The cold iron heirloom now replaces the old rank-based gate; equipped ordinary iron and stronger ordinary blades still fail. The same portrait remains in use.

## Memory Thief on the road

- `combat/memory-thief-v1.svg` holds the painted body, forearm, five fingers and patches of window light on transparent WebP. The painted feet sit above a separate battle shadow. At 393×852 and 320×680 the night road shows through the open folds, including between the hands and the torso. Checkerboard frames show each digit opening as the wrist stretches. The absorbed compass and its reflected gold stay within the ribs and veil.
- `combat/memory-sister-before.svg` is the intact riverbank memory. The girl, green cloak, copper fox clasp and compass occupy the same scene as the later, faded painting. Only the portrait in the story sequence displays the riverbank.
- `combat/memory-compass-in-hand.svg` shows the glove, old brass compass and wet lane as one first-person story painting. The portrait crop holds the dial above the two lines of dialogue at both phone sizes.

## Briar Toad on the village roads

- `combat/briar-toad-v1.svg` wraps a genuine transparent raster. Checkerboard showed the complete grounded toes, open leg spaces, and antialiased thorns. It has no ground, ambient glow or surrounding plants. The canvas supplies contact shadow and the short forward hop; reduced movement mode removes the hop. Original foe ID and its old save credit stay intact.
- `combat/briar-toad-lane-v1.svg` is a full painted scenery layer: a modest Willowmere lane with its wells, close cottages, reeds and torchlit ground replacing the grand imported-looking river scene for this foe. It never advances in front of a sprite or changes the live map. Any explicitly indoor or woodland encounter keeps its designated backdrop.
