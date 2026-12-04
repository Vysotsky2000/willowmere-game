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


def arithmetic_answer(prompt):
    """Solve the displayed equation, never read the game's stored answer."""
    prompt = ' '.join(prompt.split())
    if match := re.fullmatch(r'(\d+|\?) × (\d+|\?) = (\d+)', prompt):
        left, right, total = match.groups()
        if (left == '?') != (right == '?'):
            factor = int(right if left == '?' else left)
            assert factor and int(total) % factor == 0, prompt
            return int(total) // factor
    if match := re.fullmatch(r'(\d+) ([×+−÷]) (\d+)(?: ([+−]) (\d+))? = \?', prompt):
        a, op, b, suffix, extra = match.groups()
        a, b = int(a), int(b)
        if op == '÷':
            assert b and a % b == 0, prompt
        result = {'×': lambda: a * b, '+': lambda: a + b,
                  '−': lambda: a - b, '÷': lambda: a // b}[op]()
        if extra is not None:
            assert op == '×', prompt
            result += (-1 if suffix == '−' else 1) * int(extra)
        return result
    raise AssertionError(f'Unsupported road arithmetic: {prompt!r}')


def finish_road_battle(page, base):
    end = button(page, 'Continue the adventure')
    question = page.locator('#combat-question .question:visible')
    for _ in range(20):
        question.or_(end).first.wait_for()
        if end.is_visible():
            end.tap()
            for _ in range(5):
                outcome = page.wait_for_function(
                    "()=>location.pathname==='/village-2d/'?'village':"
                    "document.querySelector('[data-training-choice]')?'level':false"
                ).json_value()
                if outcome == 'village':
                    expect(page).to_have_url(base + '/village-2d/')
                    return
                page.locator('[data-training-choice]').first.tap()
            raise AssertionError('Could not return after level-up training')
        answer = arithmetic_answer(question.inner_text())
        old = question.element_handle()
        button(page, str(answer)).tap()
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
    elif variant in ('unfinished', 'old-mill-only'):
        del completed['gardenRootsComplete']
        if variant == 'unfinished':
            del completed['sluiceWardenDefeated']
    elif variant == 'started':
        completed['westHerd'] = {'started': True, 'home': ['ripple']}
    elif variant == 'trained':
        completed['westHerd'] = {'started': True, 'home': ['bracken', 'ripple', 'ember'], 'trained': True}
    state = {'started': True, 'className': 'Fighter', 'hp': 7, 'xp': 17, 'gold': 9,
             'horrorQuiet': True, 'story': completed,
             'inventory': {'millRootToken': True, 'gardenSurveySketch': True},
             'villagePosition': {'x': 1472 if width == 393 else 305,
                                 'y': 646 if width == 393 else 500, 'face': 'left'}}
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
    if early_tap:
        expect(page.locator('#story-objective')).to_have_text('The roots are carrying daylight into East Village.')
        assert held and page.locator('#world').get_attribute('data-ready-ms') is None
    if variant in ('new', 'started', 'trained') and not early_tap:
        hint = page.locator('#message')
        expected = 'Village Map → East Village.'
        expect(hint).to_have_text(expected)
        assert hint.bounding_box()['height'] <= 43
        if variant == 'started':
            page.reload(wait_until='domcontentloaded')
            expect(hint).to_have_text(expected)
            if folder := os.getenv('WM_STABLE_MAP_SHOTS'):
                page.screenshot(path=Path(folder) / f'{width}-arrival.png')
    page.locator('#village-map').tap(timeout=45000)
    objective = page.get_by_label('Current objective')
    stable = page.locator('[data-sheet-action="west-stable"]')
    expect(stable).to_contain_text('Optional')
    expect(objective.locator('[data-sheet-action="west-stable"]')).to_have_count(0)
    if variant in ('new', 'started', 'old-mill-only', 'trained'):
        expect(objective).to_contain_text('The roots are carrying daylight into East Village.')
        expect(objective).to_contain_text('Garrick’s lamp')
        expect(objective.get_by_role('button', name='Follow road to East Village')).to_be_visible()
        expect(stable).to_have_text('Follow road to West Stable · Optional')
    elif variant == 'unfinished':
        expect(objective).to_contain_text('Garrick’s Cottage')
        expect(objective.locator('[data-sheet-action="village-map-follow-mill"]')).to_have_count(0)
    else:
        expect(objective).to_contain_text('Take the stairs under the waterwheel.')
        expect(objective.locator('[data-sheet-action="village-map-follow-mill"]')).to_be_visible()
    fights = 0
    if variant == 'new':
        if folder := os.getenv('WM_STABLE_MAP_SHOTS'):
            page.screenshot(path=Path(folder) / f'{width}-map.png')
        # Real route, reached from the sign and not a redirect to the room.
        # Road battles can happen at either width. Follow the same map button afterwards.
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
            fights += 1
            page.locator('#village-map').tap(timeout=45000)
        else:
            raise AssertionError('Repeated road encounters prevented reaching the stable')
        expect(page).to_have_url(base + '/west-forest/?from=village')
        expect(page.get_by_text('Check the empty stalls.', exact=True)).to_be_visible()
    saved = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
    assert all(saved['story'].get(k) == v for k, v in completed.items()), saved
    assert all(saved['inventory'].get(k) == v for k, v in state['inventory'].items()), saved
    assert saved['story'].get('westHerd') == completed.get('westHerd'), saved
    if fights:
        assert saved['winCount'] == fights and saved['lossCount'] == 0, saved
        assert saved['gold'] > state['gold'], saved
        assert saved['xp'] > state['xp'] or saved['level'] > 1, saved
    else:
        assert saved['xp'] == state['xp'] and saved['gold'] == state['gold'], saved
    assert not errors, errors
    ctx.close()
    print(f'PASS {width}px {variant}: route priority, preserved save, {fights} road fight(s)')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_STABLE_MAP_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        for state in ('new', 'started', 'before', 'unfinished', 'old-mill-only', 'trained'):
            check(browser, base, w, h, state)
    browser.close()
