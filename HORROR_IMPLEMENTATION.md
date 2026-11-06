# Willowmere atmospheric horror implementation

Production target: https://willowm.bitbucket.io — repository root, branch main.
Inspected base: 052a78ad02220a178c69e5934e54f85648d34e90. Archived dist and migration-source are untouched.

## Implemented stages

1. Core: eight surveyed building-relative masked window panes; hooded/pale/paired figures, dark panes, look-away shifts, changing window selection and intermittent group revelation. Painted Hollow Pilgrim; stationary, crossing, look-away and torch-dependent appearances. Shared director, variable eligible-time scheduling, event/area cooldowns, visit history, scene ownership and visibility cancellation. Night Witness retains priority and all original mechanics.
2. Environment: quiet positional steps/running, breathing, scraping, knocking, fabric and river ambience. A single lazy gesture-unlocked audio context, reused noise buffer, five-voice bound, stopped/disconnected transient nodes, visibility suspension and separate environmental-sound preference. Original composed MP3 remains unchanged. Local lantern dimming and independent shadows. Pilgrim investigation uses uncertain last-heard locations and existing collision-checked road routing. Hide uses saved Hide ranks plus DEX, existing arithmetic challenge and painted d20, cover eligibility, proximity DC, stationary concealment, search/pass/escape and nonlethal failure.
3. Bridge: rare eligible crossing, water fades, torch flickers, a new painted face appears within the river, footsteps and restrained impact, fade to black. Fresh-save XP deduction capped at two; healer wake if rescued, otherwise altar. No gold/items/quest/skill/unlock loss. Persistent per-character 45-minute cooldown is recorded on starting, including interrupted attempts. No geometry or route changes.

All new events share the existing frame loop. Dialogues, shops, saves, character selection, level transitions, other skill checks, Night Witness and hidden tabs cancel them. The Pilgrim's own Hide challenge suspends its director time and player movement; hiding the tab or opening higher-priority UI closes that challenge and cancels the event. Browser suspension does not queue events. Optional quiet mode is respected.

## Art and publishing

The two new assets are painted raster images generated for this project. The connector's commit API accepts text files, not binary uploads. Each production SVG is only a container for an embedded WebP raster (quality 88): no vector creature shapes, external references or scripts. Original dimensions and alpha transparency were verified identical; colour is compressed for mobile delivery. Source PNGs are retained locally. Images load once and share the world camera/depth masks. The river art is softly feathered into a small cached canvas before rendering. The original map, all existing sprites, original music file, indoor files and archived source are unchanged. Hide is added to the existing skill-training list with zero default ranks; existing saved ranks are retained. Hero height remains exactly 49.6 world units.

## Tests and limits

- `python qa/test-production.py`: 25/25 passing on the final pre-publication run (11 existing tests + 14 new tests). Retargets archived test paths to real published root without editing archived files.
- Raw full suite: two known missing legacy GPU files plus an intermittent pre-existing road-follower hiding test failure. The same randomized road-follower test passed in the root production run; its source is unchanged.
- `node qa/horror-canvas.cjs`: actual production JavaScript/canvas at 393x852 with mocked DOM/storage. Core sightings and full bridge-to-altar resolution passed. Window, Pilgrim and river-face renders inspected. This does not establish real-browser touch/audio performance.
- The existing QA route `south` is false in both unchanged import and new code; other 13 named routes pass. No road, bridge or collision geometry was altered.
- Real browser testing remains unavailable: Playwright Chromium absent/download invalid, cloud browser connection timed out, package installation unavailable. No actual Android device test is claimed. Local Playwright smoke script is provided at qa/horror-browser.cjs.

## Normal play and deterministic QA

Explore the village. First events become eligible after 45–100 active seconds, with long random gaps and location cooldowns. Not every visit produces a sighting. The Night Witness can delay new events. Pilgrim awareness occurs only in some variants; cover reveals a Hide button. Standing still after a successful Hide lets it search and lose the trail. Bridge events have a 12% start chance when selected by the director at a crossing and cannot recur within 45 minutes for that character.

Serve root locally, open `/village-2d/?horrorQA=1&qa=1`, choose a disposable character. Hooks exist only on loopback hosts:

```js
__willowmereHorrorQA.moveTo(978,554); // wait for camera
__willowmereHorrorQA.force('windows',42);
__willowmereHorrorQA.cancel();
__willowmereHorrorQA.moveTo(787,544); // wait for camera
__willowmereHorrorQA.force('pilgrim',42);
__willowmereHorrorQA.heard(); // exercise awareness/cover UI
__willowmereHorrorQA.force('ambient',42);
__willowmereHorrorQA.moveTo(1248,662); // bridge centre, wait for camera
__willowmereHorrorQA.force('bridge',42);
```

QA force bypasses rarity/cooldown for the bridge but not location or gameplay blockers. It applies real test-character outcomes; use a disposable local profile. Seed controls the event variant/location/duration. Public URLs cannot enable these hooks. No automatic save clearing or schema replacement is used.

Remaining verification: actual Android touch/audio/performance, broad visual occlusion coverage and audible sound balance. Not every illustrative example in the brief is a distinct event: no separate animated door-slam or rooftop creature artwork is included. The core systems and all three implementation stages are present; these are optional event extensions, not substitutes for the existing game.
