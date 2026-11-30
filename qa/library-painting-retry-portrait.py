"""Retry a missing library painting without losing the return from the shelf fight."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

KEY = 'math-quest-willowmere-v3'
ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, out):
        try:
            super().copyfile(source, out)
        except (BrokenPipeError, ConnectionResetError):
            pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_LIBRARY_RETRY_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    for w, h, returned in ((393, 852, False), (320, 680, True)):
        with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                                 has_touch=True, reduced_motion='reduce') as ctx:
            page = ctx.new_page()
            errors, requests = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            state = {'started': True, 'hp': 4, 'xp': 9, 'gold': 12,
                     'story': {'tavernQuestComplete': True, 'libraryVisited': returned,
                               'libraryPageRead': returned, 'libraryShadeDefeated': returned}}
            page.add_init_script(f"""if (!sessionStorage.libraryRetrySeed) {{
              sessionStorage.libraryRetrySeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
              if ({str(returned).lower()}) {{
                sessionStorage.setItem('willowmere-library-return',JSON.stringify({{x:510,y:610,at:Date.now()}}));
                sessionStorage.setItem('willowmere-library-foe','library-shelf');
              }}
            }}""")

            def reject(route):
                requests.append(route.request.url)
                if len(requests) <= 2:
                    route.abort('failed')
                else:
                    route.continue_()

            page.route(re.compile(r'/house-books/library-interior-v1\.webp(?:\?|$)'), reject)
            page.goto(base+'/house-books/', wait_until='domcontentloaded')
            retry = page.get_by_role('button', name='Retry library')
            hint, scene = page.locator('#hint'), page.locator('#scene')
            village = page.get_by_role('button', name='↶ Village')
            for attempt in (1, 2):
                expect(retry).to_be_visible(timeout=6500)
                expect(hint).to_be_visible()
                expect(hint).to_contain_text('Library art didn’t load.')
                expect(scene).not_to_have_attribute('data-hero', re.compile(r'\d+,\d+'))
                assert len(requests) == attempt and village.is_visible()
                assert retry.bounding_box()['height'] >= 44
                assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY) == state
                if out := os.getenv('WM_LIBRARY_RETRY_SHOTS'):
                    page.screenshot(path=Path(out)/f'{w}-retry.png')
                retry.tap()
            expect(retry).to_be_hidden()
            expect(scene).to_have_attribute('data-hero', '510,610' if returned else '512,1276')
            # The first-visit dialog also asks for the same art as its portrait.
            assert len(set(requests[:3])) == 3 and all("?retry=" in url for url in requests[1:3]), requests
            if returned:
                expect(hint).to_have_text('Open the archive cabinet at the back right.')
                expect(page.get_by_role('button', name='Walk to the archive cabinet')).to_be_visible()
                assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY) == state
            else:
                expect(page.get_by_role('button', name='Explore the reading hall')).to_be_visible()
                after = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
                assert after['story']['libraryVisited'] and after['xp'] == state['xp']
                page.get_by_role('button', name='Explore the reading hall').tap()
                expect(hint).to_have_text('Read the open book on the left table.')
                expect(page.get_by_role('button', name='Walk to the open book')).to_be_visible()
            if out := os.getenv('WM_LIBRARY_RETRY_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-ready.png')
            village.tap()
            expect(page).to_have_url(base+'/village-2d/', timeout=20000)
            assert not errors, errors
            print(f'PASS {w}: library retry preserved the entry or post-fight clue and exit.', flush=True)
    browser.close()
