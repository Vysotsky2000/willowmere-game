"""Check that the village names Ilya's door, but doesn't unlock it early."""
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


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    base = os.getenv('WM_BELL_DOOR_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        context = browser.new_context(viewport=dict(width=width, height=height), has_touch=True,
                                      is_mobile=True, reduced_motion='reduce')
        for unlocked in (False, True):
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            story = dict(healerRescued=True, tavernQuestComplete=True, libraryQuestComplete=True,
                         shopDoorOpen=True, outfitterQuestComplete=unlocked)
            save = dict(started=True, horrorQuiet=True, story=story, inventory={'libraryRootMap': True},
                        villagePosition=dict(x=397, y=970, face='up'))
            page.add_init_script(f"""if(!sessionStorage.bellDoorSeed){{
              sessionStorage.bellDoorSeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}', {json.dumps(json.dumps(save))});
            }}""")
            page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=30000)
            door = page.get_by_role('button', name='Enter the Bellkeeper’s Cottage' if unlocked
                                    else 'Inspect the Bellkeeper’s cottage door', exact=True)
            expect(door).to_have_text('Enter cottage' if unlocked else 'Inspect cottage door', timeout=30000)
            box = door.bounding_box()
            assert box['width'] >= 44 and box['height'] >= 44 and box['x'] + box['width'] <= width
            door.tap()
            if unlocked:
                expect(page).to_have_url(base + '/forest-cottage/', timeout=30000)
                page.get_by_role('button', name='Search the workshop', exact=True).tap(timeout=30000)
                expect(page.locator('#hint')).to_have_text('Read the journal on the workbench.')
            else:
                expect(page.get_by_role('button', name='Return after helping Torren', exact=True)).to_be_visible()
                expect(page).to_have_url(base + '/village-2d/')
            assert not errors, errors
            page.close()
        context.close()
        print(f'PASS {width} Bellkeeper door named, locked until Torren, enters when unlocked', flush=True)
    browser.close()
