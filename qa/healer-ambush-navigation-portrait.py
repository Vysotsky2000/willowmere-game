"""A failed navigation should allow tapping Inspect to retry the same ambush."""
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

with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv("WM_URL", f"http://127.0.0.1:{host.server_port}").rstrip("/")
    options = dict(executable_path=os.getenv("WM_CHROME"))
    if trust := os.getenv("WM_TRUST_HOME"):
        options.update(proxy={"server": os.environ["HTTPS_PROXY"]}, env={**os.environ, "HOME": trust})
    browser = pw.chromium.launch(**options)
    for width, height, automatic in ((393, 852, True), (320, 680, False)):
        ctx = browser.new_context(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        seed = {"started": True, "story": {"healerLockFailures": 2, "healerLockAmbush": "pending"},
                "inventory": {"lockpickTools": True, "healerCottageMap": True},
                "xp": 0, "hp": 6, "maxHp": 6, "level": 1, "horrorQuiet": True,
                "villagePosition": {"x": 438, "y": 563, "face": "up"}}
        page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
            sessionStorage.wmSeeded=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}""")
        path = "**/combat/?villageEncounter=rat&healerAmbush=1"
        blocked = []
        def cancel(route):
            blocked.append(route.request.url)
            route.fulfill(status=204)
        page.route(path, cancel)
        url = base + "/village-2d/" + ("" if automatic else "?battle-return=1")
        if before := os.getenv("WM_NAV_BASELINE"):
            page.route(url, lambda route: route.fulfill(path=before, content_type="text/html"))
        page.goto(url, wait_until="domcontentloaded", timeout=60000)
        door = page.locator("#interact")
        if not automatic:
            expect(door).to_be_visible(timeout=25000)
            door.tap()
        expect(page.locator("body")).to_have_class(re.compile("encountering"), timeout=25000)
        expect(door).to_be_visible(timeout=12000)
        expect(page.locator("#note")).to_have_text("The fight didn’t open. Tap Inspect to try again.")
        assert blocked and "/village-2d/" in page.url
        s = page.evaluate("k=>JSON.parse(localStorage.getItem(k))", KEY)
        assert s["story"]["healerLockAmbush"] == "pending" and s["story"]["healerLockFailures"] == 2
        page.unroute(path, cancel)
        door.tap()
        page.wait_for_url("**/combat/?villageEncounter=rat&healerAmbush=1", timeout=25000)
        expect(page.locator("[data-combat-answer]:enabled").first).to_be_visible(timeout=20000)
        assert not errors, errors
        print(f"PASS {width}×{height}: failed navigation returns Inspect; retry opens same ambush", flush=True)
        ctx.close()
    browser.close()
