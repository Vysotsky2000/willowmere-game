"""Play the carved-root puzzle using the labeled action and the wall hotspot."""
import os
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FLAGS = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
         'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_GARDEN_RING_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=width, height=height), has_touch=True,
                                 is_mobile=True, reduced_motion='reduce' if width==320 else 'no-preference') as ctx:
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            state = dict(started=True, gold=17, xp=14, story=dict.fromkeys(FLAGS, True),
                         inventory={'gardenSurveySketch': True})
            page.add_init_script(f"""if(!sessionStorage.gardenRing) {{
                sessionStorage.gardenRing=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
            page.goto(base+'/garden-roots/', wait_until='domcontentloaded', timeout=45000)
            controls = lambda name: page.get_by_role('button', name=name, exact=True)
            action = controls('Inspect the copper ring')
            hotspot = controls('Touch the copper ring')
            expect(action).to_be_visible(timeout=30000)
            expect(hotspot).to_be_visible()
            a, b = action.bounding_box(), page.locator('#joystick').bounding_box()
            assert a['height'] >= 44 and a['x']+a['width'] <= width and a['x'] >= b['x']+b['width'], (a,b)
            if prefix := os.getenv('WM_GARDEN_RING_SHOT'):
                page.screenshot(path=f'{prefix}-{width}.png')
            action.tap()
            title = page.locator('#dialog-title')
            expect(title).to_have_text('The root knots')
            expect(page.locator('#interact')).to_be_hidden()
            knots = page.get_by_role('button', name='Brush the')
            expect(knots).to_have_count(4)
            knots.first.tap()
            controls('Step back').tap()
            expect(action).to_be_focused()
            page.reload(wait_until='domcontentloaded', timeout=45000)
            expect(action).to_be_visible(timeout=30000)
            hotspot.tap()
            expect(knots).to_have_count(3)
            for _ in range(3):
                knots.first.tap()
            expect(title).to_have_text('Water the roots')
            controls('20 drops').tap()
            expect(page.locator('#dialog-text')).to_contain_text('Try again.')
            controls('17 drops').tap()
            expect(title).to_have_text('The stone lifts')
            controls('See the rubbing').tap()
            expect(title).to_have_text('The Old Mill rubbing')
            expect(controls('Find the Old Mill')).to_be_visible()
            actual = page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            assert actual['inventory']['millRootToken'] and actual['story']['gardenRootsComplete']
            assert actual['gold']==17 and actual['xp']==14 and not errors, (actual,errors)
            print(f'PASS {width}: visible action, scene hotspot, reload, retry and earned rubbing', flush=True)
    browser.close()
