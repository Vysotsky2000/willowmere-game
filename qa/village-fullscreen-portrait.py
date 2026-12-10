"""Real browser Fullscreen API smoke check, without changing gameplay or saves."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
seed = {'started': True, 'horrorQuiet': True,
        'villagePosition': {'x': 1270, 'y': 591, 'face': 'up'},
        'inventory': {'riverPerch': True}, 'hp': 4, 'maxHp': 4}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    firefox = os.getenv('WM_ENGINE') == 'firefox'
    options = {} if firefox else dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = (pw.firefox if firefox else pw.chromium).launch(**options)
    for width, height in ((393, 852), (320, 680)):
        context = browser.new_context(viewport={'width': width, 'height': height},
                                      is_mobile=not firefox, has_touch=True, reduced_motion='reduce')
        page = context.new_page()
        page.add_init_script(f'''if(!sessionStorage.wmFullSeed){{
            sessionStorage.wmFullSeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}''')
        page.goto(base + '/village-2d/' + os.getenv('WM_QUERY', ''), wait_until='domcontentloaded', timeout=65000)
        fullscreen = page.get_by_role('button', name='Full screen', exact=True)
        map_button = page.locator('#village-map')
        expect(map_button).to_be_enabled(timeout=35000)
        expect(fullscreen).to_be_in_viewport()
        full_box = fullscreen.bounding_box()
        music_box = page.locator('#music-toggle').bounding_box()
        title_box = page.locator('.hud .title').bounding_box()
        assert full_box['width'] >= 44 and full_box['height'] >= 44
        assert full_box['x'] >= music_box['x'] + music_box['width']
        assert music_box['x'] >= title_box['x'] + title_box['width']
        if shots := os.getenv('WM_FULL_SHOTS'):
            page.screenshot(path=f'{shots}-{width}.png')

        def toggle(control):
            control.click() if firefox else control.tap()

        toggle(fullscreen)
        expect(fullscreen).to_have_attribute('aria-pressed', 'true')
        assert page.evaluate('document.fullscreenElement === document.documentElement')
        toggle(map_button)
        route = page.get_by_role('button', name='Find fishing spot', exact=True)
        expect(route).to_be_in_viewport()
        toggle(route)
        fish = page.get_by_role('button', name='Fish from the riverbank', exact=True)
        expect(fish).to_be_visible(timeout=15000)
        expect(page.locator('#message')).to_have_text('Riverbank: Fish, Swim or Dive.')
        toggle(fish)
        expect(page.locator('.fish-scene .fish-bubble')).to_have_count(6)
        assert page.evaluate('document.fullscreenElement === document.documentElement')
        toggle(page.locator('#sheet-close'))
        toggle(fullscreen)
        expect(fullscreen).to_have_attribute('aria-pressed', 'false')
        assert page.evaluate('document.fullscreenElement === null')
        toggle(fullscreen)
        expect(fullscreen).to_have_attribute('aria-pressed', 'true')
        page.evaluate('document.exitFullscreen()')
        expect(fullscreen).to_have_attribute('aria-pressed', 'false')
        page.reload(wait_until='domcontentloaded')
        expect(fish).to_be_visible(timeout=15000)
        expect(page.locator('#message')).to_have_text('Riverbank: Fish, Swim or Dive.')
        data = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
        assert data['inventory']['riverPerch'] and data['hp'] == 4
        context.close()
        print(f'PASS {browser.browser_type.name} {width}×{height}: fullscreen enter/exit, map and Fish usable, no HP or inventory changes.')
    browser.close()
