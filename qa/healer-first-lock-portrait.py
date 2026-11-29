"""Exercise the first lock and genuine battle loot through normal touch controls."""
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

def exercise(browser, base, size, legacy=False):
    with browser.new_context(viewport=dict(zip(('width', 'height'), size)),
                             has_touch=True, is_mobile=True) as ctx:
        page = ctx.new_page()
        page.set_default_timeout(17000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("if(location.pathname==='/village-2d/') Math.random=()=>0.25;")
        if legacy:
            state = {'started': True, 'hp': 4, 'level': 1, 'story': {}, 'inventory': {},
                     'villagePosition': {'x': 438, 'y': 563, 'face': 'up'}}
            page.add_init_script(f"""if(!sessionStorage.seeded){{
              sessionStorage.seeded=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        button = lambda name: page.get_by_role('button', name=name, exact=True)
        door = page.locator('#interact')
        objective = page.get_by_label('Current objective')
        if legacy:
            expect(door).to_be_visible()
            door.tap()
            expect(page.get_by_role('heading', name='The healer’s door is locked')).to_be_visible()
            if os.getenv('WM_HEALER_SHOTS'):
                page.screenshot(path=Path(os.environ['WM_HEALER_SHOTS'])/f'{size[0]}-locked-door.png')
            expect(button('Open Village Map')).to_be_visible()
            hunt = page.locator('#sheet-content').get_by_role('button', name='Find battles · Western lane')
        else:
            button('Create and play').first.tap()
            expect(page.locator('#message')).to_have_text('Tap Village Map, then Find battles to get lockpicks.')
            page.locator('#village-map').tap()
            hunt = objective.get_by_role('button', name='Find battles · Western lane')
        expect(hunt).to_be_visible()
        hunt.tap()
        page.wait_for_url('**/combat/**', timeout=30000)
        victory = button('Continue the adventure')
        question = page.locator('#combat-question .question')
        for _ in range(12):
            victory.or_(page.locator('[data-combat-answer]:enabled').first).wait_for(timeout=12000)
            if victory.is_visible():
                break
            a, op, b = re.search(r'(\d+)\s*([×+−-])\s*(\d+)', question.inner_text()).groups()
            a, b = int(a), int(b)
            answer = a*b if op == '×' else a+b if op == '+' else a-b
            page.locator(f'[data-combat-answer="{answer}"]:enabled').tap()
        expect(page.get_by_text('Found: Leather roll of lockpicks', exact=True)).to_be_visible()
        expect(page.get_by_text('Found: Map to the Healer’s Cottage', exact=True)).to_be_visible()
        victory.tap()
        page.wait_for_url('**/village-2d/**', timeout=20000)
        expect(page.locator('#message')).to_have_text('Tap Village Map. Follow the road to the healer’s door.')
        page.locator('#village-map').tap()
        objective.get_by_role('button', name='Follow road to Healer’s Cottage').tap()
        page.wait_for_function("""()=>{const w=document.querySelector('#world').dataset;
          const xy=w.hero?.split(',').map(Number);return xy&&w.route==='0'&&Math.hypot(xy[0]-438,xy[1]-563)<18}""", timeout=35000)
        door.tap()
        expect(button('Try the lock')).to_be_visible()
        before = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        assert before['inventory']['lockpickTools'] and before['inventory']['healerCottageMap']
        assert not before['story'].get('healerDoorOpen')
        button('Step away').tap()
        page.reload(wait_until='domcontentloaded', timeout=45000)
        expect(door).to_be_visible()
        door.tap()
        expect(button('Try the lock')).to_be_visible()
        after = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        for field in ('story', 'inventory', 'xp', 'gold'):
            assert before[field] == after[field], field
        assert not errors, errors
        print(f'PASS: {size[0]}×{size[1]}, '+('save at the locked door' if legacy else 'fresh profile')+
              ' → real first battle → both rewards → same locked cottage after reload', flush=True)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        base = os.getenv('WM_VILLAGE_BASE', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        settings = {'executable_path': os.getenv('WM_CHROME')}
        if os.getenv('WM_TRUST_HOME'):
            settings.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': os.environ['WM_TRUST_HOME']})
        browser = pw.chromium.launch(**settings)
        for size in [(320, 680), (393, 852)]:
            for legacy in (True, False):
                exercise(browser, base, size, legacy)
        browser.close()
