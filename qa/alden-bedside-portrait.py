"""Exercise Alden from the real village entry using disposable local character slots."""
import argparse
import json
import os
import re
from dataclasses import dataclass
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
KEY = "math-quest-willowmere-v3"
MUSIC = "willowmere-overworld-music-enabled-v1"


@dataclass(frozen=True)
class Stage:
    story: dict
    chapter: str
    objective: str
    intent: str
    reply: str
    future: str = ""


LIBRARY = {"tavernQuestComplete": True, "libraryVisited": True}
STAGES = {
    "tavern": Stage({}, "Lantern Tavern", "tavern", "I need to open the tavern",
                    "Pull the boards off the tavern door, or try your lockpicks on its iron lock.", "shelf|cabinet"),
    "page": Stage(LIBRARY, "House of Books", "open book", "I need the torn page",
                  "Look in the open book on the left table. Study the numbers on its pages.",
                  "shade|shelf|cabinet|librarian"),
    "library": Stage({**LIBRARY, "libraryPageRead": True}, "House of Books", "shelf",
                     "I need to face the Moon Shade",
                     "Walk past the tables and listen at the whispering shelf. The Moon Shade hides there.",
                     "cabinet|librarian"),
    "cabinet": Stage({**LIBRARY, "libraryPageRead": True, "libraryShadeDefeated": True},
                     "House of Books", "archive cabinet", "I need to open the archive cabinet",
                     "Look for the brass lock in the back right corner. Choose Pick the lock.",
                     "librarian|root map|torren"),
    "out-of-order": Stage({"tavernQuestComplete": True, "libraryCabinetOpen": True}, "House of Books",
                          "librarian", "I need to face the Librarian",
                          "Go back to the open cabinet. The Librarian waits inside.", "worn shield|torren"),
    "legacy-win": Stage({"tavernQuestComplete": True, "libraryWraithDefeated": True}, "House of Books",
                        "House of Books", "I need to return to the library",
                        "Step inside the House of Books again. Your fight there is over.", "worn shield|torren"),
    "partial-complete": Stage({"tavernQuestComplete": True, "libraryQuestComplete": True}, "Worn Shield",
                              "Worn Shield", "I need to open the Worn Shield",
                              "Look for boards across the shop door. You can pull them off with Strength.",
                              "shelf|cabinet|librarian|bellkeeper"),
    "raid": Stage({"tavernQuestComplete": True, "libraryQuestComplete": True, "shopDoorOpen": True},
                  "Worn Shield", "Face the raiders", "I need to face the raiders",
                  "The raiders have Torren. Go inside and face them.", "buckles|armour|Bellkeeper"),
    "ropes": Stage({"tavernQuestComplete": True, "libraryQuestComplete": True, "shopDoorOpen": True,
                    "forgeRescue": "ropes"}, "Worn Shield", "Untie Torren", "I need to untie Torren",
                   "Walk up to the forge and untie his ropes.", "buckles|armour|Bellkeeper"),
    "clock": Stage({"tavernQuestComplete": True, "libraryQuestComplete": True, "outfitterQuestComplete": True,
                    "cottageVisited": True, "cottageJournalRead": True}, "Bellkeeper", "clock",
                   "I need to fix the stopped clock",
                   "Count the knocks. Turn the hand to that number and set the catch.", "mirror|alchemist"),
    "finished": Stage({"tavernQuestComplete": True, "libraryQuestComplete": True, "outfitterQuestComplete": True,
                       "cottageComplete": True, "alchemistWorkshopComplete": True, "gardenRootsComplete": True,
                       "sluiceWardenDefeated": True},
                      "East Village", "East Village", "I want to follow the roots",
                      "Cross the stone bridge and walk past the Old Mill to East Village.",
                      "open the archive|fight the librarian"),
}


STAGES['east-after-bakery'] = Stage({**STAGES['finished'].story, 'eastVisited': True, 'eastBrinaHeard': True, 'eastBakeryLit': True},
                      'East Village', 'Oren’s cottage', 'I need to find the public well',
                      'Enter the Well workroom next to Oren’s cottage. Draw up the bucket.',
                      'third arch|guardian|sunrise')
STAGES['east-after-bell'] = Stage({**STAGES['east-after-bakery'].story, 'eastBellHeard': True},
                      'East Village', 'counterweights', 'I need to lift the well grate',
                      'In the Well workroom, arrange the weights hanging beside the public well.',
                      'third arch|guardian|sunrise')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(scope, name):
    return scope.get_by_role("button", name=name, exact=True)


def save(page):
    return page.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY)


def snapshot(page, folder, name):
    if folder:
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=folder / f"{name}.png", animations="disabled")


