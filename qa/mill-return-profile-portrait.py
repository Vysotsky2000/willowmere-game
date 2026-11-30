"""Old Mill return belongs to the hero who actually entered the duel."""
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
MARKER = 'willowmere-sluice-return'
FLAGS = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
         'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete',
         'gardenRootsComplete', 'sluiceWardenDefeated')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, base, size, switch):
    w, h = size
    ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
    with ctx:
        first = dict(started=True, hp=4, maxHp=4, horrorQuiet=True, story=dict.fromkeys(FLAGS, True),
                     villagePosition=dict(x=978, y=554, face='up'))
        second = dict(started=True, hp=4, maxHp=4, horrorQuiet=True,
                      villagePosition=dict(x=787, y=544, face='down'))
        page = ctx.new_page()
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        page.add_init_script(f"""if (!sessionStorage.wmMillReturnFixture){{
          sessionStorage.wmMillReturnFixture=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(first))});
          localStorage.setItem('{KEY}-slot-2',{json.dumps(json.dumps(second))});
        }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        world = page.locator('#world')
        expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        page.locator('#interact').tap()
        page.get_by_role('button', name='Take the stairs under the waterwheel').tap()
        expect(page).to_have_url(base + '/sluice-warden/')
        owner = page.evaluate('key=>JSON.parse(sessionStorage.getItem(key)).save', MARKER)
        assert owner == KEY, owner
        if switch:
            other = ctx.new_page()
            other.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            other.goto(base + '/village-2d/', wait_until='domcontentloaded')
            assert other.evaluate('WillowmereProfiles.activate(2)')
            other.close()
        page.get_by_role('button', name='Leave', exact=True).tap()
        expect(page).to_have_url(base + '/village-2d/')
        expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        pos = page.evaluate('()=>[willowmereDiagnostics.heroX,willowmereDiagnostics.heroY]')
        assert pos == ([787, 544] if switch else [978, 554]), pos
        assert page.evaluate('key=>sessionStorage.getItem(key)', MARKER) is None
        print(f'PASS {w}: return from the duel with switch={switch}.', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        opts = dict(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        if trust := os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
        browser = pw.chromium.launch(**opts)
        base = os.getenv('WM_MILL_RETURN_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        check(browser, base, (393, 852), True)
        check(browser, base, (320, 680), False)
        browser.close()
