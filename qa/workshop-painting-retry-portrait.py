"""Recover from a failed cold workshop painting without changing the hero's save."""
import json
import os
import re
from functools import partial
from itertools import product
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FLAGS = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
         'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete')
STATE = dict(started=True, xp=14, gold=17, story=dict.fromkeys(FLAGS, True),
             inventory={'gardenSurveySketch': True})

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def copyfile(self, source, output):
        try: super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError): pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    base = os.getenv('WM_WORKSHOP_RETRY_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    browser = pw.chromium.launch(**launch)
    for (w, h), failed in product(((393, 852), (320, 680)), ('painting', 'door')):
        with browser.new_context(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True) as ctx:
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.add_init_script(f"""if (!sessionStorage.seeded) {{
                sessionStorage.seeded=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(STATE))});
            }}""")
            replacement = 'scene-raster/00.b64' if failed == 'painting' else 'chase-door-leaves.svg'
            cached = 'chase-door-leaves.svg' if failed == 'painting' else 'scene-raster.json'
            attempts, other_requests = [], []
            page.on('request', lambda request: other_requests.append(request.url) if request.url.split('?')[0].endswith('/' + cached) else None)
            def reject(route):
                attempts.append(route.request.url)
                if len(attempts) <= 2: route.abort('failed')
                else: route.continue_()
            page.route(re.compile('/alchemist-workshop/' + re.escape(replacement) + r'(?:\?|$)'), reject)
            page.goto(base + '/alchemist-workshop/', wait_until='domcontentloaded')
            retry = page.get_by_role('button', name='Retry workshop')
            hint = page.locator('#hint')
            scene = page.locator('#scene')
            for nth in (1, 2):
                expect(retry).to_be_visible(timeout=25000)
                expect(hint).to_contain_text(re.compile('retry|again',re.I))
                expect(page.locator('#leave')).to_be_enabled()
                expect(scene).not_to_have_attribute('data-hero', re.compile(r'\d+,\d+'))
                assert len(attempts) == nth
                box = retry.bounding_box()
                assert box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= w
                if prefix := os.getenv('WM_WORKSHOP_RETRY_SHOT'):
                    page.screenshot(path=f'{prefix}-{w}-retry.png', timeout=4000)
                retry.tap()
            expect(retry).to_be_hidden()
            expect(scene).to_have_attribute('data-hero', re.compile(r'\d+,\d+'), timeout=25000)
            expect(page.get_by_role('button',name='View survey sketch')).to_be_visible()
            assert len(attempts) == 3 and len(other_requests) == 1 and not errors, (attempts, other_requests, errors)
            if prefix := os.getenv('WM_WORKSHOP_RETRY_SHOT'):
                page.screenshot(path=f'{prefix}-{w}-ready.png')
            page.locator('#leave').tap()
            expect(page).to_have_url(base + '/village-2d/', timeout=25000)
            stored = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
            assert all(stored[key] == STATE[key] for key in ('story','inventory','xp','gold')), stored
            print(f'PASS {w}: two {failed} failures, retry keeps other artwork and restores workshop and garden clue, Village exit preserves save.', flush=True)
    browser.close()
