"""Win a real road fight, then resume a chosen route without the map."""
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
RETURN = 'willowmere-2d-encounter-return'
RESULT = 'willowmere-2d-encounter-result'
SEED = {'started': True, 'className': 'Fighter', 'hp': 7, 'maxHp': 7,
        'xp': 17, 'gold': 9, 'weapon': 2, 'activeJob': 2, 'questStage': 2,
        'horrorQuiet': True, 'inventory': {'millRootToken': True},
        'story': dict.fromkeys(('healerRescued', 'tavernQuestComplete',
                    'libraryQuestComplete', 'outfitterQuestComplete', 'cottageComplete',
                    'alchemistWorkshopComplete', 'gardenRootsComplete', 'sluiceWardenDefeated'), True),
        'villagePosition': {'x': 978, 'y': 554, 'face': 'left'}}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def new_hero(browser, width, height, fixture=''):
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = context.new_page()
    page.add_init_script(f"""if(!sessionStorage.wmResumeFixture){{
      sessionStorage.wmResumeFixture=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(SEED))});
      {fixture}
    }}""")
    return context, page


def win_encounter(page, base):
    end = button(page, 'Continue the adventure')
    question = page.locator('#combat-question .question')
    for _ in range(14):
        question.or_(end).first.wait_for()
        if end.is_visible():
            end.tap()
            expect(page).to_have_url(base + '/village-2d/')
            return
        prompt = question.inner_text().strip()
        if product := re.fullmatch(r'(\d+) × (\d+)(?: ([+−]) (\d+))? = \?', prompt):
            left, right, op, extra = product.groups()
            answer = int(left) * int(right) + (int(extra) * (1 if op == '+' else -1) if extra else 0)
        elif total := re.fullmatch(r'(\d+) ([+−]) (\d+) = \?', prompt):
            left, op, right = total.groups()
            answer = int(left) + int(right) * (1 if op == '+' else -1)
        elif factor := re.fullmatch(r'(\d+) × \? = (\d+)|\? × (\d+) = (\d+)', prompt):
            left, total, right, reversed_total = factor.groups()
            answer = int(total or reversed_total) // int(left or right)
        else:
            raise AssertionError(f'Unhandled road encounter question: {prompt!r}')
        previous = question.element_handle()
        button(page, str(answer)).tap()
        page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')", arg=previous)
    raise AssertionError('The road encounter did not finish')


