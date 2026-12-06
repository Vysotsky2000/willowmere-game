# Regular battle shields: implementation and verification

## Revision and scope

This change started from Bitbucket `main` at commit
`052f8f513fa77651434099ccff5877b7fc070dcb` and is being prepared on
`feature/regular-battle-shields-20261130`.

The integration base selected for handoff is
`99b58ef066a2ea553377e013f36ac01678cfd947`, the newer `main` from pull request
#341. That update arrived during QA and adds a post-mill stable cue and its
regression test. The final integration preserves both. All three verification
commands recorded below passed after rebasing onto this newer base.

The implementation changes the actual Willowmere shop, shared inventory, and
combat pages. It extends the existing Bellwraith math-block prompt rather than
introducing a separate battle system. The branch is intended for review and
integration; this record does not claim that it has been merged or deployed.

The exact commit for review is supplied with the branch or pull request at
handoff, outside this file.

## Implemented behavior

Torren sells a wooden shield for 12 gold in the first section of the Worn
Shield catalogue. It is available without completing the rack repairs. The
purchase button says “Buy & equip,” and the shield uses the same ownership and
equipment rules as the rest of the shop. Pack → Gear shows a Shield slot first,
including before a shield has been purchased. An equipped shield has a direct
Remove button. Removing it retains ownership and permits re-equipping without
another payment. The explanation is “Equip to block attacks with math.”

The shared `hasEquippedShield(save)` check requires both ownership and an
equipped shield. It reads the supported saved equipment fields without
rewriting old saves. Existing weapons, armour, accessories, quest state, and
other possessions are retained.

Eligible ordinary road and forest fights select their shield opportunity once,
using a 50 percent chance at the start of the fight. Selection does not create
an extra attack. In a selected fight, the first suitable attack that would
already occur opens the shared block prompt, and the opportunity is consumed
at most once. A fight can therefore finish without a prompt if the enemies
never get an incoming attack. The first tutorial fight, authored encounters,
and bosses are excluded from this ordinary selection rule.

A correct answer cancels the pending hit. A wrong answer or timeout applies
that original hit once, with its original damage rules. Regular shield blocks
do not advance the Bellbreaker badge. The Bellwraith and its Badge Book replay
retain their self-contained shield behavior and do not require purchased gear.

Timed blocks and dodges ask the player to subtract one digit from a two-digit
number without borrowing. The countdown uses the existing 7-, 8-, or 11-second
window for the equipped shield and incoming attack. It pauses when the tab is
hidden. Switching to untimed keeps the same question and answer choices.
Drawing the block question preserves the normal strike sequence. Rat-pack
practice, target selection, lane movement, and the identity of the attacking
rat remain part of the existing pack battle flow.

The new painted wood-and-iron shield cutout is reused in the shop, Pack, and
Dressing Room. The Dressing Room places it over the hero’s free left forearm,
in front of the glove. Combat uses the established painted shield poses from
the original hero atlas; an unequipped hero uses the new shieldless atlas.
A successful shield block shows impact and recoil. An impact sound is wired
into the implementation, but browser audio was not
auditioned during this review. Shared inventory resource URLs have been
refreshed on every live route so the new equipment slot and helper load
consistently.

## Automated verification

The final post-rebase `npm test` run passed **471 of 471 tests across 134 live
test files**, with zero failed, cancelled, skipped, or todo tests in the
selected live suite. This run includes the newer main branch’s post-mill
stable-cue regression assertions.
The existing test runner intentionally excluded three archived Pixi preview
files whose generated preview artifacts are not shipped in the Pages source:

- `tests/check-release.mjs`
- `tests/gpu-bootstrap-runtime.test.mjs`
- `tests/pixi-cancellation.test.mjs`

Both `npm run verify:assets` and `npm run preview:cutouts` passed after the
rebase, each reporting **247 images, 128 reviewed cutouts, and zero problems**.
The preview command also regenerated the checkerboard contact sheet. The
separate art record is
`qa/cutout-audits/regular-shields-art.md`.

