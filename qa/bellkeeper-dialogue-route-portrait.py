"""The Bellkeeper's dialogue actions walk to the named prop without using it."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
CASES = [
    ({}, (493, 498), 'Examine the stopped clock', 'Go to the journal', 'Read workbench journal'),
    ({'cottageJournalRead': True, 'cottageClockSet': True}, (666, 489),
     'Lift the mirror cloth', 'Go to the blue handbell', 'Examine the blue handbell'),
    ({'cottageJournalRead': True, 'cottageClockSet': True, 'cottageMirrorHeard': True,
      'cottageBellTuned': True, 'cottageShadeDefeated': True}, (176, 1298),
     'Examine the blue handbell', 'Go to Ilya', 'Talk to Ilya Thorn'),
]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_BELL_ROUTE_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        for flags, at, interact, action, target in CASES:
            with browser.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True,
                                     reduced_motion='reduce') as ctx:
                p = ctx.new_page()
                errors = []
                p.on('pageerror', lambda error: errors.append(str(error)))
                state = dict(started=True, gold=17, xp=11, cottagePosition=dict(x=at[0], y=at[1]),
                             story=dict(cottageVisited=True, outfitterQuestComplete=True, **flags))
                p.add_init_script(f"""if (!sessionStorage.dialogueRouteSeed) {{
                    sessionStorage.dialogueRouteSeed = '1';
                    localStorage.setItem('willowmere-selected-character-v1','1');
                    localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
                }}""")
                p.goto(base + '/forest-cottage/', wait_until='domcontentloaded', timeout=45000)
                p.get_by_role('button', name=interact, exact=True).tap(timeout=30000)
                before = p.evaluate('k=>{const s=JSON.parse(localStorage.getItem(k));return [Object.entries(s.story).filter(([,v])=>v).sort(),s.gold,s.xp]}', KEY)
                go = p.get_by_role('button', name=action, exact=True)
                expect(go).to_be_visible()
                box = go.bounding_box()
                assert box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= w + 1, box
                go.tap()
                expect(p.get_by_role('button', name=target, exact=True)).to_be_visible(timeout=22000)
                expect(p.locator('#dialog-shade')).to_be_hidden()
                after = p.evaluate('k=>{const s=JSON.parse(localStorage.getItem(k));return [Object.entries(s.story).filter(([,v])=>v).sort(),s.gold,s.xp]}', KEY)
                assert after == before, (target, before, after)
                assert not errors, errors
        print(f'PASS {w}: journal, handbell and Ilya dialogue routes, no automatic interactions or rewards', flush=True)
    browser.close()
