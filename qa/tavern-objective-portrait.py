"""Check the real Last Candle touch flow on disposable post-battle saves."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    url = base + '/tavern/' + os.getenv('WM_QUERY', '')
    options = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**options)
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
        page = ctx.new_page()
        page.set_default_timeout(12000)
        seed = {'started': True, 'xp': 20, 'gold': 0, 'tavernPosition': {'x': 455, 'y': 335},
                'story': {'healerRescued': True, 'tavernDoorOpen': True, 'tavernVisited': True,
                          'tavernRatScoutsDefeated': True, 'tavernRatsCleared': True}}
        page.add_init_script(f'''if(!sessionStorage.wmTavernSeed){{
            sessionStorage.wmTavernSeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}''')
        page.goto(url, wait_until='domcontentloaded', timeout=65000)
        hint = page.locator('#hint')
        marker = page.locator('#tavern-marker')
        interact = page.locator('#interact')

        def objective(text):
            expect(hint).to_have_text(text)
            expect(hint).to_be_in_viewport()
            expect(marker).to_be_in_viewport()
            h = hint.bounding_box()
            leave = page.locator('#leave').bounding_box()
            assert h['y'] >= leave['y'] + leave['height'], (h, leave)
            assert h['width'] <= width - 24
            if interact.is_visible():
                m, a = marker.bounding_box(), interact.bounding_box()
                assert m['y'] + m['height'] < a['y'], (m, a)

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

        objective('Search the cellar door at the back.')
        expect(interact).to_have_text('Search the cellar door')
        interact.tap()
        panel = page.locator('.wm-check-overlay')
        expect(panel).to_contain_text('Spot check')
        for q in panel.locator('[data-q]').all():
            a, b = map(int, re.findall(r'\d+', q.inner_text()))
            q.tap()
            panel.get_by_role('button', name=f'Answer {a*b}', exact=True).tap()
        page.evaluate('window.wmMathRandom=Math.random;Math.random=()=>.999')
        panel.locator('.wm-roll-btn').tap()
        page.evaluate('Math.random=window.wmMathRandom;delete window.wmMathRandom')
        panel.locator('.wm-continue').tap()
        button('Follow the silver trail').tap()
        objective('Inspect the candle on the middle table.')
        assert read()['xp'] == 24 and read()['story']['tavernClueRead']
        if shots := os.getenv('WM_TAVERN_OBJECTIVE_SHOTS'):
            page.screenshot(path=f'{shots}-{width}.png')

        # Re-enter from tidy staged positions for the remaining live interactions.
        page.evaluate("()=>{sessionStorage.setItem('willowmere-tavern-return',JSON.stringify({x:545,y:786}))}")
        page.reload(wait_until='domcontentloaded')
        expect(interact).to_have_text('Inspect the last candle')
        interact.tap()
        expect(button('Defend the last candle')).to_be_visible()
        expect(marker).not_to_be_visible()
        button('Not yet').tap()

        # Stage only the existing Moon Shade win flag, then exercise Mara's real handoff.
        page.evaluate("(key)=>{const s=JSON.parse(localStorage.getItem(key));sessionStorage.setItem('willowmere-tavern-return',JSON.stringify({x:646,y:515}));s.story.tavernShadeCleared=true;localStorage.setItem(key,JSON.stringify(s))}", KEY)
        page.reload(wait_until='domcontentloaded')
        objective('Speak to Mara.')
        expect(interact).to_have_text('Speak to Mara')
        interact.tap()
        expect(page.locator('#dialog-text')).to_have_text('Next: Read the open book in the House of Books.')
        button('Got it').tap()
        expect(hint).to_have_class('screen-reader-only')
        expect(marker).not_to_be_visible()
        assert read()['xp'] == 38 and read()['gold'] == 12
        ctx.close()
        print(f'PASS {width}×{height}: real cellar Spot, candle encounter prompt, Mara handoff; persistent cues clear once done.')
    browser.close()
