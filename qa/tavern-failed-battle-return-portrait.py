"""A missing battle dependency returns to the exact tavern spot without a referrer."""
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

    def end_headers(self):
        self.send_header('Referrer-Policy', 'no-referrer')
        super().end_headers()


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_TAVERN_BATTLE_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    for w, h, boss, x, y in ((393, 852, False, 455, 335), (320, 680, True, 799, 1290)):
        with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                                 has_touch=True, reduced_motion='reduce') as ctx:
            if base.startswith('https:'):
                def hide_referrer(route):
                    response = route.fetch()
                    if response.status == 429:
                        os._exit(49)
                    route.fulfill(response=response, headers={**response.headers, 'referrer-policy': 'no-referrer'})
                ctx.route('**/tavern/', hide_referrer)
            page = ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            battle_url = base+'/combat/?villageEncounter='+('rat-duke' if boss else 'cellar-rats')
            expected = 'Search the sacks at the bottom right.' if boss else 'Search the cellar door at the back.'
            state = {'started': True, 'className': 'Fighter', 'hp': 7, 'xp': 24, 'gold': 11,
                     'horrorQuiet': True, 'tavernPosition': {'x': x, 'y': y},
                     'story': {'healerRescued': True, 'tavernVisited': True,
                               'tavernDoorOpen': True, 'tavernRatScoutsDefeated': boss}}
            page.add_init_script(f"""if (!sessionStorage.tavernBattleSeed) {{
              sessionStorage.tavernBattleSeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
            page.route('**/profile-saves.js*', lambda r: r.abort() if '/combat/' in r.request.frame.url else r.continue_())
            page.goto(base+'/tavern/', wait_until='domcontentloaded')
            hint, scene = page.locator('#hint'), page.locator('#scene')
            expect(hint).to_have_text(expected)
            expect(scene).to_have_attribute('data-hero', f'{x},{y}')
            page.locator('#interact').tap()
            if boss:
                page.get_by_role('button', name='Challenge Duke Gnaw', exact=True).tap()
            expect(page).to_have_url(battle_url)
            assert page.evaluate('document.referrer') == ''
            panel = page.get_by_role('heading', name='Battle didn’t open')
            expect(panel).to_be_visible()
            link = page.get_by_role('link', name='Return to the room')
            expect(link).to_have_attribute('href', '/tavern/')
            if out := os.getenv('WM_TAVERN_BATTLE_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-battle-help.png')
            link.tap()
            expect(page).to_have_url(base+'/tavern/')
            expect(scene).to_have_attribute('data-hero', f'{x},{y}')
            expect(hint).to_have_text(expected)
            assert not page.evaluate("sessionStorage.getItem('willowmere-tavern-combat')")
            actual = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
            assert all(actual[k] == state[k] for k in ('hp', 'xp', 'gold'))
            assert all(actual['story'][k] == v for k, v in state['story'].items())
            page.goto(base+'/combat/?villageEncounter=crow', wait_until='domcontentloaded')
            expect(panel).to_be_visible()
            expect(page.get_by_role('link', name='Return to Willowmere')).to_have_attribute('href', '/village-2d/')
            print(f'PASS {w}: failed tavern battle returns to the original room, clue and position without a referrer.', flush=True)
    browser.close()
