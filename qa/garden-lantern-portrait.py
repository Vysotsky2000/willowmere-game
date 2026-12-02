"""Play the sketch road, lantern catches and optional path encounters on disposable saves."""

import json
import math
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
old = runpy.run_path(str(ROOT / "qa/garden-roots-portrait.py"))
button, save, key = old["button"], old["save"], old["KEY"]
shots = os.getenv("WM_GARDEN_SHOTS")


def shot(page, name):
    if shots:
        Path(shots).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=Path(shots) / f"{name}-{page.viewport_size['width']}.png")


def seed(page, cleared):
    story = dict.fromkeys((*old["CHAPTERS"], "alchemistWorkshopComplete"), True)
    inv = {"libraryRootMap": True, "gardenSurveySketch": True}
    if cleared:
        story["gardenRootsComplete"] = inv["millRootToken"] = True
    state = dict(
        started=True,
        level=8,
        hp=20,
        maxHp=20,
        gold=17,
        xp=0,
        roamWins=9,
        horrorQuiet=True,
        story=story,
        inventory=inv,
        villagePosition={"x": 1215, "y": 354, "face": "up"},
    )
    page.add_init_script(
        "if(!sessionStorage.lanternFixture){sessionStorage.lanternFixture=1;"
        + "localStorage.setItem('willowmere-selected-character-v1','1');"
        + f"localStorage.setItem({json.dumps(key)},{json.dumps(json.dumps(state))});}}"
    )


def sketch_road(p, base):
    p.goto(base + "/alchemist-workshop/")
    button(p, "View survey sketch").tap()
    button(p, "Go to Garrick’s Cottage").tap()
    for _ in range(7):
        step = p.wait_for_function(
            "()=>document.querySelector('.garden-visit')?'garden':location.pathname==='/combat/'?'battle':false",
            timeout=65000,
        ).json_value()
        if step == "garden":
            break
        old["finish_road_encounter"](p)
        button(p, "Resume to Garrick’s Cottage").tap()
    button(p, "Enter beneath the garden").tap()
    expect(p.locator("#hint")).to_have_text("Tap the copper ring.", timeout=20000)


def point(el):
    b = el.bounding_box()
    return (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)


def touch(cdp, action, point=None):
    cdp.send(
        "Input.dispatchTouchEvent",
        dict(type=action, touchPoints=[dict(x=point[0], y=point[1])] if point else []),
    )


def catches(p, cdp, cleared):
    button(p, "Light the moth lantern").tap()
    field = p.locator(".moth-field")
    expect(field).to_have_class(re.compile("demonstrating"))
    p.wait_for_timeout(1200)
    first = p.get_by_role("button", name="Moth 44", exact=True)
    pos = point(first)
    touch(cdp, "touchStart", pos)
    p.wait_for_timeout(120)
    held = point(first)
    p.wait_for_timeout(320)
    assert math.dist(held, point(first)) < 1
    touch(cdp, "touchEnd")
    expect(p.locator(".moth-foot p")).to_contain_text("44 flutters away")
    expect(p.locator(".moth-count")).to_have_text("0 / 1")
    for r, targets in enumerate(([42], [56, 64], [49, 42, 56])):
        for i, value in enumerate(targets):
            el = button(p, "Moth " + str(value))
            target = point(el)
            if i == 0:
                origin = point(field.locator(".hand-lantern"))
                touch(cdp, "touchStart", origin)
                touch(cdp, "touchMove", ((origin[0] + target[0]) / 2, (origin[1] + target[1]) / 2))
                touch(cdp, "touchMove", target)
                touch(cdp, "touchEnd")
            else:
                p.touchscreen.tap(*target)
            if r == 0 or (r == 1 and i == 1):
                expect(p.locator(".moth-round")).to_have_text("Round " + str(r + 2) + " of 3")
            else:
                expect(el).to_have_count(0, timeout=5000)
            if r == 1 and i == 1:
                shot(p, "Garrick-Moth-Lantern")
    expect(p.locator(".willow-cage i")).to_have_count(6)
    if not cleared:
        shot(p, "Garrick-Moth-Handoff")
    if cleared:
        p.locator(".moth-next").tap()
        expect(p.locator("#mill-rubbing")).to_be_visible()
        return
    button(p, "Water the roots").tap()
    expect(p.locator("#root-equation")).to_have_text("4 × 5 − 3 = ?")
    button(p, "17 drops").tap()
    button(p, "See the rubbing").tap()
    expect(p.locator("#mill-rubbing")).to_be_visible()
    button(p, "Keep exploring").tap()
    p.reload()
    expect(p.locator("#find-mill")).to_be_visible()


