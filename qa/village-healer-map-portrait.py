"""Verify the outdoor map and the indoor guide agree on one next action."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
CASES = (
    (0, 'Search the treatment table on the right.'),
    (2, 'Search the dark corner past the table.'),
    (6, 'Search the sickbed on the left.'),
    (7, 'Speak to Moth in the middle.'),
    (1, 'Search the treatment table on the right.'),
)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, base, w, h, mask, clue):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        save = dict(started=True, className='Fighter', hp=7, maxHp=7, xp=10, gold=12,
                    inventory={'lockpickTools': True}, horrorQuiet=True,
                    story=dict(healerDoorOpen=True, healerShades=mask))
        page.add_init_script(f"""if(!sessionStorage.healerMapOneClue){{
          sessionStorage.healerMapOneClue='1';
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
        }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        hint = page.locator('#message')
        expect(hint).to_have_text('Healer’s door is open. Use Village Map.')
        assert hint.bounding_box()['height'] <= 43
        page.locator('#village-map').tap(timeout=45000)
        objective = page.get_by_label('Current objective')
        expect(objective.locator('p').first).to_have_text(clue)
        expect(objective.locator('p').first).to_be_in_viewport()
        if directory := os.getenv('WM_HEALER_MAP_SHOTS'):
            if mask in (0, 2):
                page.screenshot(path=Path(directory) / f'map-{w}-{mask}.png')
        if mask == 0:
            objective.get_by_role('button', name='Follow road to Healer’s Cottage').tap()
            expect(hint).to_have_text('Tap Enter.', timeout=30000)
            page.reload(wait_until='domcontentloaded')
            expect(hint).to_have_text('Tap Enter.')
            door = page.locator('#interact')
            expect(door).to_have_text('Enter')
            if directory := os.getenv('WM_HEALER_MAP_SHOTS'):
                page.screenshot(path=Path(directory) / f'open-door-{w}.png')
            door.tap()
            page.wait_for_url('**/healer/**')
        else:
            page.goto(base + '/healer/', wait_until='domcontentloaded')
        expect(page.locator('#hint')).to_have_text(clue)
        saved = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
        assert saved['story']['healerShades'] == mask
        assert saved['inventory']['lockpickTools']
        assert (saved['hp'], saved['xp'], saved['gold']) == (7, 10, 12), saved
        assert not errors, errors
    print(f'PASS {w}×{h}, shades {mask}: {clue}', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_HEALER_MAP_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        for mask, text in CASES:
            check(browser, base, width, height, mask, text)
    browser.close()
