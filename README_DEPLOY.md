# Willowmere Checkpoint 14 — safe integration notes

This is an **offline source checkpoint, not a production deployment**. Read `CHECKPOINT14_CHANGELOG.md` first.

Changes are confined to `migration-source/src/engine/navigation.ts`, `migration-source/src/renderer/pixi-preview.ts`, their compiled outputs under `migration-source/build/typed`, `migration-source/dist-cdn/build/typed`, `dist/build/typed`, and the new `migration-source/tests/route-smoothing.test.mjs`. The original `/classic/` game and all painterly assets are unchanged.

Do not deploy blindly. Re-read the private Site remote head and `DEVELOPMENT_HANDOFF.md`, reconcile concurrent Work changes, preserve `/classic/` and `math-quest-willowmere-v3`, and verify real Android WebGL2 scenery visibility and navigation at 393×852. If remote source or GPU QA is unavailable, retain this as a separate checkpoint.
