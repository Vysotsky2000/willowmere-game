"""Torren's own dialogue directs the hero to the correct repair bench."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAVE = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    base = os.getenv('WM_TORREN_DIRECTIONS_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        for resumed in (False, True):
            with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True,
                                     reduced_motion='reduce' if w == 320 else 'no-preference') as ctx:
                p = ctx.new_page()
                p.on('response', lambda response: os._exit(49) if response.status == 429 else None)
                s = dict(started=True, gold=14, xp=12, inventory={'libraryRootMap': True},
                         story=dict(healerRescued=True, tavernQuestComplete=True, libraryQuestComplete=True,
                                    shopDoorOpen=True, forgeRescue='free', torrenNightSeen=True, outfitterStage=int(resumed)))
                if resumed:
                    s['story']['outfitterQuest'] = 'active'
                p.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
                  localStorage.setItem('{SAVE}', {json.dumps(json.dumps(s))});""")
                p.goto(base+'/shop/', wait_until='domcontentloaded', timeout=40000)
                inspect = p.locator('#inspect')
                expect(inspect).to_have_text('Talk to Torren')
                inspect.tap()
                ask = 'About the missing buckles…' if resumed else 'Can I help repair something?'
                p.get_by_role('button', name=ask, exact=True).tap()
                go = p.get_by_role('button', name='Go to the old armour' if resumed else 'Go to the chipped swords', exact=True)
                expect(go).to_be_visible()
                go.tap()
                bench = p.locator('.repair-bench')
                expect(bench).to_be_visible(timeout=15000)
                expect(bench.locator('#repair-title')).to_have_text('Mend the chain shirt' if resumed else 'Fasten the buckles')
                final = p.evaluate('key=>JSON.parse(localStorage.getItem(key))', SAVE)
                assert final['xp'] == 12 and final['gold'] == 14 and final['story']['outfitterStage'] == int(resumed)
                print(f'PASS {w}×{h}: Torren directs to {"armour" if resumed else "swords"}, repair still unsolved',flush=True)
