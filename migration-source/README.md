# Checkpoint 8 source sync — 2026-11-02

This source package accompanies the UNPUBLISHED Willowmere site update. It contains TypeScript source, the original Build 26 recovered files, assets and reproducible local QA. Recent changes add abortable scene startup, distinct 10-second CDN and 30-second artwork deadlines, and live texture count progress. The GPU mode remains dependent on PixiJS v8.16.0 from jsDelivr; non-WebGL/blocked-network browsers use the Canvas walking demo. Full RPG remains at `/classic/` on the existing Site. GPU/Android performance not yet verified. Run `npm run compile-types`, `npm run preview:cdn`, and `npm run test:all`; no production deployment was performed.

---

# Checkpoint 7: scene-depth repair and real-browser composition QA

**Live Build 26 is NOT modified.** This archive is an isolated developer checkpoint, NOT a production release. The attempted PixiJS/WebGL runtime remains **unverified**: this environment has no usable WebGL canvas, cannot reach npm/CDN, and has no cached PixiJS binary. No simulated or Canvas tests count as a GPU pass.

## Changes verified in Checkpoint 7

- Corrected front bridge parapet depth. Previously the `overlay` layer was permanently topmost: it hid the actor even after stepping onto the near bank. The parapet now shares the `sortableChildren` world-depth container with actors and buildings. The foreground wall's `depthY` is computed from the bottom of its cropped footprint, not artificially set to 2000. The bridge deck is still drawn beneath actors.
- Corrected walking direction at step endpoints. Facing is calculated **before** the movement reaches a waypoint and zero-length vectors retain the prior direction, avoiding a brief forced southeast frame.
- Corrected PixiJS light-mask texture creation to the documented PixiJS v8 `Texture.from(HTMLCanvasElement)` API, rather than assuming `Sprite.from(canvas)` works. Test coverage includes the light creation contract and placement below architecture.
- Added `canvas-proof.html`, an **explicitly Canvas2D, non-GPU** interactive scene-composition reference. It uses the actual Build 26 100-sprite scene, 40 decoded image sources, 6 geometry-occluded street-light masks and collision-aware preview movement. It does not read/write saves, change RPG logic or generate encounters. This is useful for visual regression while actual PixiJS cannot execute locally.
- Added `tests/canvas-proof-browser.py`: runs actual Chromium at **393×852** with intercepted local asset requests (avoids restricted localhost), draws the full village and bridge, and moves the player along a collision-valid route. Saved references: `tests/canvas-proof-portrait.png`, `tests/canvas-proof-bridge.png`, `tests/canvas-proof-moving.png`. These validate browser Canvas2D composition ONLY.
- CDN preview package now includes both `pixi-preview.html` (genuine PixiJS 8.10.2 requiring WebGL and Internet) and `canvas-proof.html` (Canvas2D comparison, works without GPU when served).

## Test summary

- `npm test`: **24/24 Node and TypeScript tests passed**; 100 scene sprites / 33 unique asset paths verified; 14 original JS blocks, 5 CSS files and all original Build26 art signatures unchanged.
- `npm run test:canvas`: **PASS** in actual Chromium at 393×852. Loaded 40 image URLs, six occluded lamps, no page errors, navigation changed actor position, and three screenshots contain high-detail scene content.
- `npm run preview:cdn`: **PASS** as a packaging/paths task; it does **not** mean PixiJS executed.
- GPU runtime: **BLOCKED / NOT TESTED**. WebGL 1 and 2 both returned `false` under Chromium with standard and SwiftShader flags. npm and CDN are unreachable from this environment. Physical Android GPU performance is still unmeasured.

## Running on a WebGL-capable host

1. `npm install && npm run preview:generate && npm run dev` from this project; navigate to `/pixi-preview.html`.
2. Or serve `dist-cdn` from any HTTP static server and open `/pixi-preview.html` in a network-connected WebGL browser. This package imports genuine PixiJS 8.10.2 through the pinned CDN. Use `/canvas-proof.html` beside it for comparative image and movement checks, not as evidence of GPU rendering.
3. Run `npm run test:gpu` against the Vite preview. Don't publish a migration until the WebGL screenshot shows all buildings, bridge and character and the following are verified on physical Android: world-depth ordering, texture loss handling, tap navigation, water animation, FPS and battery use.

## Known visual limitations

