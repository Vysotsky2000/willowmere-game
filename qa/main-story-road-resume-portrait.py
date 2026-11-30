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
SEED = {'started': True, 'className': 'Fighter', 'hp': 12, 'maxHp': 12,
        'xp': 75, 'gold': 20, 'weapon': 2, 'activeJob': 2, 'questStage': 2,
        'horrorQuiet': True, 'inventory': {'lockpickTools': True, 'libraryRootMap': True},
        'story': {'healerRescued': True, 'tavernQuestComplete': True, 'libraryQuestComplete': True,
                  'libraryCabinetOpen': True, 'libraryShadeDefeated': True, 'libraryVisited': True},
        'villagePosition': {'x': 923, 'y': 296, 'face': 'down'}}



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
            for _ in range(5):
                outcome = page.wait_for_function(
                    "()=>location.pathname==='/village-2d/'?'village':"
                    "document.querySelector('[data-training-choice]')?'level':false"
                ).json_value()
                if outcome == 'village':
                    return
                page.locator('[data-training-choice]').first.tap()
            raise AssertionError('Could not return after level-up training')
        text = question.inner_text()
        a, b = map(int, re.findall(r'\d+', text))
        value = a - b if '−' in text else a + b if '+' in text else a // b if '÷' in text else a * b
        previous = question.element_handle()
        button(page, str(value)).tap()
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
    page.goto(base + '/house-books/', wait_until='domcontentloaded', timeout=65000)
    explore = button(page,'Explore the reading hall')
    if explore.is_visible():
        explore.tap()
    button(page,'Find the Worn Shield').tap(timeout=12000)
    button(page,'Follow road to Worn Shield').tap(timeout=12000)
    resume = button(page,'Resume to Worn Shield')
    fights = 0
    for _ in range(10):
        result = page.wait_for_function("""()=>{
          if(location.pathname==='/combat/')return 'battle';
          const w=document.querySelector('#world')?.dataset;
          const p=w?.hero?.split(',').map(Number);
          return w?.route==='0'&&p&&Math.hypot(p[0]-602,p[1]-803)<22?'door':false;
        }""",timeout=45000).json_value()
        if result=='door':
            break
        fights += 1
        win_encounter(page, base)
        expect(resume).to_be_in_viewport(timeout=30000)
        expect(page.locator('#message')).to_have_text('Road to Worn Shield paused.')
        expect(page.locator('#world')).to_have_attribute('data-route','0')
        assert min(resume.bounding_box()['height'],resume.bounding_box()['width'])>=44
        if folder := os.getenv('WM_MAIN_RESUME_SHOTS'):
            page.screenshot(path=Path(folder) / f'{width}-main-resume.png')
        if fights==1:
            page.reload(wait_until='domcontentloaded',timeout=65000)
            expect(resume).to_be_in_viewport(timeout=15000)
            expect(page.locator('#message')).to_have_text('Road to Worn Shield paused.')
        resume.tap()
        expect(resume).to_be_hidden()
    else:
        raise AssertionError('Did not get to the Worn Shield')
    assert fights > 0
    expect(page.locator('#message')).to_have_text('Tap Inspect barred door.')
    # Reload immediately, before the periodic position save can rescue a miss.
    page.reload(wait_until='domcontentloaded',timeout=65000)
    expect(page.locator('#message')).to_have_text('Tap Inspect barred door.',timeout=35000)
    expect(resume).to_be_hidden()
    page.locator('#interact').tap()
    expect(button(page, 'Pick the iron lock · Open Lock')).to_be_visible()
    save=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    assert save['inventory']['libraryRootMap'] and save['story']['libraryQuestComplete'] and (save['xp']>75 or save.get('level',1)>1)
    assert not errors,errors
    context.close()
    print(f'PASS {width}px: Library → {fights} actual rat fight(s) → reload → Resume → Worn Shield door.')


def safeguards(browser, base):
    expected_key = json.dumps(KEY)
    for label, owner, result, back in (
        ('ordinary fight', 'null', 'victory', 0), ('other hero', '"other-hero"', 'victory', 0),
        ('defeat', expected_key, 'defeat', 0), ('stale', expected_key, 'victory', 21 * 60000),
        ('cancelled', expected_key, 'victory', 0),
    ):
        fixture = f"""sessionStorage.setItem('{RETURN}', JSON.stringify({{
          x:978, y:554, face:'left', at:Date.now()-{back}, campaignRoad:{{save:{owner},id:'shop'}}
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


def reload_safeguards(browser,base):
    for label,owner,destination,age in (
        ('wrong profile','other-hero','shop',0),
        ('expired',KEY,'shop',21*60000),
        ('wrong destination',KEY,'tavern',0),
    ):
        fixture=f"""sessionStorage.setItem('willowmere-paused-campaign-road',JSON.stringify({{
           save:{json.dumps(owner)},id:{json.dumps(destination)},at:Date.now()-{age}
        }}));"""
        context,page=new_hero(browser,320,680,fixture)
        page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
        expect(page.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'),timeout=45000)
        expect(page.locator('#resume-stable-road')).to_be_hidden()
        assert page.evaluate("sessionStorage.getItem('willowmere-paused-campaign-road')") is None
        context.close()
        print(f'PASS 320px saved marker: {label}')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_MAIN_RESUME_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        play(browser, base, w, h)
    safeguards(browser, base)
    reload_safeguards(browser,base)
    browser.close()
