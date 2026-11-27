"""Torren displays comparable damage before any purchase."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


with ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_TORREN_DAMAGE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            page=ctx.new_page()
            saved=dict(started=True,horrorQuiet=True,gold=7,story=dict(shopDoorOpen=True,forgeRescue='free'))
            page.add_init_script(f"localStorage.setItem('{KEY}',{json.dumps(json.dumps(saved))});")
            page.goto(base+'/shop/',wait_until='domcontentloaded',timeout=30000)
            page.locator('#trade').tap(timeout=30000)
            for name,amount in (('Stone sword','½ heart'),('Copper sword','½ heart'),('Worn iron sword','¾ heart'),
                                ('Stone greatsword','¾ heart'),('Iron greatsword','1 heart')):
                row=page.locator('.gear').filter(has=page.get_by_text(name,exact=True))
                label=row.locator('.hit-value')
                expect(label).to_have_text(amount+' per hit')
                a,b=(x.bounding_box() for x in (label,row.get_by_role('button')))
                assert a['x']+a['width']<=b['x'] and b['x']+b['width']<=w
            expect(page.locator('.gear').filter(has=page.get_by_text('Iron greatsword',exact=True)).get_by_role('button',name='Repair first')).to_be_disabled()
            assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).gold',KEY)==7
            print(f'PASS {w}: five comparable damages before purchase, no gate or gold changes',flush=True)
    browser.close()