def assert_fit(page, element):
    """Short dialogue, choices and art must stay inside the current visual viewport."""
    expect(element).to_be_visible()
    bounds = element.bounding_box()
    size = page.viewport_size
    assert -1 <= bounds["x"] and bounds["x"] + bounds["width"] <= size["width"] + 1, bounds
    assert -1 <= bounds["y"] and bounds["y"] + bounds["height"] <= size["height"] + 1, bounds
    assert element.evaluate("e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1"), (
        element.text_content(), bounds)


def assert_dialog(page):
    panel = page.locator("#alden-bedside")
    expect(panel).to_be_visible()
    assert_fit(page, page.locator("#alden-line"))
    for action in panel.get_by_role("button").all():
        assert_fit(page, action)
    memory = panel.locator(".alden-memory")
    expect(memory).to_be_in_viewport()
    memory.evaluate("img => img.decode()")
    assert memory.get_attribute("alt")
    assert_fit(page, memory)
    assert_fit(page, panel)
    expect(page.locator(".wm-check-overlay")).not_to_be_visible()
    return panel


def world_ready(page):
    expect(page.locator("#world")).to_have_attribute("data-ready-ms", re.compile(r"\d+"), timeout=60000)


def seed_character(page, story):
    before = {"started": True, "className": "Fighter", "hp": 1, "maxHp": 6, "xp": 9, "gold": 19,
              "level": 2, "weapon": 0, "armor": 0, "lossCount": 3, "horrorQuiet": True,
              "story": {"healerRescued": True, "healerDoorOpen": True, "healerShades": 7,
                        "healerCatFreed": True, "healerBarricadeRemoved": True, "healerInnerLockOpened": True,
                        "candlegrinSeen": True, **story},
              "inventory": {"lockpickTools": True, "healerCottageMap": True},
              "villagePosition": {"x": 1472, "y": 646, "face": "up"}}
    # Only install the save once. A fresh context owns every test visit and navigation.
    page.add_init_script(f"""if (!sessionStorage.aldenQA) {{
        sessionStorage.aldenQA='1';
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{KEY}',{json.dumps(json.dumps(before))});
        localStorage.setItem('{KEY}-slot-2','{{"started":true,"gold":81}}');
        localStorage.setItem('{MUSIC}','0');
        localStorage.setItem('willowmere-battle-music-enabled-v2','0');
        localStorage.setItem('willowmere-ambient-audio-v1','0');
    }}""")
    return before


