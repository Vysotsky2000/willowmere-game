"""Focused cottage controls are not replaced by nearby interactions."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
STATE = {'started': True, 'hp': 4, 'xp': 14, 'gold': 17,
         'story': {'outfitterQuestComplete': True, 'cottageVisited': True},
         'cottagePosition': {'x': 292, 'y': 548}}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    base = os.getenv('WM_COTTAGE_KEYBOARD_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    browser = pw.chromium.launch(**launch)
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,
                                 is_mobile=True,reduced_motion='reduce') as ctx:
            page = ctx.new_page()
            errors = []
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:os._exit(49) if r.status==429 else None)
            page.add_init_script(f"""if (!sessionStorage.cottageKeySeed) {{
              sessionStorage.cottageKeySeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(STATE))});
            }}""")
            page.goto(base+'/forest-cottage/',wait_until='domcontentloaded')
            journal = page.get_by_role('button',name='Read workbench journal')
            journal_title = page.get_by_role('heading',name='Ilya’s journal · The last night')
            shade = page.locator('#dialog-shade')
            expect(journal).to_be_visible(timeout=25000)
            save=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            # Normal focused controls work even when the journal is in reach.
            page.get_by_role('button',name='✦ Hero').press('Space')
            expect(page.get_by_role('button',name='Attributes and skills')).to_be_visible()
            expect(journal_title).to_be_hidden()
            assert not save()['story'].get('cottageJournalRead')
            if out:=os.getenv('WM_COTTAGE_KEYBOARD_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-hero.png')
            page.keyboard.press('Escape')
            expect(shade).to_be_hidden()
            page.get_by_role('button',name='Open hero collection and equipment').press('Enter')
            pack=page.get_by_role('dialog',name='Hero collection and equipment')
            expect(pack).to_be_visible()
            page.keyboard.press('Escape')
            expect(pack).to_be_hidden()
            expect(journal).to_be_visible()
            assert not save()['story'].get('cottageJournalRead') and save()['xp']==14
            # The focused action and the room shortcut still work.
            journal.press('Enter')
            expect(journal_title).to_be_visible()
            page.keyboard.press('Escape')
            page.locator('#joystick').focus()
            page.keyboard.press('Space')
            expect(journal_title).to_be_visible()
            page.keyboard.press('Escape')
            expect(shade).to_be_hidden()
            page.get_by_role('button',name='↶ Village').press('Enter')
            expect(page).to_have_url(base+'/village-2d/',timeout=25000)
            stored=save()
            assert stored['story'].get('cottageJournalRead') and stored['gold']==17 and stored['xp']==16,stored
            assert not errors,errors
            print(f'PASS {w}: Hero, journal, room shortcut and Village work from the keyboard; only deliberate journal reading advances the quest.',flush=True)
    browser.close()