Relevant regression coverage includes:

| Test file | Coverage |
| --- | --- |
| `tests/regular-shields.test.mjs` | Eligibility, one selection and opportunity per fight, no invented retaliation, correct/wrong/timeout outcomes, exact original-hit resolution, untimed mode, background pause and resume, stale battle callbacks, tutorial exclusions, family arithmetic, rat-pack targeting and attacker recoil, Bellwraith and replay exceptions, and shieldless ordinary defense. |
| `tests/legacy-encounters.test.mjs` | The actual shared prompt’s answer buttons, single resolution, timer pause while hidden, untimed mode, and stale-state handling. |
| `tests/inventory-equipment.test.mjs` | Affordable stock, ownership versus equipment, equip/remove/reload, old gear preservation, invalid or unowned shield references, and the shared inventory routes. |
| `tests/shop-stock-icons.test.mjs` | Matching shop and Pack artwork, readable small silhouettes, and real transparent alpha. |
| `tests/dressing-room.test.mjs` | Every catalogue item, including the new shield, resolves to valid portrait artwork and an in-bounds placement. |

The thumbnail test inspects the unchanged embedded raster bytes of the shield
SVG. The canvas test renderer does not paint embedded WebP data images inside
SVG wrappers, including the existing forge shield. The browser review checks
the actual SVG wrapper in the game; the test does not substitute another
image or remove the alpha check.

## Browser setup and completed route checks

The browser review uses the actual game in portrait-sized iframe viewports of
**393 × 852** and **320 × 680**. These are browser layout checks, not a claim of
testing on a physical Android phone. The review uses disposable copies of a
representative old save, a tutorial fixture, and ordinary route controls. It
does not use Test Kit or override the random encounter selection. Independent
fixtures keep the health, coin, and badge checks separate.

### Shopping, gear, and the portrait

| Viewport | Action and observation | Result |
| --- | --- | --- |
| 393 × 852 | Bought and equipped the wooden shield through Torren for 12 gold, then used Pack’s Remove and Equip controls. | Existing gear was retained. Equipment changes were usable through the real shop and Pack route. |
| 320 × 680 | Opened Torren’s shop with a fresh old-save fixture containing 42 gold and pressed “Buy & equip” for 12 gold. | The purse changed to 30 gold. The stone sword, cracked leather armour, and patched boots remained. The shield, price, explanation, and purchase control were visible and usable. |
| 320 × 680 | Opened Pack → Gear and removed the shield. | Only the shield equipment fields were deleted. Shield ownership and the other gear were retained. |
| 320 × 680 | Viewed the equipped shield in the Dressing Room. | The painted wood-and-iron shield fitted naturally over the free hand and forearm. |

### Regular fights and the tutorial

| Viewport | Action and observation | Result |
| --- | --- | --- |
| 393 × 852 | Owned the shield but removed it. A wrong attack changed health from 12 to 11, and a full rat fight was completed. | No shield prompt appeared while unequipped. |
| 320 × 680 | Entered a regular rat fight while owning the shield but leaving it unequipped. The fight was not selected for a block; a wrong attack changed health from 12 to 11. | No shield prompt or raised shield appeared. |
| 393 × 852, completed at 320 × 680 | Used Village Map → Track rat packs. Made a free practice mistake, selected the Runner in the far lane, stepped near, and reached a real incoming attack. | Practice and target/lane rules remained intact. The pending attack offered the sixes question `6 × 7`. |
| 393 × 852 | Switched that rat-pack block to untimed mode, waited longer than the normal 11 seconds, and answered 42. | The prompt remained available, and the correct answer caused no health loss. |
| 320 × 680 | Continued the same pack, including a later wrong attack, and finished the fight. | The later hit did not produce a second shield prompt. Pack targeting remained usable at the narrower size. |
| 320 × 680 | Completed an equipped forest-hound fight that was not selected for a shield opportunity. | The entire fight finished without a shield prompt. |
| 320 × 680 | Allowed a selected hound block to time out. | Health changed from 12 to 11, applying one original hit. |
| 320 × 680 | Answered another selected hound block incorrectly. Borrowing questions observed during hound checks included `80 − 36` and `71 − 35`. | Health changed from 11 to 10 for the wrong block, applying one original hit. |
| 393 × 852 | Answered a timed rat block, `6 × 8`, with 48. | The attack was blocked; health stayed at 7. The Bellbreaker block counter remained zero. |
| Portrait tutorial route | Entered the first tutorial fight with `roamWins` equal to zero and a shield equipped. Took a wrong-answer incoming hit, then won the entire fight. | The fight was not selected for an ordinary shield opportunity, and no shield prompt appeared. |
| 393 × 852 and 320 × 680 | After the tutorial, reached a selected regular road-rat block asking `6 × 7`. Switched between untimed and timed mode and captured the same real prompt at both portrait sizes, then answered 42. | Health stayed at 12. The question, timer, answer controls, enemy, and shield remained readable at both sizes. The Bellbreaker block counter remained zero. |

