---
name: willowmere-build
description: "Build, fix, and verify Math Quest: The Village of Willowmere on Bitbucket. Use for Willowmere artwork, rooms, depth and collision, quest/dialogue flow, mobile gameplay, performance, and release checks. Not for unrelated games."
---

# Build Willowmere

Start from the latest `main` of `willowm/willowm.bitbucket.io`. Read repository `AGENTS.md`, review overlapping changes, and use an isolated branch. The live game starts at `/village-2d/`. Preserve saves, original music, intended unlocks, existing terrain, and the 49.6-unit overworld hero. Keep fixes small; do not replace someone else's in-flight changes.

## Appearance and movement

- Keep the game richly textured, hand-painted dark fantasy. Preserve existing good art. New visible scene and character art should match its painterly texture and lighting, not look smooth, cartoony, or like a vector substitute. SVG packaging may contain the original raster unchanged. Utility interface icons are not scene illustrations.
- Give new spaces distinct, muted local colors through painted materials and light. Keep deep shadows and restrained saturation; do not apply a global brightening or saturation pass. Use the Dressing Room as the reference for gear whose texture, light, perspective, and depth feel like one painting.
- Foreground art and physical collision solve different problems. Use isolated alpha silhouettes with original painted pixels for what can overlap the hero. Sort by the hero's feet. Floor and ground shadows never cover the hero. Do not use a rectangle or clip the flattened scene back over the character.
- Draw solid boundaries at wall and object bases. Approach flush to the visible base from every walkable side, including approaching from above, while upper wall pixels cover the hero where appropriate. Never walk through walls, climb onto tables, or slip behind furniture where there's no physical gap. Filled furniture footprints are appropriate. Do not add collision for decor painted onto a wall.

## Player guidance

- For active encounters, use the Worn Shield raid as the reference: grounded sprites move through the real room, and one brief speech bubble follows the speaker’s mouth while the player can still move. Keep bubbles away from controls and objectives. Let visible actions tell the story before adding exposition.
- Design for a 10-year-old learning English. Show one action per beat, in short, concrete words. Put lore on a separate optional beat. Match the noun in the clue to the label on the thing the player taps.
- Make the math part of the task: count a real order, plan groups, or work out leftovers. Use large, easy-to-scan numbers on phones. For regular multiplication, keep both factors at least 3 and the product at least 12 (4 × 3 is the floor, even for practice); lean toward the 6–9 tables with upper multipliers such as 7 × 8 and 9 × 8. Use smaller factors only when they genuinely fit what is being counted, such as buckles per belt. Use visual feedback, not nearby graphics that simply reveal the answer. For combat, give an enemy family a recognizable table (e.g. rats 6s, crows 4s), with varied and usually higher multipliers. Give repeated fights meaningful arithmetic as well: practice carrying and borrowing where they fit, and keep the calculation tied to the strike, block, or other action. Preserve the mechanic and any intentional set-piece puzzle.
- From a fresh or resumed save, the next required action must remain obvious after closing or skipping any dialogue. Prefer a short persistent objective and a visually accurate pointer when position matters. Keep the exit, action buttons, speech, and hint from covering one another. Label optional detours as optional without spoiling them.
- Check that pressing the suggested action works and that success, failure, cancel, back and reload leave the player knowing what to do next. Never skip a required puzzle or gate just to simplify guidance.

## Verification and release

Choose the relevant procedure in [review passes](references/review-passes.md) for cutouts, performance, or progression. Inspect 393×852 Android portrait and a narrower 320×680 view. Use a fresh disposable hero and a representative old save, never the player's real save. Run focused tests and `npm test`; run `npm run verify:assets` and the cutout preview when applicable. For visuals, inspect actual screenshots and movement, not just tests or a concept. State what was and was not verified. Release only within the given authorization through a scoped Bitbucket PR, after inspecting the remote diff; test the live entry and report the exact build. Coordinate the existing independent +30-minute retest with Dot.
