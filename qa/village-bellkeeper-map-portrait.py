"""Verify the outdoor map and Bellkeeper’s Cottage give the same next action."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FLAGS = ('cottageJournalRead', 'cottageClockSet', 'cottageMirrorHeard', 'cottageBellTuned', 'cottageShadeDefeated')
CASES = (
    (0, 'Read the journal on the workbench.'),
    (1, 'Examine the stopped clock.'),
    (2, 'Lift the mirror cloth.'),
    (3, 'Examine the blue handbell by the door.'),
    (4, 'Ring the blue handbell again.'),
    (5, 'Talk to Ilya Thorn.'),
)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, base, w, h, stage, clue):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        save = dict(started=True, className='Fighter', hp=7, maxHp=7, xp=10, gold=12,
                    inventory={'lockpickTools': True}, horrorQuiet=True,
                    story=dict(healerRescued=True, tavernQuestComplete=True, libraryQuestComplete=True,
                               outfitterQuestComplete=True, cottageVisited=True,
                               **dict.fromkeys(FLAGS[:stage], True)))
        page.add_init_script(f"""if(!sessionStorage.bellkeeperMapOneClue){{
          sessionStorage.bellkeeperMapOneClue='1';
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
        }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        page.locator('#village-map').tap(timeout=45000)
        objective = page.get_by_label('Current objective')
        expect(objective.locator('p').first).to_have_text(clue)
        expect(objective.locator('p').first).to_be_in_viewport()
        if directory := os.getenv('WM_BELLKEEPER_MAP_SHOTS'):
            if stage in (4, 5):
                page.screenshot(path=Path(directory) / f'map-{w}-{stage}.png')
        page.goto(base + '/forest-cottage/', wait_until='domcontentloaded')
        expect(page.locator('#hint')).to_have_text(clue)
        saved = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
        assert all(bool(saved['story'].get(flag)) == (i < stage) for i, flag in enumerate(FLAGS))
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
    base = os.getenv('WM_BELLKEEPER_MAP_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        for stage, text in CASES:
            check(browser, base, width, height, stage, text)
    browser.close()
