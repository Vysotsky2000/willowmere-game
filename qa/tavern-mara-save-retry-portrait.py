"""Re-enter after the Moon Shade and retry Mara’s reward on disposable touch saves."""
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
        ctx = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
        page = ctx.new_page()
        page.set_default_timeout(12000)
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        seed = {'started': True, 'className': 'Fighter', 'hp': 12, 'maxHp': 12, 'weapon': 1, 'xp': 20, 'gold': 0, 'horrorQuiet': True, 'villagePosition': {'x': 557, 'y': 308, 'face': 'up'}, 'tavernPosition': {'x': 646, 'y': 515},
                'story': {'healerRescued': True, 'tavernDoorOpen': True, 'tavernVisited': True,
                          'tavernRatScoutsDefeated': True, 'tavernRatsCleared': True, 'tavernClueRead': True, 'tavernShadeCleared': True}}
        page.add_init_script(f'''if(!sessionStorage.wmTavernSeed){{
            sessionStorage.wmTavernSeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}''')
        def enter_from_village():
            expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
            door=page.locator('#interact')
            if not door.is_visible():
                page.locator('#village-map').tap(timeout=45000)
                page.get_by_role('button', name=re.compile(r'^Follow road to .*Lantern Tavern$')).first.tap()
            expect(door).to_be_visible(timeout=35000)
            door.tap()
            expect(page).to_have_url(re.compile(r'/tavern/'), timeout=15000)
        page.goto(base+'/village-2d/', wait_until='domcontentloaded', timeout=65000)
        enter_from_village()
        hint = page.locator('#hint')
        interact = page.locator('#interact')

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

        expect(interact).to_have_text('Speak to Mara')
        xp,gold=read()['xp'],read()['gold']
        page.locator('#leave').tap()
        expect(page).to_have_url(base+'/village-2d/')
        page.reload(wait_until='domcontentloaded')
        enter_from_village()
        expect(hint).to_have_text('Speak to Mara.')
        assert read()['story']['tavernShadeCleared'] and not read()['story']['tavernQuestComplete']
        assert (read()['xp'],read()['gold'])==(xp,gold)
        expect(interact).to_have_text('Speak to Mara',timeout=20000)
        page.evaluate("""() => {
            window.wmMaraWrite=Storage.prototype.setItem;
            Storage.prototype.setItem=function(k,v){
                if(this===localStorage && k==='math-quest-willowmere-v3' && JSON.parse(v).story?.tavernQuestComplete)
                    throw new DOMException('Simulated storage failure','QuotaExceededError');
                return window.wmMaraWrite.call(this,k,v);
            };
        }""")
        interact.tap()
        for _ in range(2):
            expect(page.locator('#dialog-text')).to_have_text('Your reward couldn’t save. Try again.')
            expect(button('Got it')).to_have_count(0)
            assert not read()['story'].get('tavernQuestComplete')
            assert (read()['xp'],read()['gold']) == (xp,gold)
            button('Retry save').tap()
        page.evaluate('() => { Storage.prototype.setItem=window.wmMaraWrite; }')
        button('Retry save').tap()
        expect(page.locator('#dialog-text')).to_have_text('Our candle is steady. I saw that silver trail in the open book at the House of Books.')
        button('Got it').tap()
        assert read()['xp']==xp+14 and read()['gold']==gold+12
        page.reload(wait_until='domcontentloaded')
        expect(interact).to_have_text('Speak to Mara')
        interact.tap()
        expect(page.locator('#dialog-text')).to_contain_text('The candle is safe.')
        assert (read()['xp'],read()['gold'])==(xp+14,gold+12)
        assert read()['story']['tavernQuestComplete']
        ctx.close()
        print(f'PASS {width}×{height}: return to Mara survives village exit and reload; denied saves award nothing; retry pays once.')
    browser.close()
