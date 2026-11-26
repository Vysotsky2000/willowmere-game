"""Disposable mobile checks of the actual Healer's Cottage lock and result sheet."""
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
        ctx = browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,reduced_motion="reduce")
        page = ctx.new_page()
        page.set_default_timeout(12000)
        seed = {"started":True,"story":{},"inventory":{"lockpickTools":True,"healerCottageMap":True},
            "xp":0,"hp":6,"maxHp":6,"level":1,"horrorQuiet":True,"villagePosition":{"x":438,"y":563,"face":"up"}}
        page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
            sessionStorage.wmSeeded=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}""")
        def read():
            return page.evaluate("k=>JSON.parse(localStorage.getItem(k))",KEY)
        def button(name):
            return page.get_by_role("button",name=name,exact=True)
        page.goto(base+"/village-2d/",wait_until="domcontentloaded",timeout=65000)
        expect(page.locator("#world")).to_have_attribute("data-ready-ms",re.compile(r"\d+"),timeout=25000)
        page.locator("#interact").tap()
        def roll(test_random):
            button("Try the lock").tap()
            panel = page.locator(".wm-check-overlay")
            for q in panel.locator("[data-q]").all():
                a,b = map(int,re.findall(r"\d+",q.inner_text()))
                q.tap()
                panel.get_by_role("button",name=f"Answer {a*b}",exact=True).tap()
            page.evaluate("(n)=>{window.testRandom=Math.random;Math.random=()=>n}",test_random)
            panel.locator(".wm-roll-btn").tap()
            page.evaluate("()=>{Math.random=window.testRandom;delete window.testRandom}")
            panel.locator(".wm-continue").tap()
        def result(title,action,total):
            sheet = page.locator("#sheet-content")
            expect(sheet.get_by_role("heading",name=title,exact=True)).to_be_visible()
            next_action = button(action)
            details = sheet.locator("details")
            expect(next_action).to_be_in_viewport()
            expect(details.locator("p").first).not_to_be_visible()
            assert next_action.bounding_box()["y"] < details.bounding_box()["y"]
            if shots := os.getenv("WM_HEALER_SHOTS"):
                page.screenshot(path=f"{shots}-{width}-{total}.png")
            details.locator("summary").tap()
            expect(details.locator("p").first).to_contain_text(f"d20 {total}")
            details.locator("summary").tap()
            return next_action
        roll(0.001)
        assert read()["story"]["healerLockFailures"] == 1
        result("Still locked","Try the lock again",1).tap()
        roll(0.999)
        assert read()["story"]["healerDoorOpen"] is True
        assert "healerLockFailures" not in read()["story"]
        result("Lock opened","Enter the healer’s house",20).tap()
        expect(page).to_have_url(re.compile(r"/healer/\?build="))
        assert read()["xp"]==6
        ctx.close()
        print(f"PASS {width}×{height}: real miss and retry, next action before optional roll details, successful unlock and real cottage entry.")
    browser.close()
