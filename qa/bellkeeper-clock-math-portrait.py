"""Play three knock equations, including a mistake and a reload, via the actual room."""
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
    base = os.getenv('WM_BELL_CLOCK_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True) as ctx:
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            initial = dict(started=True, xp=23, gold=17, hp=4, stats={'DEX': 8},
                           skills={'Open Lock': 0}, cottagePosition={'x': 493, 'y': 442},
                           story=dict(outfitterQuestComplete=True, cottageVisited=True, cottageJournalRead=True))
            page.add_init_script(f"""if(!localStorage.getItem('{KEY}')){{
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(initial))});
            }}""")
            page.goto(base+'/forest-cottage/', wait_until='domcontentloaded')
            enter = page.get_by_role('button', name='Examine the stopped clock')
            clock = page.locator('dialog.clock-echo')
            dial = clock.get_by_role('slider', name='Clock hand')
            equation = clock.locator('#echo-equation')
            hint = clock.locator('#echo-hint')

            def save():
                return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

            def choose(hour):
                numeral = clock.locator(f'[data-hour="{hour}"]')
                box = numeral.bounding_box()
                page.touchscreen.tap(box['x'] + box['width']/2, box['y'] + box['height']/2)
                expect(dial).to_have_attribute('aria-valuenow', str(hour))
                button = clock.get_by_role('button', name=f'Set to {hour}')
                expect(button).to_be_in_viewport()
                assert button.bounding_box()['height'] >= 44
                button.tap()

            if folder := os.getenv('WM_BELL_CLOCK_SHOTS'):
                Path(folder).mkdir(parents=True, exist_ok=True)
            enter.tap()
            expect(clock.get_by_text('Solve. Tap the answer on the clock.', exact=True)).to_be_visible()
            for stage in range(3):
                expect(equation).to_be_in_viewport()
                expect(dial).to_be_in_viewport()
                assert equation.bounding_box()['y'] < dial.bounding_box()['y']
                expr = equation.inner_text()
                numbers = [int(n) for n in re.findall(r'\d+', expr)]
                assert len(numbers) == (2 if stage == 0 else 3)
                answer = numbers[0]-numbers[1] if stage == 0 else numbers[0]*numbers[1]-numbers[2]
                if stage == 1:
                    choose(5 if answer != 5 else 4)
                    expect(hint).to_contain_text('Multiply first.')
                    expect(equation).to_have_text(expr)
                    assert save()['story']['cottageClockEcho'] == {'catches': 1, 'careful': 0, 'missed': True}
                    page.reload(wait_until='domcontentloaded')
                    enter.tap()
                    expect(equation).to_have_text(expr)
                    expect(hint).to_contain_text('Try again.')
                if folder and stage == 1:
                    page.wait_for_timeout(350)  # allow Android touch feedback to fade before capture
                    page.screenshot(path=Path(folder)/f'{w}.png')
                choose(answer)
                assert save()['story']['cottageClockEcho']['catches'] == stage+1
                assert not save()['story'].get('cottageClockSet')
            expect(equation).to_be_hidden()
            turn = clock.get_by_role('button', name='Turn the winding key')
            page.evaluate('Math.random=()=>0')
            turn.tap()
            expect(clock.get_by_text('Lock held', exact=False)).to_be_visible()
            assert save()['story']['cottageClockEcho'] == {'catches': 3, 'careful': 1, 'missed': False}
            page.evaluate('Math.random=()=>.95')
            clock.get_by_role('button', name='Turn the key again').tap()
            expect(clock.get_by_role('heading', name='The clock breathes again')).to_be_visible()
            assert save()['story']['cottageClockSet'] and save()['xp'] == initial['xp']+3
            clock.get_by_role('button', name='Go to the mirror').tap()
            expect(page.get_by_role('button', name='Lift the mirror cloth')).to_be_visible(timeout=8000)
            assert not errors, errors
            print(f'PASS {w}×{h}: equations before dial; visible taps; wrong answer and reload; key failure, retry, mirror route', flush=True)
    browser.close()
