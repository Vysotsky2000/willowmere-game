"""Complete the inner lock and open Alden's door with one clear action."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(os.environ.get("WM_ROOT", str(Path(__file__).resolve().parents[1])))
KEY = "math-quest-willowmere-v3"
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
        ctx = browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,reduced_motion="reduce" if width==393 else "no-preference")
        page = ctx.new_page()
        page.set_default_timeout(12000)
        page.on("response", lambda r: os._exit(49) if r.status == 429 else None)
        seed = {"started":True,"story":{"healerDoorOpen":True,"healerShades":7,"healerCatFreed":True,
                 "healerBarricadeRemoved":True,"healerInnerLockOpened":False},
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
        pick = button("Pick the lock · Open Lock")
        pick.tap()
        if pick.is_visible():
            pick.tap()  # Normal-motion dialogue can finish typing on its first tap.
        check = page.locator(".wm-check-overlay")
        page.evaluate("()=>{window.savedRandom=Math.random;Math.random=()=>.999}")
        for question in check.locator("[data-q]").all():
            a, b = map(int, re.findall(r"\d+", question.inner_text()))
            question.tap()
            check.get_by_role("button", name=f"Answer {a*b}", exact=True).tap()
        page.evaluate("()=>{Math.random=window.savedRandom;delete window.savedRandom}")
        open_door = button("Open Alden’s door")
        expect(open_door).to_be_in_viewport()
        assert open_door.bounding_box()["height"] >= 44
        assert read()["story"]["healerInnerLockOpened"] and not read()["story"]["healerRescued"]
        open_door.tap()
        expect(page.locator("#alden-line")).to_contain_text("Her light is fading.")
        expect(page.locator(".alden-objective")).to_have_text("Find Mara at the Lantern Tavern.")
        assert read()["story"]["healerRescued"] and read()["xp"]==17
        expect(button("Back to village")).to_be_in_viewport()
        button("Keep exploring").tap()
        expect(touch).to_have_text("Talk to Alden")
        assert read()["xp"]==17
        ctx.close()
        print(f"PASS {width}×{height}: inner lock → one tap opens Alden’s door → real rescue reward and tavern clue.", flush=True)
    browser.close()
