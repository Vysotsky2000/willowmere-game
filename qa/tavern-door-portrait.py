"""Play the tavern entrance on disposable touch saves, including no lockpicks."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

KEY = 'math-quest-willowmere-v3'
ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    options = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**options)

    for width, height in ((393, 852), (320, 680)):
        for has_picks in (False, True):
            ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True, reduced_motion='reduce')
            page = ctx.new_page()
            page.set_default_timeout(12000)
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            seed = dict(started=True, story={'healerRescued': True}, inventory={'lockpickTools': has_picks},
                        xp=17, hp=4, maxHp=6, level=1, horrorQuiet=True,
                        villagePosition={'x': 557, 'y': 308, 'face': 'up'})
            page.add_init_script(f'''if (!sessionStorage.wmSeeded) {{
                sessionStorage.wmSeeded=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            }}''')
            page.goto(base + '/village-2d/' + os.getenv('WM_QUERY', ''), wait_until='domcontentloaded', timeout=65000)
            expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)

            def button(name):
                return page.get_by_role('button', name=name, exact=True)

            def read():
                return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

            page.locator('#interact').tap()
            sheet = page.locator('#sheet-content')
            expect(sheet.get_by_role('heading', name='The Lantern Tavern · Barred')).to_be_visible()
            pick = button('Pick the iron lock · Open Lock')
            force = button('Break down the planks · Strength')
            expect(force).to_be_in_viewport()
            if has_picks:
                expect(pick).to_be_in_viewport()
                expect(sheet.locator('.quest-speech')).to_have_text('Pick the lock or break the planks to reach Mara.')
                pick.tap()
            else:
                expect(pick).to_have_count(0)
                expect(force).to_have_class('primary')
                expect(sheet.locator('.quest-speech')).to_have_text('No lockpicks? Break the planks to reach Mara.')
                if shots := os.getenv('WM_TAVERN_SHOTS'):
                    page.screenshot(path=f'{shots}-{width}.png')
                force.tap()

            def roll(test_random):
                panel = page.locator('.wm-check-overlay')
                expect(panel).to_contain_text('Open Lock' if has_picks else 'Strength')
                page.evaluate('(n)=>{window.testRandom=Math.random;Math.random=()=>n}', test_random)
                for q in panel.locator('[data-q]').all():
                    a, b = map(int, re.findall(r'\d+', q.inner_text()))
                    q.tap()
                    panel.get_by_role('button', name=f'Answer {a * b}', exact=True).tap()
                page.evaluate('()=>{Math.random=window.testRandom;delete window.testRandom}')
                expect(panel).to_have_count(0)

            def still_barred():
                saved = read()
                assert saved['xp'] == 17 and not saved['story'].get('tavernDoorOpen')
                assert not saved.get('completed', {}).get('boardedDoor-tavern')

            roll(0.001)
            expect(sheet.get_by_role('heading', name='The Lantern Tavern · Still barred')).to_be_visible()
            expect(button('Try the other method')).to_have_count(int(has_picks))
            still_barred()

            if not has_picks:
                page.evaluate("""() => {
                    window.wmDoorWrite = Storage.prototype.setItem;
                    Storage.prototype.setItem = function(key, value) {
                        if (this === localStorage && key === 'math-quest-willowmere-v3' &&
                            JSON.parse(value).story?.tavernDoorOpen)
                            throw new DOMException('Simulated blocked save write', 'QuotaExceededError');
                        return window.wmDoorWrite.call(this, key, value);
                    };
                }""")
                button('Try again').tap()
                roll(0.999)
                expect(sheet.locator('.quest-speech')).to_have_text('Could not save your progress. Try again.')
                expect(button('Enter the tavern')).to_have_count(0)
                still_barred()
                page.evaluate('Storage.prototype.setItem=window.wmDoorWrite;delete window.wmDoorWrite')

            retry = button('Try again')
            expect(retry).to_be_in_viewport()
            retry.tap()
            roll(0.999)
            enter = button('Enter the tavern')
            expect(enter).to_be_in_viewport()
            assert read()['xp'] == 19 and read()['story']['tavernDoorOpen']
            enter.tap()
            expect(page).to_have_url(re.compile(r'/tavern/\?build='))
            assert read()['xp'] == 19 and read()['completed']['boardedDoor-tavern']
            ctx.close()
            print(f'PASS {width}×{height}, lockpicks={has_picks}: real tavern door, available actions, shared checks.')
    browser.close()
