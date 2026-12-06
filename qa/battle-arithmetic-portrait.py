"""Exercise place-value math in actual fights opened through village and cottage controls."""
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


def calculation(text, op):
    a, b = map(int, re.findall(r'\d+', text))
    assert op in text, text
    if op == '+':
        assert min(a, b) >= 10 and a % 10 + b % 10 >= 10, text
        return a + b
    if op == '−':
        assert min(a, b) >= 10 and a % 10 < b % 10 and a > b, text
        return a - b
    assert a == 6 and 6 <= b <= 9, text
    return a * b


def miss(page, expected_op, solve):
    q = page.locator('#combat-question .question')
    expect(q).to_contain_text(expected_op, timeout=18000)
    puzzle = q.inner_text()
    correct = solve(puzzle)
    xp = page.evaluate("MQ.s.xp")
    page.locator(f'#combat-question [data-combat-answer]:not([data-combat-answer="{correct}"])').first.tap()
    expect(q).to_have_text(puzzle.replace('?', str(correct)), timeout=1000)
    expect(q).to_have_attribute('role', 'status')
    assert page.evaluate("MQ.s.xp") == xp
    page.wait_for_function("!MQ.battle.busy")
    expect(q).to_contain_text('?')
    expect(q).not_to_have_attribute('role', 'status')


def answer(page, op):
    q = page.locator('#combat-question .question')
    expect(q).to_contain_text(op, timeout=18000)
    value = calculation(q.inner_text(), op)
    if op == '×':
        choices = page.locator('#combat-question [data-combat-answer]').all_text_contents()
        assert sorted(map(int, choices)) == [value - 6, value, value + 6], choices
    button = page.locator(f'[data-combat-answer="{value}"]')
    box = button.bounding_box()
    assert box and box['x'] >= 0 and box['width'] >= 44 and box['height'] >= 44
    button.tap()


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    base = os.getenv('WM_BATTLE_ARITH_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True,
                                 reduced_motion='reduce') as context:
            for enemy in ((os.environ['WM_BATTLE_ARITH_ENEMY'],) if os.getenv('WM_BATTLE_ARITH_ENEMY') else ('rat', 'hound', 'crow', 'bellwraith')):
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda exc: errors.append(str(exc)))
                page.on('response', lambda r: os._exit(49) if r.status==429 else None)
                bell = enemy == 'bellwraith'
                story = {'firstBattleLootClaimed': True, 'firstNightWarningSeen': True, 'healerRescued': bell,
                         'tavernQuestComplete': bell, 'libraryQuestComplete': bell, 'outfitterQuestComplete': bell,
                         'cottageVisited': bell, 'cottageJournalRead': bell, 'cottageClockSet': bell,
                         'cottageMirrorHeard': bell, 'cottageBellTuned': bell}
                state = dict(started=True, horrorQuiet=True, className='Fighter', level=3, hp=7, maxHp=7,
                             xp=4, gold=22, weapon=3 if bell else 0, armor=0, feats=[], roamWins=7, streetWins=7, winCount=7,
                             questStage=1, activeJob=1, jobProgress=0, story=story,
                             inventory={'healerCottageMap': True, 'lockpickTools': True},
                             villagePosition=dict(x=316,y=589,face='left'),
                             cottagePosition=dict(x=176,y=1298,face='up'))
                if enemy == 'rat':
                    # Check the ordinary attack sequence after the hero earns
                    # the shortbow from their first two-rat encounter.
                    state['shopOwned'] = {'shortbow': True}
                roll = .25 if enemy == 'rat' else .97
                page.add_init_script(f"""if(!sessionStorage.arithmeticSeed){{
                  sessionStorage.arithmeticSeed=1;
                  localStorage.setItem('willowmere-selected-character-v1','1');
                  localStorage.setItem('{KEY}', {json.dumps(json.dumps(state))});
                }}
                if(location.pathname==='/village-2d/'){{
                  const rand=Math.random;Math.random=()=>{{const s=new Error().stack;
                    if(s.includes('at encounterFoe'))return {roll};if(s.includes('ratPackSize'))return .10;return rand();}};
                }}""")
                entry = '/forest-cottage/' if bell else f'/combat/?villageEncounter={enemy}' if enemy in ('hound','crow') else '/village-2d/'
                page.goto(base+entry,wait_until='domcontentloaded',timeout=30000)
                if bell:
                    page.get_by_role('button',name='Examine the blue handbell',exact=True).tap(timeout=30000)
                    page.get_by_role('button',name='Confront the Bellwraith',exact=True).tap()
                elif enemy=='rat':
                    page.locator('#village-map').tap(timeout=30000)
                    page.get_by_role('button',name='Find battles · Western lane',exact=True).tap()
                expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter='+enemy+r'(&|$)'),timeout=45000)
                if enemy=='rat':
                    answer(page,'×')
                    miss(page,'+',lambda text: calculation(text,'+'))
                    answer(page,'×')
                    answer(page,'−')
                elif enemy=='hound':
                    miss(page,'+',lambda text: calculation(text,'+'))
                    answer(page,'−')
                elif enemy=='crow':
                    miss(page,'×',lambda text: int(text.split('=')[1]) // int(text.split('×')[0]))
                else:
                    page.wait_for_function("window.MQ?.battle?.enemy",timeout=25000)
                    assert page.evaluate("window.MQ.battle.enemy.hp")==20
                    shield=page.locator('.legacy-shield')
                    for turn in range(4):
                        prior=page.evaluate("window.MQ.battle.questionAt")
                        before=page.evaluate("window.MQ.s.hp")
                        answer(page,'+')
                        if turn in (0,3):
                            expect(shield).to_be_visible(timeout=15000)
                            clock=shield.locator('[data-shield-clock]')
                            equation=shield.locator('.legacy-shield-frame p')
                            prompt=equation.inner_text()
                            match=re.fullmatch(r'(\d{2}) − ([1-9]) = \?',prompt)
                            assert match,prompt
                            left,right=map(int,match.groups())
                            assert right<=left%10,prompt
                            value=left-right
                            if turn==0:
                                expect(clock).to_have_text('No time limit')
                                shield.locator('[data-shield-untimed]').tap()
                                expect(clock).to_have_text(re.compile(r'^\d+s remaining$'))
                                expect(equation).to_have_text(prompt)
                                shield.locator(f'[data-shield-value="{value}"]').tap()
                                assert page.evaluate("window.MQ.s.hp")==before
                            else:
                                expect(clock).to_have_text(re.compile(r'^\d+s remaining$'))
                                shield.locator(f'[data-shield-value]:not([data-shield-value="{value}"])').first.tap()
                        page.wait_for_function("t=>window.MQ.battle.questionAt>t",arg=prior)
                        if turn in (0,3):
                            outcome=page.locator('#battle-message')
                            expect(outcome).to_have_class(re.compile(r'\bis-visible\b'))
                            expect(outcome).to_contain_text('Shield holds!' if turn==0 else 'Block missed.')
                            after=page.evaluate("window.MQ.s.hp")
                            assert after==before if turn==0 else after<before
                            page.wait_for_timeout(700)
                            expect(outcome).to_have_class(re.compile(r'\bis-visible\b'))
                    answer(page,'+')
                    expect(page.get_by_role('heading',name='Well fought!')).to_be_visible()
                    assert page.evaluate("key=>JSON.parse(localStorage.getItem(key)).story.cottageShadeDefeated",KEY)
                assert not errors, errors
                print(f'PASS {w} {enemy} genuine battle arithmetic',flush=True)
                page.close()
    browser.close()
