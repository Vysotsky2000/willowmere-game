"""A slow opening battle dependency must not hide the recovery controls."""
import json
from contextlib import suppress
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
    for width, height, action in ((393, 852, 'finish'), (320, 680, 'return')):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True)
        page = ctx.new_page()
        errors, held = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        save = {'started':True, 'className':'Fighter', 'hp':7, 'xp':17, 'gold':9, 'horrorQuiet':True,
                'story':{'healerRescued':True}}
        page.add_init_script(f"""if(!sessionStorage.wmSlowCombat) {{
          sessionStorage.wmSlowCombat=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
        }}""")
        page.route('**/battle-music.js*', lambda route: held.append(route)
                   if '/combat/' in route.request.frame.url else route.continue_())
        page.goto(base + '/combat/?villageEncounter=crow', wait_until='commit')
        help_panel = page.get_by_role('heading', name='Battle didn’t open')
        expect(help_panel).to_be_in_viewport(timeout=10000)
        assert len(held) == 1
        expect(page.get_by_role('button', name='Retry battle')).to_be_enabled()
        if action == 'finish':
            held.pop().continue_()
            expect(help_panel).not_to_be_visible()
            expect(page.locator('#combat-question [data-combat-answer]').first).to_be_enabled()
            assert page.evaluate('WillowmereBattleMusic.status().battle') == 'crow'
        else:
            page.get_by_role('link', name='Return to Willowmere').tap()
            expect(page).to_have_url(base + '/village-2d/')
            expect(page.locator('#village-map')).to_be_enabled()
        actual = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        assert all(actual[k] == save[k] for k in ('hp', 'xp', 'gold'))
        assert actual['story']['healerRescued'] is True
        assert not errors, errors
        print(f'PASS {width}px: stalled audio exposes recovery; {action} with intact progress', flush=True)
        for request in held:
            with suppress(Exception):
                request.abort()
        ctx.close()

    browser.close()
