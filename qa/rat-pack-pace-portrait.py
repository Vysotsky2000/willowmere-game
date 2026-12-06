"""Verify the public rat-pack pace control through the Village Map fight entry."""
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


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_RAT_PACE_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=width, height=height), is_mobile=True, has_touch=True,
                                 reduced_motion='no-preference') as context:
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            state = dict(started=True, horrorQuiet=True, className='Fighter', level=3, hp=7, maxHp=7,
                         xp=4, gold=22, weapon=0, armor=0, feats=[], roamWins=7, streetWins=7, winCount=7,
                         questStage=1, activeJob=1, jobProgress=0,
                         story=dict(firstBattleLootClaimed=True, firstNightWarningSeen=True),
                         inventory=dict(healerCottageMap=True, lockpickTools=True),
                         villagePosition=dict(x=316, y=589, face='left'))
            page.add_init_script(f"""if(!sessionStorage.ratPaceSeed){{
              sessionStorage.ratPaceSeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}', {json.dumps(json.dumps(state))});
            }}
            if(location.pathname==='/village-2d/'){{
              const original=Math.random;Math.random=()=>{{const s=new Error().stack;
                if(s.includes('at encounterFoe'))return .25;
                if(s.includes('ratPackSize'))return .74;return original();}};
            }}""")
            page.goto(base+'/village-2d/', wait_until='domcontentloaded')
            page.locator('#village-map').tap(timeout=30000)
            page.get_by_role('button', name='Find battles · Western lane', exact=True).tap()
            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=rat&.*ratPack=2'), timeout=45000)

            def answer(operator):
                q = page.locator('#combat-question .question')
                expect(q).to_contain_text(operator)
                a, b = map(int, re.findall(r'\d+', q.inner_text()))
                if operator == '−':
                    assert 10 <= a <= 99 and 1 <= b <= a % 10, q.inner_text()
                value = a * b if operator == '×' else a - b
                page.locator(f'[data-combat-answer="{value}"]').tap()

            pace = page.locator('[data-rat-pace]')
            expect(pace).to_have_text('Use untimed')
            answer('×')
            runner = page.locator('[data-rat-target=runner]')
            runner.tap()
            hint = page.locator('#rat-pack-hint')
            expect(hint).to_contain_text('stop Runner')
            question = page.locator('#combat-question .question')
            prompt = question.inner_text()
            choices = page.locator('[data-combat-answer]').all_text_contents()
            pace.tap()
            expect(pace).to_have_text('Use timer')
            page.wait_for_timeout(6800)
            expect(hint).to_contain_text('stop Runner')
            pace.tap()
            expect(pace).to_have_text('Use untimed')
            expect(hint).to_contain_text('stop Runner', timeout=1200)
            expect(page.locator('#rat-pack-cue')).to_have_attribute('data-timed', 'true')
            expect(question).to_have_text(prompt)
            assert page.locator('[data-combat-answer]').all_text_contents() == choices
            answer('−')
            page.wait_for_function('MQ.battle.pack.round===3 || MQ.battleDone')
            assert page.evaluate("MQ.battle.pack.members[1].hp") == 1
            assert page.evaluate('MQ.s.hp') == 7
            assert not errors, errors
            print(f'PASS {width}: slow untimed play preserves a timed interrupt', flush=True)
    browser.close()
