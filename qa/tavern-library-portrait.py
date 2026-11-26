"""Follow the real tavern-to-library handoff on a disposable portrait save."""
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
    options = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**options)
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                                  has_touch=True, reduced_motion='reduce')
        page = ctx.new_page()
        page.set_default_timeout(12000)
        seed = {'started': True, 'xp': 24, 'gold': 0, 'horrorQuiet': True, 'tavernPosition': {'x': 646, 'y': 515},
                'villagePosition': {'x': 557, 'y': 308, 'face': 'down'},
                'story': {'healerRescued': True, 'tavernDoorOpen': True, 'tavernVisited': True,
                          'tavernRatScoutsDefeated': True, 'tavernRatsCleared': True,
                          'tavernClueRead': True, 'tavernShadeCleared': True}}
        page.add_init_script(f'''if(!sessionStorage.wmLibrarySeed){{
            sessionStorage.wmLibrarySeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}''')

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

        page.goto(base + '/tavern/', wait_until='domcontentloaded', timeout=65000)
        interact = page.locator('#interact')
        expect(interact).to_have_text('Speak to Mara')
        interact.tap()
        expect(page.locator('#dialog-text')).to_have_text('Next: Read the open book in the House of Books.')
        button('Got it').tap()
        page.locator('#leave').tap()
        expect(page).to_have_url(base + '/village-2d/')
        map_button = page.locator('#village-map')
        expect(map_button).to_be_enabled(timeout=45000)
        map_button.tap()
        goal = page.get_by_label('Current objective')
        expect(goal).to_contain_text('House of Books')
        goal.get_by_role('button', name=re.compile(r'^Follow road to .*House of Books$')).tap()
        expect(page.locator('#message')).to_contain_text('Following the road')
        page.wait_for_function('''()=>{const p=document.querySelector('#world')?.dataset.hero?.split(',').map(Number);
                                  return p&&Math.hypot(p[0]-923,p[1]-296)<22}''', timeout=35000)
        interact.tap()
        expect(page).to_have_url(re.compile(r'/house-books/'))
        expect(page.locator('#dialog-text')).to_have_text('Read the open book on the left table. One page is missing.')
        button('Explore the reading hall').tap()
        hint = page.locator('#hint')
        marker = page.locator('#chronicle-marker')
        expect(hint).to_have_text('Read the open book on the left table.')
        expect(hint).to_be_in_viewport()
        expect(marker).to_be_in_viewport()
        assert hint.bounding_box()['y'] >= page.locator('#leave').bounding_box()['y'] + 45

        def walk(x, y):
            cam = page.locator('#scene').get_attribute('data-hero')
            cx, cy = map(int, cam.split(','))
            zoom = .84
            cx = max(width / (2 * zoom), min(1024 - width / (2 * zoom), cx))
            cy = max(height / (2 * zoom), min(1536 - height / (2 * zoom), cy))
            page.touchscreen.tap(width / 2 + (x - cx) * zoom, height / 2 + (y - cy) * zoom)
            page.wait_for_function('''([x,y])=>{const p=document.querySelector('#scene').dataset.hero.split(',').map(Number);
                                      return Math.hypot(p[0]-x,p[1]-y)<10}''', arg=[x, y], timeout=14000)

        if shots := os.getenv('WM_LIBRARY_SHOTS'):
            page.screenshot(path=f'{shots}-{width}.png')
        walk(514, 1065)
        walk(489, 861)
        expect(interact).to_have_text('Examine the open chronicle')
        interact.tap()
        expect(marker).not_to_be_visible()
        expect(button('Study the numbers')).to_be_visible()
        assert read()['xp'] == 38 and not read()['story'].get('libraryPageRead')
        button('Study the numbers').tap()
        panel = page.locator('.wm-check-overlay')
        a, b = map(int, re.findall(r'\d+', panel.locator('.wm-quick-equation').inner_text()))
        page.evaluate('window.wmLibraryRandom=Math.random;Math.random=()=>.999')
        panel.get_by_role('button', name=str(a*b), exact=True).tap()
        page.evaluate('Math.random=window.wmLibraryRandom;delete window.wmLibraryRandom')
        panel.locator('.wm-continue').tap()
        button('Follow the whisper').tap()
        expect(hint).to_have_class('screen-reader-only')
        expect(marker).not_to_be_visible()
        assert read()['xp'] == 42 and read()['story']['libraryPageRead']
        ctx.close()
        print(f'PASS {width}×{height}: Mara’s handoff, physical Map route, first library clue and actual chronicle entry.')
    browser.close()