A narrow-screen header adjustment separates the music control from the enemy
header at 320 pixels. The corrected layout was included in the final portrait
review.

### Authored Bellwraith fight and permanent replay

| Viewport or route | Action and observation | Result |
| --- | --- | --- |
| 320 × 680, Bellkeeper’s Cottage | Used Examine blue handbell → Confront. The fight’s source was the cottage, with a shield owned but unequipped. | The authored fight opened through its normal route and retained its original behavior. |
| 320 × 680, Bellwraith fight | Encountered the original 11-second “Raise your shield” prompt on incoming attacks 1 and 4 and answered successfully. Later blocks were deliberately missed, and the boss was completed. | Successful blocks preserved health. The original cottage quest return appeared after victory. Bellbreaker progress stood at two of three successful blocks. |
| Village Hero → Badge Book | Opened the echo and answered correctly with the shield still unequipped. | The third successful block earned Bellbreaker, and the replay button remained available after earning it. |
| 393 × 852, replay after earning Bellbreaker | Replayed the echo in untimed mode and answered correctly. | The replay still worked. Health, gold, and experience remained at 6, 34, and 30 respectively; badge progress stayed capped at three blocks. |
| 320 × 680, replay after earning Bellbreaker | Replayed the echo in timed mode and answered incorrectly. | The replay still worked without changing health, gold, or experience. Badge progress remained capped at three blocks. |

### Background pause: verified scope

Automated tests exercise the real shared prompt’s hidden/resume behavior and
confirm that the timer preserves the pending hit while the page is hidden.
An attempted browser check using another cloud-browser tab did not make the
game document report itself hidden. Consequently, actual browser backgrounding
and physical Android app suspension are **not yet verified manually**. The
cloud-tab check must not be presented as evidence of app-background behavior.

## Review evidence and completion

The browser route checks above are complete. Their remaining environment
limits are the absence of a physical-device run and the cloud browser’s
failure to report the game document hidden during the attempted background
check. Automated tests cover the actual prompt’s hidden/resume behavior.

Screenshots are retained under `/workspace/shared` as external review
evidence. They are not committed repository files:

| Screenshot basename | Evidence |
| --- | --- |
| `shields-shop-320.jpg` | Torren’s shield listing and purchase controls at the narrower size. |
| `shields-gear-320.jpg` | The shield in Pack → Gear. |
| `shields-dressing-320.jpg` | The shield fitted to the existing Dressing Room portrait. |
| `shields-unequipped-320.jpg` | The regular fight with shield ownership but no equipped shield. |
| `shields-bellwraith-320.jpg` | The original authored Bellwraith block. |
| `shields-replay-393.jpg` | The permanent Badge Book replay. |
| `shields-block-393.jpg` | The actual regular-rat block prompt at 393 × 852. |
| `shields-block-320.jpg` | The same regular-rat block prompt at 320 × 680. |

The requested handoff is the scoped branch or pull request and its exact
commit for the user to verify and integrate. The commit identifier belongs in
that handoff, so this record does not need to refer to the commit that contains
it.
