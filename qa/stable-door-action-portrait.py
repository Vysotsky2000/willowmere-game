"""A player at the west stable door can go inside without opening Paths."""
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


def check(browser, base, w, h, following):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True,
                             reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        save = {'started': True, 'className': 'Fighter', 'hp': 5, 'xp': 21, 'gold': 8,
                'inventory': {'millRootToken': True},
                'story': {'healerRescued': True, 'westHerd': {
                    'started': True, 'home': [], 'following': following, 'trained': False}}}
        draft = {'scene': 'stable', 'x': 285, 'y': 191, 'face': 'up'}
        page.add_init_script(f"""if(!sessionStorage.stableDoorTest){{
          sessionStorage.stableDoorTest='1';
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
          localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});
        }}""")
        page.goto(base + '/west-forest/', wait_until='domcontentloaded', timeout=45000)
        trail, go = page.locator('#trail'), page.locator('#go')
        expect(go).to_be_enabled(timeout=45000)
        expect(trail).to_have_attribute('data-scene', 'stable')
        clue = 'Lead your horses to their stalls.' if following else 'Take the west gate. Look for hoofprints.'
        expect(page.locator('#clue')).to_have_text(clue)
        if directory := os.getenv('WM_STABLE_DOOR_SHOTS'):
            page.screenshot(path=Path(directory) / f'stable-door-{w}.png')
        expect(go).to_have_text('Enter stable', timeout=2500)
        go.tap()
        expect(trail).to_have_attribute('data-scene', 'inside', timeout=45000)
        page.get_by_role('button', name='To yard', exact=True).tap()
        expect(go).to_have_text('Step outside', timeout=10000)
        go.tap()
        expect(trail).to_have_attribute('data-scene', 'stable')
        expect(go).to_have_text('Enter stable')
        expect(page.locator('#clue')).to_have_text(clue)
        # Move away on painted ground. The quest action takes precedence again.
        page.locator('#go').evaluate('b=>b.blur()')
        page.keyboard.down('ArrowDown')
        try:
            expect(go).to_have_text('Walk to Stable stalls' if following else 'Walk to West forest')
        finally:
            page.keyboard.up('ArrowDown')
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY) == save
        assert not errors, errors
    print(f'PASS {w}×{h}: direct doorway, room and yard, quest resumes without changing save.', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_STABLE_DOOR_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for width, height, following in ((393, 852, []), (320, 680, ['bracken'])):
        check(browser, base, width, height, following)
    browser.close()
