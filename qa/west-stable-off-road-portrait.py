"""An off-road West Stable tap tells the player what to do inside the Map."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
import re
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
    base = os.getenv('WM_STABLE_MAP_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True)
        p = ctx.new_page()
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        s = {'started':True, 'hp':7, 'xp':17, 'gold':9, 'horrorQuiet':True,
            'story':dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete',
                'outfitterQuestComplete','cottageComplete','alchemistWorkshopComplete',
                'gardenRootsComplete','sluiceWardenDefeated'),True),
            'inventory':{'millRootToken':True},'villagePosition':{'x':1030,'y':868,'face':'left'}}
        p.add_init_script(f"""if(!sessionStorage.wmOffRoad){{
            sessionStorage.wmOffRoad='1';
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});
        }}""")
        p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
        expect(p.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'),timeout=45000)
        p.locator('#village-map').tap()
        p.get_by_role('button',name='Follow road to West Stable · Optional',exact=True).tap()
        expected='Close the map and walk to a cobbled road. Then try again.'
        hint=p.locator('#west-stable-road-status')
        expect(hint).to_have_text(expected,timeout=5000)
        expect(hint).to_be_in_viewport()
        assert p.locator('#world').get_attribute('data-route')=='0'
        expect(p.get_by_role('heading',name='Village Map')).to_be_visible()
        p.locator('#sheet-close').tap()
        p.locator('#village-map').tap()
        expect(p.locator('#west-stable-road-status')).to_be_empty()
        saved=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
        assert saved['gold']==9 and saved['xp']==17 and saved['story']==s['story']
        assert not errors, errors
        print(f'PASS {width}px off-road action: visible Map guidance and no save or route change',flush=True)
        ctx.close()
    browser.close()
