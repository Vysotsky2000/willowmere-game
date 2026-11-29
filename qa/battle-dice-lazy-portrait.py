"""Normal combat never queues legacy dice; old skill dialog can retry a failed load."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ['WM_CHROME'])
    base = f'http://127.0.0.1:{server.server_port}'
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True,
                                  is_mobile=True, reduced_motion='reduce')
        page = ctx.new_page()
        errors, requests = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        save = {'started':True, 'className':'Fighter', 'hp':7, 'maxHp':7, 'xp':0, 'gold':9}
        page.add_init_script(f"""if(!localStorage.getItem('{KEY}')){{
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});}} Math.random=()=>.65;""")

        def dice_route(route):
            requests.append(route.request.url)
            if len(requests) == 1:
                route.abort()
            else:
                route.continue_()

        page.route('**/skill-challenge.js*', dice_route)
        page.goto(base + '/combat/?villageEncounter=crow', wait_until='domcontentloaded')
        expect(page.locator('#combat-question [data-combat-answer]').first).to_be_enabled()
        assert not requests, requests

        # Exercise the retained legacy helper directly because the illustrated
        # village no longer routes players into the old overworld.
        page.evaluate("MQ.skillCheck('climb','Climb',5,'Reach the sill.')")
        expect(page.get_by_role('heading', name='Climb', exact=True)).to_be_visible()
        correct = page.evaluate('MQ.pendingQuiz.correct')
        page.wait_for_function("performance.getEntriesByName(location.origin+'/skill-challenge.js?v=grain1').length>0")
        assert len(requests) == 1
        before = page.evaluate('MQ.s.xp')
        # Simulate a second explicit load failure when the correct answer is tapped.
        page.unroute('**/skill-challenge.js*', dice_route)
        page.route('**/skill-challenge.js*', lambda route: (requests.append(route.request.url), route.abort()))
        answer = page.locator(f'[data-quiz-answer="{correct}"]')
        answer.tap()
        expect(page.locator('#quiz-status')).to_have_text('Dice didn’t load. Tap your answer to retry.')
        assert page.evaluate('MQ.s.xp') == before
        page.unroute('**/skill-challenge.js*')
        page.route('**/skill-challenge.js*', dice_route)
        answer.tap()
        page.wait_for_function('MQ.pendingQuiz===null')
        assert page.evaluate("MQ.s.xp") > before
        assert len(requests) == 3
        assert not errors, errors
        print(f'PASS {width}: combat did not request dice; legacy failure preserved progress and retry resolved once', flush=True)
        ctx.close()
    browser.close()
