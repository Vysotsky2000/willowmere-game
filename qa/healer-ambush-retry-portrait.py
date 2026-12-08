"""Touch-test both real lock misses, the Forest Rat, and retry after reload."""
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
        page.set_default_timeout(18000)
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
            page.evaluate("(n)=>{window.testRandom=Math.random;Math.random=()=>n}",test_random)
            for q in panel.locator("[data-q]").all():
                a,b = map(int,re.findall(r"\d+",q.inner_text()))
                q.tap()
                panel.get_by_role("button",name=f"Answer {a*b}",exact=True).tap()
            page.evaluate("()=>{Math.random=window.testRandom;delete window.testRandom}")
        def result(title,total):
            receipt = page.locator(".wm-die-receipt")
            expect(receipt.locator("strong")).to_have_text(title)
            expect(page.locator("[data-wm-door-roll]")).to_contain_text("Roll details")
            details = receipt.locator("details")
            expect(details.locator("p")).not_to_be_visible()
            if shots := os.getenv("WM_HEALER_SHOTS"):
                page.screenshot(path=f"{shots}-{width}-{total}.png")
            details.locator("summary").tap()
            expect(details.locator("p")).to_contain_text(f"Die {total} ·")
            details.locator("summary").tap()
            return button("Enter the healer’s house" if title=="Lock opens" else "Try the lock again")
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        roll(0.001)
        result("Still locked",1).tap()
        roll(0.001)
        page.wait_for_url("**/combat/?villageEncounter=rat&healerAmbush=1",timeout=35000)
        assert read()["story"]["healerLockFailures"]==2
        assert read()["story"]["healerLockAmbush"]=="pending"
        finish=page.locator('[data-action="end-battle"]').first
        for _ in range(18):
            finish.or_(page.locator('[data-combat-answer]:enabled').first).wait_for(timeout=16000)
            if finish.is_visible():break
            q=page.locator('#combat-question .question').inner_text()
            a,op,b=re.search(r"(\d+)\s*([×+−-])\s*(\d+)",q).groups()
            a,b=int(a),int(b)
            answer=a*b if op=="×" else a+b if op=="+" else a-b
            page.locator(f'[data-combat-answer="{answer}"]:enabled').tap()
        expect(finish).to_be_visible()
        assert read()["story"]["healerLockAmbush"]=="spent"
        finish.tap()
        page.wait_for_url("**/village-2d/",timeout=35000)
        expect(page.locator("#world")).to_have_attribute("data-ready-ms",re.compile(r"\d+"),timeout=25000)
        door=page.locator("#interact")
        expect(door).to_have_text('Inspect the Healer’s Cottage door')
        expect(door).to_be_in_viewport()
        message=page.locator("#message")
        expect(message).to_have_text("Tap Inspect the Healer’s Cottage door to try the lock again.")
        page.reload(wait_until="domcontentloaded",timeout=65000)
        expect(door).to_have_text('Inspect the Healer’s Cottage door')
        expect(door).to_be_in_viewport()
        expect(message).to_have_text("Tap Inspect the Healer’s Cottage door to try the lock again.")
        if shots:=os.getenv("WM_HEALER_SHOTS"):
            page.screenshot(path=f"{shots}-{width}-retry.png")
        door.tap()
        roll(0.999)
        result("Lock opens",20).tap()
        expect(page).to_have_url(re.compile(r"/healer/\?build="))
        assert read()["story"]["healerLockAmbush"]=="spent"
        assert read()["story"]["healerDoorOpen"]
        assert not errors,errors
        ctx.close()
        print(f"PASS {width}×{height}: two real misses, one battle, clear return/reload clue, retry and real cottage entry.",flush=True)
    browser.close()
