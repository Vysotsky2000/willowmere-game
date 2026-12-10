"""Find the active clapper quest from Village Map and finish its normal touch journey."""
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

    def copyfile(self, source, out):
        try:
            super().copyfile(source, out)
        except (BrokenPipeError, ConnectionResetError):
            pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_DIVE_SURFACE_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True,
                                 reduced_motion='reduce' if w == 320 else 'no-preference') as ctx:
            page = ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            seed = {'started': True, 'horrorQuiet': True, 'level':4, 'winCount':12, 'roamWins':10, 'hp': 4, 'maxHp': 8, 'gold': 11, 'xp': 5, 'skills': {'Swim': 4},
                    'inventory': {'riverClam': 1}, 'villagePosition': {'x': 1253, 'y': 611, 'face': 'up'},
                    'story': {'firstNightWarningSeen': True, 'gardenRootsComplete': True, 'healerRescued': True,
                              'riverDiveLearned': True, 'thirdStepRecovery': 'looking'}}
            page.add_init_script(f"""if (!sessionStorage.diveReloadSeed) {{
                sessionStorage.diveReloadSeed=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            }} if(location.pathname==='/village-2d/') Math.random=()=>.51;""")
            page.goto(base+'/village-2d/', wait_until='domcontentloaded')
            panel = page.get_by_role('dialog', name='Under the river')
            hint = page.locator('#message')
            turn_in = page.get_by_role('button', name='Return clapper', exact=True)
            read = lambda: page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)

            expect(page.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'),timeout=35000)
            expect(page.locator('#dive-button')).to_be_hidden()
            page.locator('#village-map').tap()
            quest=page.get_by_role('region',name='The Third Step',exact=True)
            expect(quest).to_contain_text('Find the brass clapper')
            quest.get_by_role('button',name='Follow road to the riverbank',exact=True).tap()
            expect(hint).to_have_text('Following the road to the riverbank…')
            page.reload(wait_until='domcontentloaded')
            page.get_by_role('button',name='Resume to the riverbank',exact=True).tap()
            expect(page.locator('#dive-button')).to_be_visible(timeout=65000)
            page.locator('#dive-button').tap(timeout=20000)
            page.get_by_role('dialog',name='Tucked river entry').get_by_role('button',name='Skip').tap()
            expect(panel).to_have_attribute('data-phase','descent')
            expect(panel.locator('.wm-dive-question')).to_be_visible()
            a,op,b=panel.locator('.wm-dive-question').inner_text().split()
            a,b=int(a),int(b)
            answer={'×':a*b,'+':a+b,'−':a-b}[op]
            panel.locator('[data-dive-answer]').filter(has_not_text=re.compile('^'+str(answer)+'$')).first.tap()
            expect(panel.get_by_text('The current pulls you back.')).to_be_visible()
            panel.get_by_role('button',name='Surface now',exact=True).tap()
            expect(panel).to_be_hidden(timeout=7000)
            assert read()['story']['thirdStepRecovery']=='looking' and read()['inventory']['riverClam']==1
            seed['villagePosition'] = {'x':1301,'y':574,'face':'up'}
            print(f'PASS {w}: normal map walk reaches Dive; wrong stroke and voluntary surfacing award nothing',flush=True)

            def stroke():
                a, op, b = panel.locator('.wm-dive-question').inner_text().split()
                a, b = int(a), int(b)
                n = {'×': a*b, '+': a+b, '−': a-b}[op]
                panel.get_by_role('button', name=str(n), exact=True).tap()

            def collect_and_ascend():
                page.locator('#dive-button').tap(timeout=20000)
                page.get_by_role('dialog', name='Tucked river entry').get_by_role('button', name='Skip').tap()
                expect(panel).to_have_attribute('data-phase', 'descent')
                for _ in range(4):
                    stroke()
                expect(panel).to_have_attribute('data-phase', 'bed')
                for name in ('Lift the clapper', 'Gather a river clam', 'Swim up'):
                    panel.get_by_role('button', name=name, exact=True).tap()
                expect(panel).to_have_attribute('data-phase', 'ascent')

            # An unfinished run does not award items on reload.
            collect_and_ascend()
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#dive-button')).to_be_visible(timeout=20000)
            expect(turn_in).to_be_hidden()
            expect(hint).to_have_text('Tap Dive to find the brass clapper.')
            assert read()['story']['thirdStepRecovery'] == 'looking'
            assert read()['inventory']['riverClam'] == 1

            # A failed landing write must not discard the solved dive or
            # pretend the clapper is on the bank. Retry only the save.
            collect_and_ascend()
            stroke()
            page.evaluate("""key => {
                window.restoreDiveStorage = Storage.prototype.setItem;
                Storage.prototype.setItem = function(k,v) {
                    if (this === localStorage && k === key && JSON.parse(v).story?.thirdStepRecovery === 'found')
                        throw new DOMException('Full', 'QuotaExceededError');
                    return window.restoreDiveStorage.call(this,k,v);
                };
            }""", KEY)
            stroke()
            retry = page.get_by_role('button', name='Retry saving', exact=True)
            expect(retry).to_be_visible(timeout=4000)
            retry.tap()
            expect(retry).to_be_visible()
            assert read()['story']['thirdStepRecovery'] == 'looking'
            assert read()['inventory']['riverClam'] == 1
            page.evaluate("() => { Storage.prototype.setItem=window.restoreDiveStorage; }")
            retry.tap()
            expect(retry).to_be_hidden()
            assert read()['story']['thirdStepRecovery'] == 'found'
            assert read()['inventory']['riverClam'] == 2
            # Restore only the disposable baseline for the independent
            # immediate-reload landing path below.
            page.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))", [KEY,seed])
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#dive-button')).to_be_visible(timeout=20000)

            # Trigger a real reload on the same JS task as the final stroke,
            # before the surface animation timer can expire.
            collect_and_ascend()
            stroke()
            page.evaluate("""() => {
                const panel=document.querySelector('.wm-current-dive');
                panel.addEventListener('click', () => {
                    if(panel.dataset.phase==='surfaced')location.reload();
                },{once:true});
            }""")
            with page.expect_navigation(wait_until='domcontentloaded'):
                stroke()
            expect(page.locator('#dive-button')).to_be_visible(timeout=20000)
            landed = read()
            assert landed['story']['thirdStepRecovery'] == 'found', landed['story']
            assert landed['inventory']['riverClam'] == 2, landed['inventory']
            assert all(landed[k] == seed[k] for k in ('hp', 'xp', 'gold'))
            if out := os.getenv('WM_DIVE_SURFACE_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-back-on-bank.png')
            page.reload(wait_until='domcontentloaded')
            assert read()['story']['thirdStepRecovery'] == 'found'
            assert read()['inventory']['riverClam'] == 2
            expect(page.locator('#dive-button')).to_be_visible(timeout=20000)
            expect(turn_in).to_be_visible()
            expect(hint).to_have_text('Tap Return clapper.')
            assert turn_in.bounding_box()['height'] >= 44
            page.locator('#village-map').tap()
            quest=page.get_by_role('region',name='The Third Step',exact=True)
            expect(quest).to_contain_text('Return the brass clapper')
            quest.get_by_role('button',name='Follow road to the riverbank',exact=True).tap()
            expect(hint).to_have_text('Tap Return clapper.')
            if out := os.getenv('WM_DIVE_SURFACE_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-turn-in-button.png')
            turn_in.tap()
            expect(panel).to_be_hidden()
            page.get_by_role('button', name='Leave the marker').tap()
            expect(turn_in).to_be_visible()
            expect(hint).to_have_text('Tap Return clapper.')
            assert read()['gold'] == seed['gold']
            turn_in.tap()
            page.get_by_role('button', name='Hang up the clapper').tap()
            assert read()['story']['thirdStepRecovery'] == 'returned'
            assert read()['gold'] == seed['gold'] + 4
            assert read()['inventory']['riverClam'] == 2
            page.get_by_role('button', name='Keep exploring').tap()
            expect(turn_in).to_be_hidden(timeout=4000)
            expect(hint).to_have_text('Riverbank: Fish, Swim or Dive.')
            expect(page.locator('#dive-button')).to_be_visible()
            page.locator('#village-map').tap()
            expect(page.get_by_role('region',name='The Third Step',exact=True)).to_have_count(0)
            assert not errors, errors
            print(f'PASS {w}: unfinished dive discards finds; reload on surfacing keeps the clapper and exactly one clam.', flush=True)
    browser.close()