def walk(p, cdp, x, y):
    for _ in range(25):
        if "/combat/" in p.url:
            return
        hx, hy = map(float, p.locator("#scene").get_attribute("data-hero").split(","))
        d = math.hypot(x - hx, y - hy)
        if d < 14:
            return
        cx, cy = point(p.locator("#joystick"))
        touch(cdp, "touchStart", (cx, cy))
        touch(cdp, "touchMove", (cx + 42 * (x - hx) / d, cy + 42 * (y - hy) / d))
        p.wait_for_timeout(min(380, max(70, d / 166 * 1000 - 35)))
        touch(cdp, "touchEnd")
    raise AssertionError(("Could not reach path", x, y))


def fight(p, cdp, x, y, foe):
    for _ in range(4):
        walk(p, cdp, x, y)
        if "/combat/" in p.url:
            break
        walk(p, cdp, 512, 760)
    expect(p.locator("#enemy-name")).to_have_text(foe.upper())
    q = p.locator("#combat-question .question")
    expect(q).to_be_visible()
    p.wait_for_function("MQ.BattleArt.images[MQ.battle.id]?.naturalWidth>0")
    p.wait_for_timeout(1100)
    if foe == "Seedglass Spider":
        caption = p.locator(".pod-web figcaption")
        expect(caption).to_be_visible()
        music = p.locator("#battle-music-button").bounding_box()
        labels = caption.bounding_box()
        assert (
            music["y"] + music["height"] <= labels["y"]
            or music["x"] >= labels["x"] + labels["width"]
            or music["x"] + music["width"] <= labels["x"]
        )
    shot(p, foe.replace(" ", "-"))
    before = save(p)
    for _ in range(20):
        if button(p, "Continue the adventure").is_visible():
            break
        expr = q.inner_text()
        a, op, b = re.search(r"(\d+)\s*([×−])\s*(\d+)", expr).groups()
        a, b = int(a), int(b)
        if foe == "Briar Husk":
            assert op == "−" and a % 10 < b % 10
        else:
            assert p.locator(".pod-web use").count() == a * b
        old_q = q.element_handle()
        button(p, str(a * b if op == "×" else a - b)).tap()
        p.wait_for_function(
            "el=>!el.isConnected||!!document.querySelector('[data-action=\"end-battle\"]')", arg=old_q
        )
    expect(p.get_by_label("Battle rewards")).to_be_visible()
    won = save(p)
    assert won["gold"] == before["gold"] + 4 and won["xp"] >= before["xp"] + 13
    button(p, "Continue the adventure").tap()
    p.wait_for_url("**/garden-roots/")
    p.wait_for_function('document.querySelector("#scene").dataset.hero')
    return won


if __name__ == "__main__":
    with (
        ThreadingHTTPServer(("127.0.0.1", 0), partial(old["Quiet"], directory=str(ROOT))) as host,
        sync_playwright() as pw,
    ):
        Thread(target=host.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{host.server_port}"
        browser = pw.chromium.launch(executable_path=os.getenv("WM_CHROME"), args=["--disable-gpu"])
        for w, h in ((393, 852), (320, 680)):
            for cleared in (False, True):
                with browser.new_context(
                    viewport=dict(width=w, height=h),
                    is_mobile=True,
                    has_touch=True,
                    reduced_motion="reduce" if w == 320 else "no-preference",
                ) as ctx:
                    p = ctx.new_page()
                    p.set_default_timeout(12000)
                    errors = set()
                    p.on("pageerror", lambda e: errors.add(str(e)))
                    seed(p, cleared)
                    cdp = ctx.new_cdp_session(p)
                    try:
                        if cleared:
                            p.goto(base + "/garden-roots/")
                            expect(p.locator("#find-mill")).to_be_visible()
                        else:
                            sketch_road(p, base)
                        before = save(p)
                        catches(p, cdp, cleared)
                        print(w, "catches", cleared, flush=True)
                        if cleared:
                            after = save(p)
                            assert all(
                                before.get(k) == after.get(k)
                                for k in ("story", "inventory", "gold", "xp")
                            )
                        else:
                            fight(p, cdp, 317, 930, "Briar Husk")
                            fight(p, cdp, 716, 1080, "Seedglass Spider")
                        button(p, "Find the Old Mill").filter(visible=True).last.tap()
                        expect(p.get_by_label("Current objective")).to_contain_text(
                            "Take the stairs under the waterwheel."
                        )
                        assert not errors, errors
                    except Exception:
                        print(p.url, p.locator("body").inner_text()[:1300], errors, flush=True)
                        shot(p, "failure")
                        raise
                    print(
                        "PASS",
                        w,
                        h,
                        "cleared" if cleared else "arrival, encounters, Old Mill",
                        flush=True,
                    )
