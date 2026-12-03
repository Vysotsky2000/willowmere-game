"""Disposable mobile checks of Alden's handoff to the Lantern Tavern."""
import json
from math import prod
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(os.environ.get("WM_ROOT", str(Path(__file__).resolve().parents[1])))
KEY = "math-quest-willowmere-v3"
def answer_for(expression):
    left, right = expression.split(" = ")
    if "?" in left:
        return int(right) // int(left.replace("?", "").replace("×", "").strip())
    terms = re.split(r" ([+−]) ", left)
    def product(term):
        return prod(map(int, term.split(" × ")))
    result = product(terms[0])
    for operator, term in zip(terms[1::2], terms[2::2]):
        result += product(term) * (1 if operator == "+" else -1)
    return result


def win_encounter(page):
    end = page.get_by_role("button", name="Continue the adventure", exact=True)
    question = page.locator("#combat-question .question")
    for _ in range(24):
        question.or_(end).first.wait_for()
        if end.is_visible():
            end.tap()
            for _ in range(5):
                outcome = page.wait_for_function(
                    "()=>location.pathname==='/village-2d/'?'village':"
                    "document.querySelector('[data-training-choice]')?'level':false"
                ).json_value()
                if outcome == "village":
                    return
                page.locator("[data-training-choice]").first.tap()
            raise AssertionError("Could not return after level-up training")
        previous = question.element_handle()
        choose = page.locator("[data-combat-answer]").filter(
            has_text=re.compile(rf"^{answer_for(question.inner_text())}$")
        )
        choose.tap()
        page.wait_for_function(
            "old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')", arg=previous)
    raise AssertionError("The road encounter did not finish")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    base = os.getenv("WM_URL",f"http://127.0.0.1:{host.server_port}").rstrip("/")
    options = dict(executable_path=os.getenv("WM_CHROME"))
    if trust := os.getenv("WM_TRUST_HOME"):
        options.update(proxy={"server":os.environ["HTTPS_PROXY"]},env={**os.environ,"HOME":trust})
    browser = pw.chromium.launch(**options)
    for width,height in ((393,852),(320,680)):
        ctx = browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,reduced_motion="reduce")
        page = ctx.new_page()
        page.set_default_timeout(12000)
        seed = {"started":True,"story":{"healerDoorOpen":True,"healerShades":7,"healerCatFreed":True,
                 "healerBarricadeRemoved":True,"healerInnerLockOpened":True},
                "inventory":{"lockpickTools":True,"healerCottageMap":True},"xp":5,"hp":4,"maxHp":6,
                "level":1,"horrorQuiet":True}
        page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
            sessionStorage.wmSeeded=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            sessionStorage.setItem('willowmere-healer-return',JSON.stringify({{x:786,y:366}}));
            sessionStorage.setItem('willowmere-healer-village-return',JSON.stringify({{x:438,y:563,at:Date.now()}}));
        }}""")
        def read():
            return page.evaluate("k=>JSON.parse(localStorage.getItem(k))",KEY)
        def button(name):
            return page.get_by_role("button",name=name,exact=True)
        page.goto(base+"/healer/",wait_until="domcontentloaded",timeout=65000)
        touch=page.locator("#interact")
        expect(touch).to_have_text("Inspect door",timeout=25000)
        touch.tap()
        expect(page.locator("#alden-line")).to_contain_text("Her light is fading.")
        expect(page.locator(".alden-objective")).to_have_text("Find Mara at the Lantern Tavern.")
        back=button("Back to village")
        expect(back).to_be_in_viewport()
        if shots := os.getenv("WM_ALDEN_SHOTS"):
            page.screenshot(path=f"{shots}-{width}.png")
        button("Keep exploring").tap()
        expect(page).to_have_url(base+"/healer/")
        assert read()["story"]["healerRescued"] and read()["xp"]==17
        expect(touch).to_have_text("Talk to Alden")
        touch.tap()
        expect(button("Let me rest")).to_be_visible()
        expect(button("Ask about the village")).to_be_visible()
        first = page.locator("#alden-bedside").get_by_role("button").first
        expect(first).to_have_text("I need to open the tavern")
        first.tap()
        expect(page.locator("#alden-line")).to_have_text(
            "Pull the boards off the tavern door, or try your lockpicks on its iron lock.")
        assert not read()["story"].get("tavernDoorOpen")
        back.tap()
        expect(page).to_have_url(base+"/village-2d/")
        world=page.locator("#world")
        expect(world).to_have_attribute("data-ready-ms",re.compile(r"\d+"),timeout=45000)
        page.locator("#village-map").tap()
        goal=page.get_by_label("Current objective")
        expect(goal).to_contain_text("Lantern Tavern")
        route=goal.get_by_role("button",name=re.compile(r"^Follow road to .*Lantern Tavern$"))
        route.tap()
        expect(page.locator("#message")).to_contain_text("Following the road")
        fights = 0
        for _ in range(8):
            result = page.wait_for_function("""()=>{
              if(location.pathname==='/combat/')return 'battle';
              const w=document.querySelector('#world')?.dataset, p=w?.hero?.split(',').map(Number);
              return w?.route==='0'&&p&&Math.hypot(p[0]-557,p[1]-308)<22?'door':false;
            }""",timeout=45000).json_value()
            if result == "door":
                break
            fights += 1
            win_encounter(page)
            resume = button("Resume to Lantern Tavern")
            expect(resume).to_be_in_viewport(timeout=30000)
            expect(page.locator("#world")).to_have_attribute("data-route", "0")
            resume.tap()
            expect(resume).to_be_hidden()
        else:
            raise AssertionError("Did not reach the Lantern Tavern after road battles")
        touch.tap()
        expect(page.get_by_role("heading",name=re.compile("Lantern Tavern"))).to_be_visible()
        expect(button("Pick the iron lock · Open Lock")).to_be_visible()
        assert (read()["xp"] >= 17 or read().get("level", 1) > 1) and not read()["story"].get("tavernDoorOpen")
        ctx.close()
        print(f"PASS {width}×{height}: rescue earns 12 XP once, stay and repeat the lead, real village exit and Map walk to Mara’s barred door after {fights} road fight(s).")
    browser.close()
