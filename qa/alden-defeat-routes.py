"""Play Alden's indoor defeat handoff and nearby safe-return boundaries in Chromium."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = "math-quest-willowmere-v3"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def read(page):
    return page.evaluate("()=>WillowmereProfiles.readSlot(WillowmereProfiles.activeSlot())")


def button(page, label):
    return page.get_by_role("button", name=label, exact=True)


def shot(page, label):
    if folder := os.getenv("WM_ALDEN_ROUTE_SHOTS"):
        dest = Path(folder)
        dest.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(dest / f"{page.viewport_size['width']}-{label}.png"))


def enter(page, base, state=None, slot=1):
    if state is not None:
        key = KEY if slot == 1 else f"{KEY}-slot-{slot}"
        page.add_init_script(f"""if (!sessionStorage.routeFixture) {{
            sessionStorage.routeFixture = 1;
            localStorage.setItem('willowmere-selected-character-v1','{slot}');
            localStorage.setItem('{key}', {json.dumps(json.dumps(state))});
        }}""")
    page.goto(base + "/village-2d/", wait_until="domcontentloaded")


def ready(page):
    expect(page.locator("#world")).to_have_attribute("data-ready-ms", re.compile(r"\d+"), timeout=60000)


def miss_question(page):
    panel = page.locator("#combat-question")
    expect(panel.locator(".question")).to_be_visible()
    if panel.locator("#cn-src").is_visible():
        panel.locator("#cn-src").tap()
        panel.locator("#cn-feed").tap()
        return
    question = panel.locator(".question").inner_text()
    a, b = map(int, re.findall(r"\d+", question))
    correct = b // a if "?" in question.split("=")[0] else a * b
    for answer in panel.locator("[data-combat-answer]").all():
        if int(answer.inner_text()) != correct:
            answer.tap()
            return
    raise AssertionError(f"No wrong answer on {question!r}")


def lose(page):
    # Let each real enemy strike and its animation finish before the next answer.
    key = page.evaluate("()=>WillowmereProfiles.saveKey()")
    for _ in range(read(page)["hp"]):
        previous_hp = read(page)["hp"]
        old_question = page.locator("#combat-question .question").element_handle()
        miss_question(page)
        page.wait_for_function("([key,hp])=>JSON.parse(localStorage.getItem(key)).hp!==hp",
                               arg=[key, previous_hp])
        if page.locator("[data-action=end-battle]").first.is_visible():
            return
        if read(page)["hp"] == 0:
            expect(page.locator("[data-action=end-battle]").first).to_be_visible()
            return
        # The live fight regenerates the question nodes after a surviving hit.
        page.wait_for_function("node=>!node.isConnected || document.querySelector('[data-action=end-battle]')",
                               arg=old_question)
        if page.locator("[data-action=end-battle]").first.is_visible():
            return
    raise AssertionError("Encounter did not finish within the starting HP budget")


def outdoor_retreat(page, base):
    enter(page, base)
    button(page, "Create and play").first.tap()
    expect(page.locator("#sheet-shade")).to_be_hidden()
    ready(page)
    fresh = read(page)
    page.locator("#village-map").tap()
    button(page, "Find battles · Western lane").tap()
    expect(page).to_have_url(re.compile(r"/combat/\?villageEncounter="), timeout=90000)
    lose(page)
    expect(page.locator(".intro")).to_contain_text("DEFEAT · SAFE RETREAT")
    retreat = page.locator("[data-action=end-battle]")
    expect(retreat).to_have_count(1)
    expect(retreat).to_have_text("Return to the village")
    shot(page, "before-rescue-retreat")
    retreat.tap()
    ready(page)
    expect(page.locator("#world")).to_have_attribute("data-hero", "787,544")
    saved = read(page)
    assert saved["hp"] == 3 and saved["lossCount"] == 1
    assert fresh["xp"] == saved["xp"] and 1 <= fresh["gold"] - saved["gold"] <= 2
    assert not saved["story"]["healerRescued"] and not saved["inventory"]["lockpickTools"]
    print(f"PASS {page.viewport_size['width']} fresh hero, Western lane defeat, square retreat, 3/4 HP", flush=True)


def water_retries(page, base):
    seed = dict(started=True, xp=9, hp=1, maxHp=8, gold=6, lossCount=2,
                story=dict(healerRescued=True, riverDiveLearned=True),
                inventory=dict(lockpickTools=True, riverPerch=True),
                villagePosition=dict(x=1301, y=574, face="right"))
    enter(page, base, seed)
    ready(page)
    for wraith in (False, True):
        page.locator("#dive-button").tap()
        dive = page.get_by_role("dialog", name="Under the river")
        expect(dive).to_be_visible()
        if wraith:
            dive.get_by_role("button", name="Deep water · optional").tap()
            button(page, "Face the river wraith").tap()
            for _ in range(3):
                a, b = map(int,page.locator('.wraith-prompt b').inner_text().split(' × '))
                wrong = next(btn for btn in page.locator('.wraith-answers button').all() if int(btn.inner_text()) != a*b)
                wrong.tap()
            expect(page.get_by_role("heading", name="Back on the bank")).to_be_visible()
            shot(page, "wraith-air")
            button(page, "Keep exploring").tap()
        else:
            for _ in range(8):
                a, op, b = dive.locator(".wm-dive-question").inner_text().split()
                a, b = int(a), int(b)
                right = {"×": a*b, "+": a+b, "−": a-b}[op]
                wrong = next(x for x in dive.locator("[data-dive-answer]").all() if int(x.inner_text()) != right)
                wrong.tap()
                if dive.get_attribute("data-phase") == "drowned":
                    break
            expect(dive).to_have_attribute("data-phase", "drowned")
            shot(page, "dive-air")
            dive.get_by_role("button", name="Back to village").tap()
        expect(page.locator("#dive-button")).to_be_visible()
        expect(page.locator("#world")).to_have_attribute("data-hero", "1301,574")
        saved = read(page)
        for key in ("xp", "hp", "gold", "lossCount"):
            assert saved[key] == seed[key], (key, saved[key])
        assert saved["story"]["riverDiveLearned"] and saved["inventory"]["riverPerch"]
    print(f"PASS {page.viewport_size['width']} spent all air diving and against the River Wraith, same bank and 1/8 HP", flush=True)


def tavern_defeat(page, base):
    owes_level = page.viewport_size["width"] == 320
    seed = dict(started=True, className="Fighter", level=2, xp=130 if owes_level else 17, hp=1, maxHp=8,
                gold=10, weapon=0, armor=0, lossCount=3, horrorQuiet=True,
                story=dict(healerRescued=True, healerDoorOpen=True,
                           tavernDoorOpen=True, tavernVisited=True, tavernRatScoutsDefeated=True,
                           tavernRatsCleared=True, tavernClueRead=True),
                inventory=dict(lockpickTools=True, riverPerch=True),
                villagePosition=dict(x=557, y=308, face="up"),
                tavernPosition=dict(x=545, y=786, face="up"))
    slot = 3 if owes_level else 2
    other = json.dumps(dict(started=True, xp=48, hp=3, gold=79, story=dict(healerRescued=False)))
    page.add_init_script(f"""if (!sessionStorage.otherHeroSeed) {{
        sessionStorage.otherHeroSeed = 1;
        localStorage.setItem('{KEY}', {json.dumps(other)});
    }}""")
    enter(page, base, seed, slot)
    ready(page)
    previous = seed
    for visit in (1, 2):
        if visit == 2:
            page.locator("#village-map").tap()
            button(page.get_by_label("Current objective"), "Follow road to Lantern Tavern").tap()
            page.wait_for_function("""() => {
                const p = document.querySelector('#world').dataset.hero.split(',').map(Number);
                return Math.hypot(p[0]-557, p[1]-308) < 15;
            }""", timeout=60000)
        page.locator("#interact").tap()
        expect(page).to_have_url(re.compile(r"/tavern/"))
        expect(page.locator("#interact")).to_have_text("Inspect the last candle")
        page.locator("#interact").tap()
        button(page, "Defend the last candle").tap()
        expect(page).to_have_url(re.compile(r"/combat/\?villageEncounter=moonshade"))
        lose(page)
        expect(page.locator(".intro")).to_contain_text("DEFEAT · RESCUED")
        if owes_level and visit == 1:
            # A reload after the loss was saved must preserve the owed level and rescue.
            page.reload(wait_until="domcontentloaded")
            expect(page.get_by_role("heading", name="Level 3 Fighter")).to_be_visible()
            page.locator("[data-action=level-vitality]").tap()
        else:
            page.locator("[data-action=end-battle]").tap()
        expect(page).to_have_url(re.compile(r"/healer/"))
        talk = page.locator("#interact")
        expect(talk).to_have_text("Talk to Alden", timeout=25000)
        panel = page.locator("#alden-bedside")
        expect(panel).to_be_hidden()
        expect(page.locator("#dialog-shade")).to_be_hidden()
        assert page.evaluate("""() => ['willowmere-tavern-village-return', 'willowmere-tavern-return']
                                        .every(key => sessionStorage.getItem(key) === null)""")
        if visit == 1:
            if os.getenv("WM_ALDEN_ROUTE_SHOTS"):
                page.wait_for_function("()=>Number(getComputedStyle(document.querySelector('#note')).opacity) >= .99")
            shot(page, "tavern-defeat-bed")
            page.locator("#leave").tap()  # Skip the first offer.
        else:
            expect(page.locator("#hint")).to_contain_text(re.compile("candle", re.I))
            talk.tap()
            first = panel.get_by_role("button").first
            expect(first).to_contain_text(re.compile("candle|flame", re.I))
            first.tap()
            advice = page.locator("#alden-line")
            expect(advice).to_contain_text(re.compile("middle table", re.I))
            expect(advice).to_contain_text(re.compile("shade", re.I))
            expect(page.locator(".wm-check-overlay")).to_be_hidden()
            shot(page, "second-candle-defeat-advice")
            button(panel, "Back to village").tap()
        ready(page)
        expect(page.locator("#world")).to_have_attribute("data-hero", "438,563")
        page.reload(wait_until="domcontentloaded")
        ready(page)
        expect(page.locator("#world")).to_have_attribute("data-hero", "438,563")
        if visit == 1:
            shot(page, "tavern-defeat-exterior")
        saved = read(page)
        assert saved["hp"] == saved["maxHp"] and saved["lossCount"] == seed["lossCount"] + visit
        if owes_level:
            assert saved["level"] == 3 and saved["xp"] == 0 and saved["maxHp"] > 12
            assert not saved.get("pendingLevel")
        else:
            assert (saved["level"], saved["xp"], saved["maxHp"]) == (2, 17, 8)
        assert 1 <= previous["gold"] - saved["gold"] <= 2
        assert not saved["story"].get("tavernShadeCleared") and not saved["story"].get("tavernQuestComplete")
        assert all(saved["story"][flag] for flag in seed["story"])
        assert saved["inventory"]["riverPerch"]
        assert page.evaluate("()=>WillowmereProfiles.activeSlot()") == slot
        assert page.evaluate("key=>localStorage.getItem(key)", KEY) == other
        previous = saved
    print(f"PASS {page.viewport_size['width']} slot {slot}: two tavern candle defeats, skip, road back, "
          "bedside candle clue, correct exterior/reload, full HP, intact quest and untouched original hero", flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{host.server_port}"
        browser = pw.chromium.launch(executable_path=os.getenv("WM_CHROME"))
        for width, height in ((393, 852), (320, 680)):
            for route in (outdoor_retreat, water_retries, tavern_defeat):
                with browser.new_context(viewport={"width": width, "height": height},
                                         is_mobile=True, has_touch=True, reduced_motion="reduce") as context:
                    page = context.new_page()
                    page.set_default_timeout(15000)
                    route(page, base)
        browser.close()
