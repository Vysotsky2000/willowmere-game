"""Earn, drink, and use the real Clarity Potion on the mobile layout."""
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
ORIGIN = 'willowmere-first-battle-origin'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_CLARITY_BASE', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    for width, height, level in ((393, 852, 6), (320, 680, 2)):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True)
        page = ctx.new_page()
        errors, nest_hits, held = [], [], []
        net = {'mode': 'pass'}
        def nest(route):
            nest_hits.append(page.url)
            if net['mode'] == 'fail': route.abort('failed')
            elif net['mode'] == 'hold': held.append(route)
            else: route.continue_()
        ctx.route('**/crow-nest.js*', nest)
        page.on('pageerror', lambda error: errors.append(str(error)))
        state = dict(started=True, level=level, xp=30, hp=20, maxHp=20, gold=12, weapon=1,
                     story={'healerRescued': True, 'firstNightWarningSeen': True},
                     villagePosition={'x': 160, 'y': 829, 'face': 'right'})
        seeds = {KEY: json.dumps(state), 'willowmere-selected-character-v1': '1',
                 KEY+'-slot-2': json.dumps({**state, 'gold': 77})}
        page.add_init_script(f"""if(!sessionStorage.wmPotionSeed) {{
          sessionStorage.wmPotionSeed=1;
          for(const [k,v] of Object.entries({json.dumps(seeds)}))localStorage.setItem(k,v);
        }}""")

        def load(path):
            page.goto(base+path, wait_until='domcontentloaded', timeout=50000)

        def stored():
            return page.evaluate("key=>JSON.parse(localStorage.getItem(key)).clarityPotion", KEY)

        def battle(foe, token):
            # Seed the same per-character adventure stamp as the live roaming route.
            page.evaluate("([origin,stamp])=>sessionStorage.setItem(origin,JSON.stringify(stamp))",
                          [ORIGIN, [KEY, foe, token, True]])
            load(f'/combat/?villageEncounter={foe}&adventure={token}')
            expect(page.locator('#combat-question .question')).to_be_visible(timeout=25000)

        def solve(crow, aided):
            for _ in range(8):
                page.wait_for_function("!window.MQ.battle?.busy || window.MQ.battleDone")
                if page.evaluate("window.MQ.battleDone"):
                    return
                prompt = page.locator('#combat-question .question').inner_text()
                if crow:
                    group, total = map(int, re.findall(r'\d+', prompt))
                    answer = total//group
                    if aided:
                        for _ in range(answer):
                            page.locator('#cn-src').tap()
                        expect(page.locator('#cn-total')).to_have_text(f'Clarity · Nest: {total} of {total}')
                        page.get_by_role('button', name='Feed nest').tap()
                        continue
                else:
                    raise AssertionError(prompt)
                page.locator(f'[data-combat-answer="{answer}"]').tap()
            raise AssertionError('Crow fight did not settle')

        load('/combat/')
        page.wait_for_url('**/village-2d/')
        battle('crow', 'earn-bottle')
        expect(page.locator('#cn-nest')).to_have_count(0)
        expect(page.locator('#monster')).to_be_visible()
        solve(True, False)
        expect(page.get_by_text('Found: Clarity Potion', exact=True)).to_be_visible()
        assert stored()['bottle'] is True
        page.get_by_role('button', name='Continue the adventure').tap()
        page.wait_for_url('**/village-2d/**')
        page.get_by_role('button', name='Open hero collection and equipment').tap()
        page.get_by_role('button', name='Potions', exact=True).tap()
        expect(page.get_by_text('Clarity Potion', exact=True)).to_be_visible()
        page.get_by_role('button', name='Drink', exact=True).tap()
        page.get_by_role('button', name='Back to Potions', exact=True).tap()
        expect(page.get_by_text('Ready for your next Dusk Crow fight.', exact=True)).to_be_visible()
        expect(page.get_by_role('button', name='Drink', exact=True)).to_have_count(0)
        assert stored()['bottle'] is False and stored()['primed'] is True
        battle('rat', 'different-foe')
        expect(page.locator('#cn-nest')).to_have_count(0)
        assert stored()['primed'] is True
        assert not nest_hits, nest_hits
        net['mode'] = 'fail'
        page.evaluate("([origin,stamp])=>sessionStorage.setItem(origin,JSON.stringify(stamp))",
                      [ORIGIN, [KEY, 'crow', 'use-bottle', True]])
        load('/combat/?villageEncounter=crow&adventure=use-bottle')
        expect(page.locator('#combat-entry-help')).to_be_visible()
        expect(page.locator('[data-combat-answer]')).to_have_count(0)
        assert stored()['primed'] is True and stored()['active']==''
        net['mode'] = 'hold'
        with page.expect_request('**/crow-nest.js*', timeout=5000):
            page.locator('#combat-entry-retry').tap()
        page.wait_for_load_state('domcontentloaded')
        for _ in range(40):
            if held: break
            page.wait_for_timeout(25)
        expect(page.locator('#cn-nest')).to_have_count(0)
        expect(page.locator('[data-combat-answer]')).to_have_count(0)
        assert stored()['primed'] is True
        assert len(held)==1, held
        held.pop().continue_()
        net['mode'] = 'pass'
        expect(page.locator('#cn-nest')).to_be_visible()
        assert stored()['primed'] is False and stored()['active']=='use-bottle'
        net['mode']='fail'
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#combat-entry-help')).to_be_visible()
        expect(page.locator('[data-combat-answer]')).to_have_count(0)
        assert stored()['primed'] is True and stored()['active']==''
        net['mode']='pass'
        token = 'use-bottle'
        if os.getenv('WM_CLARITY_TEST_RETURN') == '1':
            page.locator('#combat-entry-return').tap()
            page.wait_for_url('**/village-2d/')
            assert stored()['primed'] is True and stored()['active']==''
            token = 'use-bottle-again'
            battle('crow', token)
        else:
            page.locator('#combat-entry-retry').tap()
        expect(page.locator('#cn-nest')).to_be_visible()
        assert stored()['primed'] is False and stored()['active']==token
        solve(True, True)
        expect(page.get_by_text('Found: Clarity Potion', exact=True)).to_have_count(0)
        assert stored()['active']==''
        load('/village-2d/')
        battle('crow', 'next-without-bottle')
        expect(page.locator('#cn-nest')).to_have_count(0)
        assert page.evaluate("key=>JSON.parse(localStorage.getItem(key)).gold",KEY+'-slot-2')==77
        assert len(nest_hits)==4,nest_hits
        assert not errors, errors
        print(f'PASS {width}: real crow arithmetic, drops/finding/drinking, next crow only, reload, isolated saves', flush=True)
        ctx.close()
    browser.close()
