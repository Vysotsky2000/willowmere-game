"""Win arithmetic encounters and keep the Old Mill road across reloads."""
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
MARKER = 'willowmere-paused-campaign-road'
FLAGS = ['healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
         'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete',
         'gardenRootsComplete']


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def visit(browser, base, size, state, marker=None):
    w, h = size
    ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
    page.add_init_script(f"""if (!sessionStorage.wmMillFixture){{
      sessionStorage.wmMillFixture=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
      if ({str(marker is not None).lower()})
        sessionStorage.setItem('{MARKER}', JSON.stringify({{id:'old-mill',save:'{KEY}',at:Date.now()}}));
    }}""")
    return ctx, page


def play(browser, base, size, revisit=False):
    state = dict(started=True, hp=12, maxHp=12, weapon=2, xp=75, horrorQuiet=True,
                 story=dict.fromkeys(FLAGS, True),
                 villagePosition=dict(x=787, y=544, face='left'))
    if revisit:
        state['story']['sluiceWardenDefeated'] = True
    else:
        state['inventory'] = {'millRootToken': True}
        state['story']['sisterCompass'] = True
    ctx, page = visit(browser, base, size, state)
    with ctx:
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        source = (ROOT / 'village-2d/encounter-pacing.js').read_text()
        # The real combat and its normal return remain untouched.
        page.route('**/village-2d/encounter-pacing.js*',
                   lambda route: route.fulfill(content_type='application/javascript', body=source + """
          window.WillowmereEncounterPacing = {...window.WillowmereEncounterPacing,
            nextDistance: () => {
              if(sessionStorage.wmMillEncounterStarted)return 999999;
              sessionStorage.wmMillEncounterStarted=1;
              return 35;
            }};
        """))
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        world = page.locator('#world')
        expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        page.locator('#village-map').tap()
        if revisit:
            page.locator('[data-map-row="mill"]').tap()
        page.get_by_role('button', name='Follow road to the Old Mill', exact=True).tap()
        expect(page).to_have_url(re.compile('/combat/'), timeout=35000)
        end = page.get_by_role('button', name='Continue the adventure', exact=True)
        question = page.locator('#combat-question .question:visible')
        for _ in range(20):
            try:
                question.or_(end).first.wait_for()
            except Exception:
                print(page.url, page.locator('body').inner_text()[-1600:], flush=True)
                raise
            if end.is_visible():
                end.tap()
                break
            q = question.inner_text()
            numbers = list(map(int, re.findall(r'\d+', q)))
            a, b = numbers[:2]
            if '?' in q.split('=')[0]:
                value = b // a
            elif '×' in q:
                value = a*b
                if len(numbers) == 3:
                    value += -numbers[2] if '−' in q else numbers[2]
            else:
                value = a-b if '−' in q else a+b if '+' in q else a//b
            prev = question.element_handle()
            page.get_by_role('button', name=str(value), exact=True).tap()
            page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')", arg=prev)
        else:
            raise AssertionError('The Mill road fight did not finish')
        for _ in range(5):
            status = page.wait_for_function("""()=>location.pathname==='/village-2d/'?'village':
                 document.querySelector('[data-training-choice]')?'level':false""").json_value()
            if status == 'village':
                break
            page.locator('[data-training-choice]').first.tap()
        resume = page.get_by_role('button', name='Resume to Old Mill', exact=True)
        expect(resume).to_be_in_viewport(timeout=30000)
        expect(page.locator('#message')).to_have_text('Road to Old Mill paused.')
        page.reload(wait_until='domcontentloaded')
        expect(resume).to_be_in_viewport(timeout=45000)
        resume.tap()
        expect(resume).to_be_hidden()
        inspect = page.get_by_role('button', name='Inspect the Old Mill', exact=True)
        expect(inspect).to_be_in_viewport(timeout=35000)
        expect(page.locator('#message')).to_have_text('Tap Inspect the Old Mill.')
        inspect.tap()
        expect(page.get_by_role('heading', name='The Old Mill', exact=True)).to_be_visible()
        assert not errors, errors
    print(f'PASS {size[0]}: actual math fight → reload → Resume to Old Mill → door.', flush=True)