def play(browser, base, width, height):
    context, page = new_hero(browser, width, height)
    def make_first_encounter_repeatable(route):
        # Shorten only the first roaming distance in the disposable browser.
        # The road, combat entry, questions, win and return all run normally.
        source = (ROOT / 'village-2d' / 'encounter-pacing.js').read_text()
        route.fulfill(content_type='application/javascript', body=source + '''
          if(!sessionStorage.wmRoadDistanceTest){
            sessionStorage.wmRoadDistanceTest=1;
            const active=window.WillowmereEncounterPacing;
            window.WillowmereEncounterPacing={...active,nextDistance:()=>45};
          }
        ''')
    page.route('**/village-2d/encounter-pacing.js*', make_first_encounter_repeatable)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
    resume = page.locator('#resume-stable-road')
    arrival = button(page, 'Enter West Stable')
    expect(resume).to_be_hidden()
    page.locator('#village-map').tap(timeout=45000)
    button(page, 'Follow road to West Stable · Optional').tap()
    fights = 0
    for _ in range(8):
        outcome = page.wait_for_function('''()=>location.pathname==='/combat/'?'battle':
          (document.querySelector('#interact')?.getAttribute('aria-label')==='Enter West Stable'&&
           document.querySelector('#world')?.dataset.route==='0'?'stable':false)''', timeout=40000).json_value()
        if outcome == 'stable':
            break
        fights += 1
        win_encounter(page, base)
        expect(resume).to_be_visible(timeout=45000)
        expect(resume).to_be_in_viewport()
        assert min(resume.bounding_box()['height'], resume.bounding_box()['width']) >= 44
        expect(page.locator('#message')).to_have_text('Road to West Stable paused.')
        expect(page.locator('#world')).to_have_attribute('data-route', '0')
        assert page.evaluate('k=>sessionStorage.getItem(k)', RETURN) is None
        if fights == 1:
            page.reload(wait_until='domcontentloaded', timeout=65000)
            expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
            expect(resume).to_be_visible(timeout=3500)
            expect(page.locator('#message')).to_have_text('Road to West Stable paused.')
            expect(page.locator('#world')).to_have_attribute('data-route', '0')
        if fights == 1 and (folder := os.getenv('WM_WEST_RESUME_SHOTS')):
            page.screenshot(path=Path(folder) / f'{width}-stable-resume.png')
        resume.tap()
        expect(resume).to_be_hidden()
        assert page.evaluate("sessionStorage.getItem('willowmere-paused-campaign-road')") is None
    else:
        raise AssertionError('Normal road did not reach West Stable')
    assert fights > 0, 'The full walk must actually exercise a battle return'
    expect(resume).to_be_hidden()
    arrival.tap()
    expect(page).to_have_url(base + '/west-forest/?from=village')
    expect(page.get_by_text('Check the empty stalls.', exact=True)).to_be_visible()
    save = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
    assert save['xp'] > SEED['xp'] and save['story'].get('westHerd') is None
    assert save['story']['sluiceWardenDefeated'] and save['inventory']['millRootToken']
    assert not errors, errors
    context.close()
    print(f'PASS {width}px: {fights} real battle return(s), reload, visible Resume, actual stable.')



def early_map(browser, base):
    context, page = new_hero(browser, 320, 680)
    held = []
    page.route('**/village-2d/willowmere-overworld-lamps-v2.png*', lambda route: held.append(route))
    page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
    page.locator('#village-map').tap(timeout=45000)
    assert held and page.locator('#world').get_attribute('data-ready-ms') is None
    button(page, 'Follow road to West Stable · Optional').tap()
    expect(page.locator('#message')).to_contain_text('Follow the horseshoe sign', timeout=1800)
    expect(page.get_by_label('Current objective')).to_be_hidden()
    for route in held:
        route.continue_()
    page.unroute('**/village-2d/willowmere-overworld-lamps-v2.png*')
    expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
    context.close()
    print('PASS 320px: West Stable road accepts a map tap while art is still loading.')

def safeguards(browser, base):
    expected_key = json.dumps(KEY)
    for label, owner, result, back in (
        ('ordinary fight', 'null', 'victory', 0), ('other hero', '"other-hero"', 'victory', 0),
        ('defeat', expected_key, 'defeat', 0), ('stale', expected_key, 'victory', 21 * 60000),
        ('cancelled', expected_key, 'victory', 0),
    ):
        fixture = f"""sessionStorage.setItem('{RETURN}', JSON.stringify({{
          x:978, y:554, face:'left', at:Date.now()-{back}, stableRoadFor:{owner}
        }}));sessionStorage.setItem('{RESULT}',{json.dumps(result)});"""
        context, page = new_hero(browser, 320, 680, fixture)
        page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
        resume = page.locator('#resume-stable-road')
        expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        if label == 'cancelled':
            expect(resume).to_be_visible()
            page.keyboard.press('ArrowUp')
            expect(resume).to_be_hidden()
            page.reload(wait_until='domcontentloaded', timeout=65000)
            expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        expect(resume).to_be_hidden()
        context.close()
        print(f'PASS 320px safeguard: {label}')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_WEST_RESUME_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    early_map(browser, base)
    if not os.getenv('WM_WEST_RESUME_EARLY_ONLY'):
        for w, h in ((393, 852), (320, 680)):
            play(browser, base, w, h)
        safeguards(browser, base)
    browser.close()