def lose_at_the_mill(page, base, reload_result, shots, prefix):
    page.goto(base + "/village-2d/", wait_until="domcontentloaded")
    world_ready(page)
    page.locator("#interact").tap()
    page.get_by_role("button", name=re.compile(r"^Call to the stranger")).tap()
    button(page, "Stand your ground").tap()
    expect(page).to_have_url(re.compile(r"/combat/\?villageEncounter=candlegrin"))
    question = page.locator("#combat-question .question")
    expect(question).to_be_visible()
    a, product = map(int, re.findall(r"\d+", question.inner_text()))
    answers = page.locator("[data-combat-answer]").all()
    next(b for b in answers if int(b.inner_text()) != product // a).tap()
    wake = button(page, "Wake at the healer’s house")
    expect(wake).to_be_visible()
    snapshot(page, shots, prefix + "-defeat")
    # Close/reload at the result in one case. Do not touch the wake token.
    if reload_result:
        page.reload(wait_until="domcontentloaded")
    else:
        wake.tap()
    expect(page).to_have_url(re.compile(r"/healer/"))


def open_current_intent(page, panel, stage):
    first = panel.get_by_role("button").first
    expect(first).to_have_text(stage.intent)
    expect(first).to_have_attribute("data-alden-intent", "")
    prior = save(page)
    first.tap()
    assert_dialog(page)
    spoken = page.locator("#alden-line")
    expect(spoken).to_have_text(stage.reply)
    assert spoken.inner_text() not in page.locator("#hint").inner_text()
    assert not re.search(stage.future, panel.inner_text(), re.I)
    if stage.intent == "I want to follow the roots":
        expect(panel.locator(".alden-memory")).to_have_attribute("src", "/east-village/art/blackwater-row.svg")
    assert save(page) == prior, "Asking for the campaign clue changed the active save"


def check_wake_and_reopen(page, before, stage, shots, prefix):
    talk = page.locator("#interact")
    expect(talk).to_have_text("Talk to Alden")
    expect(page.locator("#alden-bedside")).not_to_be_visible()
    expect(page.locator("#dialog-shade")).not_to_be_visible()
    hint = page.locator("#hint")
    expect(hint).to_contain_text(re.compile(stage.objective, re.I))
    cot_x, cot_y = map(int, page.locator("#scene").get_attribute("data-hero").split(","))
    assert abs(cot_x - 340) <= 90 and abs(cot_y - 418) <= 110, (cot_x, cot_y)
    assert_fit(page, hint)
    assert_fit(page, talk)
    assert_fit(page, page.locator("#leave"))
    fallen = save(page)
    assert fallen["hp"] == fallen["maxHp"] == 6 and fallen["lossCount"] == 4
    assert fallen["xp"] == 9 and 17 <= fallen["gold"] <= 18
    assert all(fallen["story"].get(k) == v for k, v in before["story"].items())
    assert all(fallen["inventory"].get(k) == v for k, v in before["inventory"].items())
    expect(page.locator("#battle-music-button")).to_have_attribute("aria-pressed", "false")
    snapshot(page, shots, prefix + "-wake")

    # Ignore the invitation and reload the actual room. The first wake is consumed.
    page.reload(wait_until="domcontentloaded")
    expect(talk).to_have_text("Talk to Alden")
    expect(page.locator("#alden-bedside")).not_to_be_visible()
    expect(hint).to_contain_text(re.compile(stage.objective, re.I))
    expect(page.locator("#note")).not_to_contain_text(re.compile("wake|awake", re.I))
    talk.tap()
    panel = assert_dialog(page)
    expect(panel.get_by_role("button").first).to_have_text(stage.intent)
    assert not re.search(stage.future, hint.inner_text() + " " + panel.inner_text(), re.I)
    snapshot(page, shots, prefix + "-hello")
    open_current_intent(page, panel, stage)
    snapshot(page, shots, prefix + "-objective")
    page.keyboard.press("Escape")
    expect(panel).not_to_be_visible()
    expect(hint).to_contain_text(re.compile(stage.objective, re.I))
    expect(talk).to_be_focused()
    return fallen


def ask_about_the_night(page, shots, prefix):
    page.locator("#interact").tap()
    panel = assert_dialog(page)
    button(panel, "Ask about the village").tap()
    assert_dialog(page)
    # An ordinary question and its follow-up need neither a die nor a loading wait.
    button(panel, "When did night begin?").tap()
    assert_dialog(page)
    expect(page.locator("#alden-line")).to_contain_text("bell rang")
    snapshot(page, shots, prefix + "-bell")
    button(panel, "Did the sun come up?").tap()
    assert_dialog(page)
    expect(page.locator("#alden-line")).to_contain_text("birds")
    button(panel, "More questions").tap()
    return panel


def check_diplomacy(page, panel, fallen, stage, success, shots, prefix):
    button(panel, "Your secret · Diplomacy").tap()
    assert_dialog(page)
    snapshot(page, shots, prefix + "-diplomacy")
    button(panel, "2 blankets").tap()
    assert_dialog(page)
    after_wrong = save(page)
    assert after_wrong["xp"] == fallen["xp"]
    assert not after_wrong["story"].get("aldenTrustAttemptLevel")
    assert not after_wrong["story"].get("aldenTrusted")
    expect(panel.locator(".alden-objective")).to_contain_text("still cold")
    # Make the genuine local d20 reproducible. All input and persistence use the game.
    page.evaluate("""n => {
      window.qaRestoreRandom = Math.random;
      document.querySelector('#alden-bedside').addEventListener('click', () => {
        window.qaAnswerAt = performance.now();
        new MutationObserver((_, observer) => {
          window.qaRollMs = performance.now() - window.qaAnswerAt;
          observer.disconnect();
        }).observe(document.querySelector('#alden-line'), {childList: true});
      }, {once: true, capture: true});
      Math.random = () => n;
    }""", .999 if success else .001)
    button(panel, "1 blanket").tap()
    page.evaluate("Math.random = window.qaRestoreRandom")
    assert_dialog(page)
    page.wait_for_function("typeof qaRollMs === 'number'")
    assert page.evaluate('qaRollMs < 950')
    snapshot(page, shots, prefix + ("-secret" if success else "-fallback"))
    measured = page.evaluate("Math.round(qaRollMs)")
    score = panel.locator(".alden-objective")
    roll_details = page.locator('.wm-die-receipt details')
    expect(roll_details.locator('p')).to_be_hidden()
    roll_details.locator('summary').tap()
    expect(roll_details.locator('p')).to_contain_text(f"= {22 if success else 3} / DC 12")
    roll_details.locator('summary').tap()
    if success:
        expect(page.locator("#alden-line")).to_contain_text("closed eye")
        button(panel, "Who made the mark?").tap()
        assert_dialog(page)
        expect(page.locator("#alden-line")).to_contain_text("cloak")
    else:
        expect(page.locator("#alden-line")).to_contain_text("Thank you")
        expect(score).to_contain_text("next level")
        open_current_intent(page, panel, stage)
    button(panel, "Goodbye").tap()
    expect(panel).not_to_be_visible()
    page.locator("#interact").tap()
    button(panel, "Ask about the village").tap()
    button(panel, "The mark on the door" if success else "Your secret · Diplomacy").tap()
    assert_dialog(page)
    if success:
        expect(page.locator("#alden-line")).to_contain_text("closed eye")
    else:
        expect(score).to_contain_text("gain a level")
    button(panel, "Goodbye").tap()
    final = save(page)
    assert final["story"]["aldenTrustAttemptLevel"] == 2
    assert bool(final["story"].get("aldenTrusted")) == success
    assert final["xp"] == fallen["xp"] + (3 if success else 0)
    assert final["inventory"] == fallen["inventory"]
    expected_story = {**fallen["story"], "aldenTrustAttemptLevel": 2}
    if success:
        expected_story["aldenTrusted"] = True
    assert final["story"] == expected_story
    assert final["hp"] == fallen["hp"] and final["gold"] == fallen["gold"]
    assert page.evaluate("!WillowmereBattleMusic.status().enabled")
    return final, measured


def leave_and_resume(page, base, chapter, final):
    page.locator("#leave").tap()
    expect(page).to_have_url(base + "/village-2d/")
    world_ready(page)
    assert_cottage_door(page)
    page.reload(wait_until="domcontentloaded")
    world_ready(page)
    assert_cottage_door(page)
    page.locator("#village-map").tap()
    expect(page.get_by_label("Current objective")).to_contain_text(chapter)
    assert page.evaluate("k => JSON.parse(localStorage.getItem(k + '-slot-2')).gold", KEY) == 81
    assert save(page)["xp"] == final["xp"] and save(page)["story"] == final["story"]


def assert_cottage_door(page):
    page.wait_for_function("""() => {
        const coords = document.querySelector('#world').dataset.hero?.split(',').map(Number);
        return coords && Math.hypot(coords[0] - 438, coords[1] - 563) < 22;
    }""")
    expect(page.locator("#message")).not_to_contain_text("escape safely")


def play(page, base, case, width, shots):
    stage = STAGES[case]
    before = seed_character(page, stage.story)
    prefix = f"{width}-{case}"
    lose_at_the_mill(page, base, case == "clock" and width == 320, shots, prefix)
    fallen = check_wake_and_reopen(page, before, stage, shots, prefix)
    final = fallen
    if case in ("tavern", "library", "clock"):
        panel = ask_about_the_night(page, shots, prefix)
        success = case != "library"
        final, measured = check_diplomacy(page, panel, fallen, stage, success, shots, prefix)
        print(f"  Diplomacy {'success' if success else 'fail'} in {measured} ms")
    assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches") == (width == 320)
    leave_and_resume(page, base, stage.chapter, final)
    print(f"  {stage.chapter}: {stage.intent} → {stage.reply}")



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--width", type=int, choices=[393, 320])
    parser.add_argument("--stage", choices=STAGES)
    parser.add_argument("--shots", type=Path)
    options = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        base = os.getenv("WM_ALDEN_URL", f"http://127.0.0.1:{host.server_port}").rstrip("/")
        launch = dict(executable_path=os.getenv("WM_CHROME"))
        if trust := os.getenv("WM_TRUST_HOME"):
            launch.update(proxy={"server": os.environ["HTTPS_PROXY"]}, env={**os.environ, "HOME": trust})
        browser = pw.chromium.launch(**launch)
        for width, height in ((393, 852), (320, 680)):
            if options.width and options.width != width:
                continue
            for stage in [options.stage] if options.stage else STAGES:
                with browser.new_context(viewport={"width": width, "height": height},
                                         is_mobile=True, has_touch=True,
                                         reduced_motion="reduce" if width == 320 else "no-preference") as ctx:
                    page = ctx.new_page()
                    errors = []
                    page.on("pageerror", lambda exc: errors.append(str(exc)))
                    page.set_default_timeout(10000)
                    try:
                        play(page, base, stage, width, options.shots)
                        assert not errors, errors
                    except Exception:
                        snapshot(page, options.shots, f"{width}-{stage}-failed")
                        print(page.url, page.locator("body").inner_text()[-1800:], flush=True)
                        raise
                print(f"PASS {width}×{height} {stage}", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
