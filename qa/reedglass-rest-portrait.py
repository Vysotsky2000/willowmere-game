"""Reedglass shore, current, bell and rest checks through real game controls."""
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


def play(browser, base, w, h):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True,
                             reduced_motion='reduce' if w == 320 else 'no-preference') as ctx:
        page = ctx.new_page()
        page.set_default_timeout(12000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        seed = dict(started=True, className='Fighter', hp=6, maxHp=6, gold=19, xp=11,
                    inventory={'lockpickTools':True}, story={'firstNightWarningSeen':True, 'riverDiveLearned':True},
                    villagePosition={'x':1301,'y':574,'face':'up'})
        page.add_init_script(f"""if (!sessionStorage.reedglassTest) {{
          sessionStorage.reedglassTest=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}""")
        page.goto(base+'/village-2d/', wait_until='domcontentloaded', timeout=65000)
        cave = page.locator('#cave-button')
        room = page.locator('.rg-room')
        expect(cave).to_be_visible(timeout=45000)

        def tap(label):
            room.get_by_role('button', name=label, exact=True).tap()

        def stage(name):
            expect(room).to_have_attribute('data-phase',name)

        def state():
            return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)

        def rest(clue, next_label):
            tap('Air pocket');stage('rest')
            expect(room.get_by_text('Air 3/3',exact=True)).to_be_visible()
            tap('Back to result')
            expect(room.locator('.rg-clue')).to_contain_text(clue)
            expect(room.get_by_role('button', name=next_label, exact=True)).to_be_focused()

        cave.tap();stage('arrival')
        tap('Follow lantern');stage('drift')
        # Lose a bubble on purpose, then park the ring with the same controls.
        tap('Release lantern');stage('drift-result')
        expect(room.get_by_text('Air 2/3',exact=True)).to_be_visible()
        rest('swept past','Try lantern again');stage('drift-result')
        tap('Try lantern again')
        for leg, delta in enumerate([3,-4,2]):
            for _ in range(abs(delta)):tap('Move ring one knot ' + ('right' if delta>0 else 'left'))
            if leg == 1:
                original = room.locator('#rg-number').inner_text()
                tap('Air pocket');tap('Try lantern')
                expect(room.locator('#rg-number')).to_have_text(original)
            tap('Release lantern');stage('drift-result')
            label = 'Enter Bell Nursery' if leg==2 else 'Follow next current'
            if leg==0:rest('caught the lantern',label)
            tap(label)
        assert state()['story']['reedglassCave']['lineTied'] is True
        stage('arrival');tap('Load shell baskets');stage('load')
        for lift, (baskets, each) in enumerate([(3,3),(2,7)]):
            tap('3 shells')
            for i in range(baskets):
                for _ in range(each//3):room.locator(f'[data-act="basket-{i}"]').tap()
            if each%3:
                tap('1 shell')
                for i in range(baskets):room.locator(f'[data-act="basket-{i}"]').tap()
            tap('Lift bell');stage('bell-result')
            label = 'Lift the bell higher' if lift==0 else 'See shell print'
            rest('hatchling swims out' if lift==0 else 'brood swims free',label)
            expect(room.locator('.rg-proof')).to_be_visible()
            tap(label)
        stage('complete')
        expect(room.get_by_text('Shell prints · 1/3',exact=True)).to_be_visible()
        expect(room.get_by_text('Ripple',exact=True)).to_be_visible()
        earned = state()
        assert earned['story']['reedglassCave']=={'lineTied':True,'prints':{'Ripple':True}}
        assert (earned['gold'],earned['xp'],earned['inventory'])==(19,11,seed['inventory'])
        tap('↑ Surface');expect(cave).to_be_focused()
        page.reload(wait_until='domcontentloaded',timeout=65000)
        cave.tap(timeout=45000);stage('arrival')
        expect(room.get_by_role('button',name='Enter Bell Nursery',exact=True)).to_be_visible()
        expect(room.get_by_text('Ripple',exact=True)).to_be_visible()
        assert state()['story']['reedglassCave']==earned['story']['reedglassCave']
        assert not errors,errors
        print(f'PASS {w}×{h}: rest preserves puzzle and success/miss results, full nursery, one print and reload.',flush=True)


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch={'executable_path':os.getenv('WM_CHROME')}
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_REEDGLASS_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width,height in [(393,852),(320,680)]:
        play(browser,base,width,height)
    browser.close()