def reload_while_walking(browser, base, size):
    state = dict(started=True, hp=12, maxHp=12, horrorQuiet=True,
                 story=dict.fromkeys(FLAGS, True),
                 inventory={'millRootToken': True},
                 villagePosition=dict(x=787, y=544, face='left'))
    ctx, page = visit(browser, base, size, state)
    with ctx:
        source = (ROOT / 'village-2d/encounter-pacing.js').read_text()
        # Isolate a reload during travel from a reload after a fight.
        page.route('**/village-2d/encounter-pacing.js*',
                   lambda route: route.fulfill(content_type='application/javascript', body=source +
                   '\nwindow.WillowmereEncounterPacing = {...window.WillowmereEncounterPacing, nextDistance: () => 999999};'))
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        world = page.locator('#world')
        expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        page.locator('#village-map').tap()
        page.get_by_role('button', name=re.compile('^Follow road to the Old Mill')).tap()
        page.wait_for_function('()=>window.willowmereDiagnostics.routePoints > 0')
        page.reload(wait_until='domcontentloaded')
        resume = page.get_by_role('button', name='Resume to Old Mill', exact=True)
        expect(resume).to_be_in_viewport(timeout=9000)
        expect(page.locator('#message')).to_have_text('Road to Old Mill paused.')
        resume.tap()
        # A riverbank mill is reached across the stone bridge, on foot.
        page.wait_for_function("""()=>{
            const hero=document.querySelector('#world').dataset.hero?.split(',').map(Number);
            return hero && hero[0] > 1210 && hero[0] < 1345 && hero[1] > 639 && hero[1] < 699;
        }""", timeout=35000)
        inspect = page.get_by_role('button', name='Inspect the Old Mill', exact=True)
        expect(inspect).to_be_in_viewport(timeout=35000)
        # The door button appears within reach just before guided travel ends.
        # Reload only after the actual arrival; an earlier reload should resume.
        expect(world).to_have_attribute('data-route', '0', timeout=35000)
        x,y = map(int, world.get_attribute('data-hero').split(','))
        assert abs(x-1472)<20 and abs(y-646)<20, (x,y)
        expect(page.locator('#message')).to_have_text('Tap Inspect the Old Mill.')
        page.reload(wait_until='domcontentloaded')
        expect(resume).to_be_hidden()
        expect(inspect).to_be_in_viewport(timeout=35000)
        assert page.evaluate('key=>sessionStorage.getItem(key)', MARKER) is None
    print(f'PASS {size[0]}: reload during travel → Resume to Old Mill → reload at the doorstep.', flush=True)


def no_unlock(browser, base):
    for missing in ('rubbing', 'chapter'):
        state = dict(started=True, hp=12, maxHp=12, story=dict.fromkeys(FLAGS, True))
        if missing == 'chapter':
            state['story']['gardenRootsComplete'] = False
            state['inventory'] = {'millRootToken': True}
        ctx, page = visit(browser, base, (320, 680), state, marker=True)
        with ctx:
            page.goto(base + '/village-2d/', wait_until='domcontentloaded')
            expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
            expect(page.locator('#resume-stable-road')).to_be_hidden()
            assert page.evaluate('key=>sessionStorage.getItem(key)', MARKER) is None
        print(f'PASS no resume while missing {missing}.', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        launch = dict(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        if trust := os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
        browser = pw.chromium.launch(**launch)
        base = os.getenv('WM_MILL_ROAD_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        reload_while_walking(browser, base, (393, 852))
        reload_while_walking(browser, base, (320, 680))
        if not os.getenv('WM_MILL_RELOAD_ONLY'):
            play(browser, base, (393, 852))
            play(browser, base, (320, 680), revisit=True)
            no_unlock(browser, base)
        browser.close()
