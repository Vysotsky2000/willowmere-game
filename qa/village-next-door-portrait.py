"""Keep the next main-story destination clear on returning to the village."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
import re

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FLAGS = ['healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
         'outfitterQuestComplete', 'cottageComplete',
         'alchemistWorkshopComplete', 'gardenRootsComplete']
MOVEMENT = 'Tap the path or drag the thumbstick to walk.'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def play(browser, base, width, height, completed, title, baseline, mill=None):
    with browser.new_context(viewport={'width': width, 'height': height},
                             has_touch=True, is_mobile=True) as ctx:
        page = ctx.new_page()
        errs = []
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        page.on('pageerror', lambda err: errs.append(str(err)))
        save = dict(started=True, hp=6, maxHp=6, horrorQuiet=True,
                    story=dict.fromkeys(FLAGS[:completed], True),
                    villagePosition=dict(x=787, y=544, face='left'))
        if mill in ('rubbing-earned','old-compass','defeated'):
            save['inventory'] = {'millRootToken': True}
        if mill in ('rubbing-earned', 'old-compass'):
            # This smoke check exercises arrival. Longer roads and interrupted fights have their own run.
            save['villagePosition'] = {'x': 1492, 'y': 659, 'face': 'left'}
        if mill == 'old-compass':
            save['story']['sisterCompass'] = True
        if mill == 'defeated':
            save['story']['sluiceWardenDefeated'] = True
        page.add_init_script(f"""if(!sessionStorage.wmClueSeed){{
            sessionStorage.wmClueSeed='1';
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
        }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=45000)
        expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'))
        hint = page.locator('#message')
        mill_copy = {
            'rubbing': 'Next: Garrick’s Cottage. Open Village Map.',
            'rubbing-earned': 'Next: Old Mill. Open Village Map.',
            'old-compass': 'Next: Old Mill. Open Village Map.',
            'defeated': 'Village Map → East Village.',
        }
        expected = f'Next: {title}. Open Village Map.' if title else mill_copy.get(mill, MOVEMENT)
        expect(hint).to_have_text(MOVEMENT if baseline else expected)
        if mill in mill_copy:
            assert hint.bounding_box()['height'] <= 43, (width, mill, hint.bounding_box())
            page.locator('#village-map').tap()
            objective = page.get_by_label('Current objective')
            if mill == 'rubbing':
                expect(objective).to_contain_text('Collect the Old Mill rubbing')
            elif mill == 'defeated':
                expect(objective).to_contain_text('The roots are carrying daylight into East Village.')
                expect(objective.get_by_role('button', name='Follow road to East Village')).to_be_visible()
            else:
                expect(objective.get_by_role('button', name='Follow road to the Old Mill')).to_be_visible()
            page.locator('#sheet-close').tap()
            expect(hint).to_have_text(MOVEMENT if baseline else expected)
            if shots := os.getenv('WM_NEXT_DOOR_SHOTS'):
                page.screenshot(path=Path(shots)/f'{width}-mill-{mill}.png')
        if title:
            assert hint.bounding_box()['height'] <= 43, (width, title, hint.bounding_box())
            page.locator('#village-map').tap()
            expect(page.get_by_label('Current objective')).to_contain_text(title)
            page.locator('#sheet-close').tap()
            expect(hint).to_contain_text(MOVEMENT if baseline else title)
            if completed == 3 and (shots := os.getenv('WM_NEXT_DOOR_SHOTS')):
                page.screenshot(path=Path(shots)/f'{width}-worn-shield-clue.png')
        if mill in ('rubbing-earned', 'old-compass'):
            # Use the actual Village Map road, then tap the named door action.
            page.locator('#village-map').tap()
            page.get_by_label('Current objective').get_by_role('button', name=re.compile('^Follow road to the Old Mill')).tap()
            inspect = page.get_by_role('button', name='Inspect the Old Mill', exact=True)
            expect(hint).to_have_text(MOVEMENT if baseline else 'Tap Inspect the Old Mill.', timeout=16000)
            expect(inspect).to_be_visible()
            if shots := os.getenv('WM_NEXT_DOOR_SHOTS'):
                page.screenshot(path=Path(shots)/f'{width}-mill-door-{mill}.png')
            inspect.tap()
            expect(page.get_by_role('heading', name='The Old Mill', exact=True)).to_be_visible()
            expect(page.get_by_role('button', name='Take the stairs under the waterwheel', exact=False)).to_be_visible()
        assert not errs, errs
        print(f'PASS {width}px, completed {completed}: {title or mill}.', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.environ['WM_CHROME'])
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_NEXT_DOOR_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for w, h in [(320, 680), (393, 852)]:
        for c, title in [(1, 'Lantern Tavern'), (2, 'House of Books'), (3, 'Worn Shield'),
                         (4, 'Bellkeeper’s Cottage')]:
            play(browser, base, w, h, c, title, bool(os.getenv('WM_NEXT_DOOR_BASELINE')))
        for mill in ('rubbing', 'rubbing-earned', 'old-compass', 'defeated'):
            play(browser, base, w, h, 7, None, bool(os.getenv('WM_NEXT_DOOR_BASELINE')), mill)
    browser.close()
