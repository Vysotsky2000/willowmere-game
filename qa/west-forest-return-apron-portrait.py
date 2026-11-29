"""Walk a real phone-size joystick along both edges of the West Forest exit."""
import json
import os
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


def check(browser, base, width, height, y):
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as ctx:
        page, errors = ctx.new_page(), []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        save = {'started': True, 'className': 'Fighter', 'hp': 5, 'gold': 7,
                'inventory': {'riverPerch': True}, 'story': {'westHerd': {
                    'started': True, 'home': [], 'following': ['bracken'], 'trained': False}}}
        draft = {'scene': 'forest', 'x': 1509, 'y': y, 'face': 'right'}
        page.add_init_script(f"""if(!sessionStorage.exitApron){{
            sessionStorage.exitApron='1';
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
            localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});
        }}""")
        page.goto(base + '/west-forest/', wait_until='domcontentloaded', timeout=45000)
        trail, stick = page.locator('#trail'), page.locator('#stick')
        expect(page.locator('#go')).to_be_enabled(timeout=45000)
        expect(trail).to_have_attribute('data-feet', f'1509,{y}')
        expect(trail).to_have_attribute('data-scene', 'forest')
        if directory := os.getenv('WM_WEST_APRON_SHOTS'):
            page.screenshot(path=Path(directory) / f'west-return-{width}.png')
        cdp = ctx.new_cdp_session(page)
        def move(horizontal, destination):
            bounds = stick.bounding_box()
            point = {'x': bounds['x'] + bounds['width'] * .5 + horizontal * 34,
                     'y': bounds['y'] + bounds['height'] * .5}
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [point]})
            try:
                expect(trail).to_have_attribute('data-scene', destination, timeout=7000)
            finally:
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        move(1, 'stable')
        expect(page.locator('#clue')).to_have_text('Lead your horses to their stalls.')
        move(-1, 'forest')
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY) == save
        assert not errors, errors
        print(f'PASS {width}×{height}, y={y}: thumbstick forest exit, yard, reverse crossing, save unchanged.', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_WEST_APRON_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for width, height, y in ((393, 852, 458), (320, 680, 494)):
        check(browser, base, width, height, y)
    browser.close()
