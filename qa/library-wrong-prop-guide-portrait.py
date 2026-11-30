"""A wrong library object gives a real walk to the correct next object."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    origin = os.getenv('WM_LIBRARY_WRONG_PROP_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    cases = (
        (510, 610, {}, 'Listen at the whispering shelf', 'Walk to the open book', 'Read the open book'),
        (802, 335, {'libraryPageRead': True}, 'Open the archive cabinet', 'Walk to the whispering shelf', 'Listen at the whispering shelf'),
        (510, 610, {'libraryPageRead': True, 'libraryShadeDefeated': True}, 'Listen at the whispering shelf', 'Walk to the archive cabinet', 'Open the archive cabinet'),
    )
    for w, h in ((393, 852), (320, 680)):
        for x, y, flags, wrong, walk, correct in cases:
            with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True,
                                     reduced_motion='reduce') as context:
                p = context.new_page()
                p.on('response', lambda response: os._exit(49) if response.status == 429 else None)
                seed = dict(started=True, hp=6, maxHp=6, xp=20, gold=4, horrorQuiet=True,
                            libraryPosition=dict(x=x, y=y, face='up'),
                            story=dict(healerRescued=True, tavernQuestComplete=True, libraryVisited=True,
                                       libraryScareSeen=True, libraryArchiveEchoSeen=True, **flags))
                p.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
                    localStorage.setItem('math-quest-willowmere-v3', {json.dumps(json.dumps(seed))});""")
                p.goto(origin+'/house-books/', wait_until='domcontentloaded', timeout=45000)
                interact = p.locator('#interact')
                expect(interact).to_have_text(wrong, timeout=18000)
                interact.tap()
                step = p.locator('#dialog-shade').get_by_role('button', name=walk, exact=True)
                expect(step).to_be_visible()
                assert step.bounding_box()['height'] >= 44
                p.get_by_role('button', name='Step back', exact=True).tap()
                expect(interact).to_have_text(wrong)
                interact.tap()
                step.tap()
                expect(interact).to_have_text(correct, timeout=12000)
                expect(p.locator('#dialog-shade')).not_to_be_visible()
                xp = p.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3')).xp")
                assert xp == 20
                print(f'PASS {w}×{h}: {wrong} → {walk} → {correct}', flush=True)
