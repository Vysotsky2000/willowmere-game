"""Check the Worn Shield map before a taunt, after battle, and after rescue."""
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
    ('raid', {}, 'Face the raiders.'),
    ('old-repair', {'outfitterQuest':'active', 'outfitterStage':1}, 'Face the raiders.'),
    ('ropes', {'forgeRescue':'ropes'}, 'Untie Torren’s ropes.'),
    ('free', {'forgeRescue':'free', 'forgeVoices':7}, 'Talk to Torren.'),
    ('repair', {'forgeRescue':'free', 'outfitterQuest':'active', 'outfitterStage':1},
     'Inspect the old armour on the right.'),
)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, base, w, h, stage, flags, clue):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        save = dict(started=True, className='Fighter', hp=7, maxHp=7, xp=10, gold=12,
                    inventory={'lockpickTools': True}, horrorQuiet=True,
                    story=dict(healerRescued=True, tavernQuestComplete=True, libraryQuestComplete=True,
                               shopDoorOpen=True, torrenNightSeen=True, **flags))
        page.add_init_script(f"""if(!sessionStorage.wornMapOneClue){{
          sessionStorage.wornMapOneClue='1';
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
        }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        page.locator('#village-map').tap(timeout=45000)
        objective = page.get_by_label('Current objective')
        expect(objective.locator('p').first).to_have_text(clue)
        expect(objective.locator('p').first).to_be_in_viewport()
        if directory := os.getenv('WM_WORN_MAP_SHOTS'):
            if stage in ('raid', 'ropes'):
                page.screenshot(path=Path(directory) / f'map-{w}-{stage}.png')
        page.goto(base + '/shop/', wait_until='domcontentloaded')
        guide = page.locator('#repair-guide')
        if stage == 'ropes':
            expect(guide).to_have_text('Walk to Torren’s ropes')
            rope = page.get_by_role('button', name='Untie Torren’s ropes', exact=True)
            if not rope.is_visible():
                guide.tap()
            expect(rope).to_be_visible(timeout=12000)
        else:
            expect(guide).to_have_text(clue.rstrip('.') if stage in ('raid', 'old-repair') else clue)
        saved = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
        assert all(saved['story'].get(k) == v for k, v in flags.items()), saved
        assert saved['story'].get('forgeRescue') == flags.get('forgeRescue')
        assert saved['inventory']['lockpickTools']
        assert (saved['hp'], saved['xp'], saved['gold']) == (7, 10, 12), saved
        assert not errors, errors
    print(f'PASS {w}×{h}, stage {stage}: {clue}', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_WORN_MAP_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        for stage, flags, text in CASES:
            check(browser, base, width, height, stage, flags, text)
    browser.close()
