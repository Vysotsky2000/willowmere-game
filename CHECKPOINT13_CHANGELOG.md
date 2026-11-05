# Willowmere TypeScript/PixiJS — Checkpoint 13 (2026-11-02)

**Offline source checkpoint only. NOT deployed to the private ChatGPT Site.**

## Baseline and reconciliation

- Started from `/Multiplication Game/willowmere-contact-shadow-checkpoint12.zip`, the newest completed checkpoint visible in Library as of 2026-11-02 03:34 UTC. Older checkpoints 7–11 and the prepared fallback patch were not used to overwrite it.
- Tried the canonical private Site homepage and `/classic/`, but both were inaccessible to the web client. No Sites get_site/source/deploy tool is exposed. Current remote head, completed Work deployments, and whether the earlier fallback patch is live **cannot be verified**. Never used the suspended GitHub repository; no publication or production modification occurred.

## Fix: ground contact shadow on elevated terrain

Checkpoint 12 positioned the actor's shadow using the unraised ground depth (`depthY`). On a hill the visible sprite is lifted by `heightAt()`, leaving the shadow below the character's boots. This was a concrete mismatch between world-space depth and visible foot height.

- `src/renderer/contact-shadow.ts`: `contactShadowPlacement(feetX, visualFeetY, depthY=visualFeetY, ...)` now deliberately separates **visual ground contact** from **depth sorting**. Flat-ground two-argument callers retain their previous behavior.
- `src/renderer/pixi-world.ts`: initial and moving hero shadows use `sprite top-left Y + sprite height` for the visual foot, while keeping `depthY - 0.25` for sorting behind the hero and relative to bridge parapets/buildings. No new textures, full-screen masks or per-frame allocations.
- `tests/pixi-contact-shadow.test.mjs`: added raised-terrain move regression and a test using the actual Build 26 hill crest (36px elevation). The shadow follows the boots while preserving the original depth value.
- Full classic Build 26 RPG, quest/combat logic, save key `math-quest-willowmere-v3`, preview scene images and renderer fallback are untouched.

## Checks actually performed

- `npm run typecheck`: PASS.
- `npm run preview:cdn`: PASS, after generating the CDN preview folder missing from the unpacked baseline.
- `npm test`: **28/28 Node migration tests PASS**, asset QA PASS (100 scene sprites, 33 unique images, 2 bridge layers, 7 lights), legacy import check PASS.
- `node tests/check-release.mjs` from checkpoint root: **18/18 PASS**.
- GPU bootstrap/cancellation tests: **11/11 PASS**.
- Canvas2D Chromium visual atlas test: PASS; river 8-frame visual test: PASS.
- Canvas2D Chromium 393×852 composition/movement test: PASS (100 sprites, 40 decoded images, 7 lights). **This does not test Pixi/WebGL.**
- Attempted local Pixi/WebGL Chromium browser at 393×852 with CDN export: blocked by `net::ERR_BLOCKED_BY_ADMINISTRATOR` even on localhost. Real Pixi/WebGL and physical Android device QA remain unverified. Do not deploy to the live Site until remote-head reconciliation and device QA.

## Next

1. Reconcile with current Site source/Work changes; retain `/classic/` and its save key.
2. Real WebGL/Pixi v8 and Android 393×852 test: ensure buildings, trees, bridge and hero remain visible, verify raised-foot shadow, no CanvasRenderer crash, and fallback on CDN/GPU failure.
3. Improve bridge bank contact/elevation and directional light reception after screenshots, without sacrificing mobile performance or gameplay.