The Canvas proof uses a simple additive lamp blend and shows reference art at neutral brightness; it is **not a screenshot of the new GPU renderer** or a faithful gameplay view. Lighting shaders, material response, consistent terrain elevation, moving bridge masks, building ground contact, combat, quest triggers, weather, and save-system integration remain separate future work. The original live game continues to own gameplay and saves.

---

# Math Quest — TypeScript / PixiJS Migration, Checkpoint 7


> **Runtime gate:** Checkpoint 6 is NOT verified with PixiJS/WebGL, because this restricted execution environment cannot install PixiJS and its Chromium has WebGL disabled. `dist-cdn/` is a separate test deployment using the genuine PixiJS CDN; it needs real WebGL and internet. The original playable Build 26 is unchanged.

**Source of truth:** privately exported **Willowmere Build 26** (`dc43159d9c9ff65d8862870e242a83377af601ff`). The original source is in `reference/math-quest-build-26.html`; its handoff is in `reference/DEVELOPMENT_HANDOFF.md`. The user-facing site remains untouched. This ZIP is a **development source checkpoint**, not a working replacement for Build 26.

## What changed since Checkpoint 4

- **A genuine animated-water scene contract.** Eight transparent, low-opacity WebP water frames are generated with `scripts/build-preview-water.py`; their source-aligned world-space mask runs through **v=20.13..21.87**, behind the physical stone bridge. They move water highlights rather than drawing glowing circular puddles. `PixiWorldPreview` preloads frames and changes one sprite texture at fixed 130 ms intervals. This does **not** prove that WebGL rendering succeeds yet.
- **Terrain height correction.** `scripts/build-preview-terrain.py` now inverse-maps the terrain to the *actual Build 26 hill model*, using 25 independent **600×380** chunks. The terrain and architecture are now based on consistent elevation mathematics; this is an experimental approximation, not full multi-level gameplay. Generation requires Python/Pillow/NumPy/OpenCV.
- **Collision-verified preview navigation.** `scripts/export-preview-nav.mjs` executes Build 26's real `W.canStand` and `W.isVillagePath` in an isolated Node VM and exports a read-only **121×121** quarter-cell map (9,073 walkable points and 1,359 safe-road points). `src/engine/navigation.ts` uses corner-safe A* routing, wall-click snapping, road weighting and the original isometric projection/height function.
- **Touch/mouse preview controller.** The experimental `/pixi-preview.html` recognizes a tap as tap-to-walk and a drag as camera pan. It moves a preview-only actor on the exported grid, without altering quests, combat, the live movement implementation, saved progress or random-encounter settings. The preview is expressly not yet playable RPG software. There is no full character walk-cycle migration yet.
- **Memory-conscious scene construction:** the experimental renderer uses static individual sprite textures and eight low-resolution water textures; it does not allocate Build 25's disastrous full-resolution architecture cache. Materials receive a night-grade tint before local light sprites are composited, rather than painting a final opaque nighttime halo.
- **Test coverage:** 17 Node/TypeScript tests now cover the new navigation raster versus the original Build 26 engine, route validity and diagonal wall collisions, bridge layering, animated water frame transitions and sprite movement. `tests/water-visual.py` verifies moving, low-alpha, river-clipped artwork. The prior source-hash and real Chromium artwork tests remain.

## Verified on this checkpoint

1. `npm run test:all` **PASS**: 17/17 Node tests; 100 preview scene sprites with 33 valid real image file paths; real Build 26 source hashes intact; real Chromium raster sprite regression had **0.0** average channel difference; separate water frames are nonidentical and remain in the river channel.
2. `python tests/browser-ui-smoke.py modular` **PASS** at 393×852: Fighter creation; Build 26 worldVersion 6, 71 original world objects, six lamps, safe roads and unchanged `math-quest-willowmere-v3` save key.
3. `npm run preview:scene` generated two **CPU-only** composition pictures: `tests/pixi-scene-portrait-reference.png` (village) and `tests/pixi-bridge-portrait-reference.png` (bridge). These images DO NOT test the PixiJS renderer.
4. An isolated software-Chromium WebGL probe returned `{webgl:false}`; npm registry access returned `EAI_AGAIN`. **PixiJS v8 was not installed or executed.** The scene adapter passes mocked API tests only; a real GPU draw, lighting precision and frame rate have not been verified.

## How to run it in a network-connected development environment

```bash
npm install
npm run test:all
npm run preview:generate      # original registry + 25 terrain tiles + 8 water frames + original navigation raster
npm run preview:scene         # CPU geometry-only fixtures
npm run dev                   # view http://localhost:5173/pixi-preview.html
npm run test:gpu              # only after local Vite + WebGL are available
npm run test:browser          # original + modular UI smoke (may be slow)
```

