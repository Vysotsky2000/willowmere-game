"""Use the phone map after the mill, then follow the ordinary road to West Stable."""
import json
import os
from functools import partial
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
CHAPTERS = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
            'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete',
            'gardenRootsComplete')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def finish_road_battle(page, base):
    end = button(page, 'Continue the adventure')
    question = page.locator('#combat-question .question')
    for _ in range(14):
        question.or_(end).first.wait_for()
        if end.is_visible():
            end.tap()
            expect(page).to_have_url(base + '/village-2d/')
            return
        a, b = map(int, re.findall(r'\d+', question.inner_text()))
        old = question.element_handle()
        button(page, str(a * b)).tap()
        page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')", arg=old)
    raise AssertionError('Ordinary road battle did not finish')

def check(browser, base, width, height, variant):
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    completed = {**dict.fromkeys(CHAPTERS, True), 'sluiceWardenDefeated': True}
    if variant == 'before':
        del completed['sluiceWardenDefeated']
    elif variant == 'unfinished':
        del completed['gardenRootsComplete']
    elif variant == 'started':
        completed['westHerd'] = {'started': True, 'home': ['ripple']}
    elif variant == 'trained':
        completed['westHerd'] = {'started': True, 'home': ['bracken', 'ripple', 'ember'], 'trained': True}
    state = {'started': True, 'className': 'Fighter', 'hp': 7, 'xp': 17, 'gold': 9,
             'horrorQuiet': True, 'story': completed,
             'inventory': {'millRootToken': True, 'gardenSurveySketch': True},
             'villagePosition': {'x': 978 if width == 393 else 305,
                                 'y': 554 if width == 393 else 500, 'face': 'left'}}
    if variant == 'new' and width == 393:
        # The full route may cross encounters; use a reproducible beetle contract.
        state.update(questStage=2, activeJob=2, weapon=2, maxHp=7)
    page.add_init_script(f"""if(!sessionStorage.postMillSeed){{
      sessionStorage.postMillSeed=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
    }}""")
    painting = '**/village-2d/willowmere-overworld-lamps-v2.png*'
    held = []
    early_tap = variant == 'new' and width == 320
    if early_tap:
        page.route(painting, lambda route: held.append(route))
    page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
    if variant in ('new', 'started', 'trained') and not early_tap:
        hint = page.locator('#message')
        expected = ('Tap the path or drag the thumbstick to walk.' if variant == 'trained'
                    else 'Optional: West Stable. Open Village Map.')
        expect(hint).to_have_text(expected)
        assert hint.bounding_box()['height'] <= 43
        if variant == 'started':
            page.reload(wait_until='domcontentloaded')
            expect(hint).to_have_text(expected)
            if folder := os.getenv('WM_STABLE_MAP_SHOTS'):
                page.screenshot(path=Path(folder) / f'{width}-arrival.png')
    page.locator('#village-map').tap(timeout=45000)
    objective = page.get_by_label('Current objective')
    stable = button(page, 'Follow road to West Stable · Optional')
    mill = button(page, 'Follow road to the Old Mill · Optional')
    expect(stable).to_have_count(1)
    expect(page.locator('[data-optional-stable]')).to_have_count(int(variant in ('new', 'started')))
    if variant in ('new', 'started'):
        expect(objective).to_contain_text('check the empty stalls at West Stable' if variant == 'new'
                                          else 'return to West Stable to help with the horses')
        expect(objective.locator('[data-sheet-action="west-stable"]')).to_be_in_viewport()
        expect(mill).to_have_count(1)
        expect(objective.locator('[data-sheet-action="village-map-optional-mill"]')).to_have_count(0)
    elif variant == 'unfinished':
        expect(objective).to_contain_text('Next: 7.')
        expect(objective.locator('[data-sheet-action="west-stable"]')).to_have_count(0)
        expect(mill).to_have_count(0)
    else:
        expect(objective).to_contain_text('revisit the stairs' if variant == 'trained' else 'Take the stairs')
        expect(objective.locator('[data-sheet-action="village-map-optional-mill"]')).to_be_visible()
    if variant == 'new':
        if folder := os.getenv('WM_STABLE_MAP_SHOTS'):
            page.screenshot(path=Path(folder) / f'{width}-map.png')
        # Real route, reached from the sign and not a redirect to the room.
        # Road battles still happen. Follow the same map button afterwards.
        arrival = button(page, 'Enter West Stable')
        for _ in range(8):
            stable.tap()
            if early_tap:
                assert held and page.locator('#world').get_attribute('data-ready-ms') is None
                expect(page.locator('#message')).to_have_text('Follow the horseshoe sign to West Stable.')
                for request in held:
                    request.continue_()
                page.unroute(painting)
                early_tap = False
            outcome = page.wait_for_function('''()=>location.pathname==='/combat/'?'battle':
              (document.querySelector('#interact')?.getAttribute('aria-label')==='Enter West Stable'&&
               document.querySelector('#world')?.dataset.route==='0'?'stable':false)''', timeout=40000).json_value()
            if outcome == 'stable':
                arrival.tap()
                break
            finish_road_battle(page, base)
            page.locator('#village-map').tap(timeout=45000)
        else:
            raise AssertionError('Repeated road encounters prevented reaching the stable')
        expect(page).to_have_url(base + '/west-forest/?from=village')
        expect(page.get_by_text('Check the empty stalls.', exact=True)).to_be_visible()
    saved = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
    assert all(saved['story'].get(k) == v for k, v in completed.items()), saved
    assert all(saved['inventory'].get(k) == v for k, v in state['inventory'].items()), saved
    assert saved['story'].get('westHerd') == completed.get('westHerd'), saved
    if not (variant == 'new' and width == 393):
        assert saved['xp'] == state['xp'] and saved['gold'] == state['gold'], saved
    assert not errors, errors
    ctx.close()
    print(f'PASS {width}px {variant}: route priority and preserved save')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_STABLE_MAP_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        for state in ('new', 'started', 'before', 'unfinished', 'trained'):
            check(browser, base, w, h, state)
    browser.close()