The project has two entry points: `index.html` (preserved playable Build 26 Canvas with exactly the same save key) and `pixi-preview.html` (new experimental, **not yet GPU-verified** scene). `dist-offline/` is a dependency-free **Canvas-only** build; it is not the Pixi renderer. Do not upload the preview to the user's game Site as a replacement.

## What is still not done

- A real browser/GPU execution of `pixi.js` + Vite. This requires npm access and a device/browser with WebGL. Do not state that the Pixi scene is running until this test succeeds.
- Character walk-cycle and collision parity on Android, interactive NPC/door/world triggers, battle/quest loop parity, river interactions/swimming, proper bridge-front masking in *all* actor positions, weather and memory/performance profiling.
- Fully integrated hill/cliff geometry and naturally cast façade shadows, with GPU source occlusion verified visually rather than only using the CPU reference.
- A feature-flagged *live* renderer switch. Build 26 remains the only production renderer and game save owner; no live source or automation was changed by Checkpoint 6.

## Next suggested work

Install PixiJS, run the real GPU preview and fix all actual API/cropping defects; compare screenshots at Android portrait sizes; then connect existing Build 26 **read-only** gameplay state to the GPU sprite layer. Only after gameplay, saves, collision, physics, and mobile FPS parity are demonstrated should the renderer be swapped in under a reversible feature flag. Keep the current Site build unmodified until those gates pass.


## Checkpoint 6: real PixiJS test path and read-only avatar bridge (2026-11-01)

- **Build 26's playable source is still unchanged**. The experimental PixiJS preview and the private live Site remain separate. This checkpoint does not modify the site's source or saves.
- `src/engine/legacy-state-bridge.ts` captures only the current world position, elevation, walk-cycle frame, direction and facing from an optional Build 26 `MQ` state object. The capture is **read-only**. `PixiWorldPreview.setSpriteAtlasFrame()` reuses the original 1983×793 walk sheet, caches atlas frames and mirrors west-facing sprites without downloading another image. Standalone experimental movement also drives the same animation adapter.
- `PixiWorldPreview.setSnapshot()` now loads distinct textures with **at most four concurrent requests** to avoid both the prior serial startup delay and unbounded simultaneous decoding on Android. A load error preserves the old scene.
- The headless GPU test previously waited for `depth-ordered textures`, a string the preview never emitted. Fixed it to use the real `N sprites ·` status and require a **WebGL** context as well as a canvas. A non-WebGL browser must fail.
- `npm run preview:cdn` compiles the TypeScript, then exports `dist-cdn/`: an HTTP-servable stand-alone experimental preview that imports **the real PixiJS v8.10.2** through a pinned jsDelivr import map. This avoids npm installation when testing **on a network-connected browser with WebGL**, but **it still requires internet at runtime** and has NOT been rendered with PixiJS in this environment. No fake implementation or Canvas fallback substitutes for PixiJS.
- Run `python -m http.server 8080 --directory dist-cdn`, then open `http://localhost:8080/pixi-preview.html` on a WebGL-capable browser that can reach jsDelivr. This is for a developer or separate test host—not a file:// offline mobile game and **not a replacement for Build 26**. If using the normal Vite workflow later, `npm install` / `npm run dev` still work in a network-connected environment. The local `src/types/pixi-js.d.ts` declaration only helps TypeScript compile without the dependency; when npm is available, validate against the real PixiJS package typings.
- The offline export is a **preview testing aid**, not a live playable RPG. It does not run fights, quests, NPC conversations or saves. The familiar live Site is unaffected.

### Verification boundary

In this container `npm install --fetch-retries=0` failed with `EAI_AGAIN`, and headless Chromium (`page.set_content`) returned `webgl:false`, including with SwiftShader flags. Accordingly the actual PixiJS/WebGL scene and mobile FPS remain **not verified**. What was verified: 21 Node/TypeScript tests (19 prior and 2 CDN-preview checks), asset/path checks for all 100 sprites, source hashes for Build 26, the existing real-artwork pixel comparison, and the original Build 26 modular UI smoke. The CDN export is ready for a real separate-browser test rather than claiming one has happened here.

Checkpoint 12: tiny, depth-sorted Pixi preview hero foot-contact shadow; see ../CHECKPOINT12_CHANGELOG.md.
