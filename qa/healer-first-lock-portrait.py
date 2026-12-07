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
            state = {'started': True, 'hp': 4, 'level': 1, 'winCount': 1, 'roamWins': 1, 'xp': 25, 'gold': 22,
                     'story': {'firstBattleLootClaimed':True,'lockpicksFound':True},
                     'inventory': {'lockpickTools':True,'healerCottageMap':True},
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
            old=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            assert old['winCount']==1 and not old['story'].get('healerRescueLetter')
        else:
            page.locator('[data-save-card="1"] input').fill('Letter journey')
            button('Create and play').first.tap()
            expect(page.locator('#message')).to_have_text('Take a few steps to start your first battle.')
            page.touchscreen.tap(size[0]//2+32,size[1]//2-14)
            page.wait_for_url('**/combat/?villageEncounter=rat**',timeout=12000)
            victory = button('Continue the adventure')
            page.locator('[data-combat-answer="18"]:enabled').tap()
            expect(page.get_by_role('article',name='Letter from Alden')).to_be_visible()
            victory.tap()
            page.wait_for_url('**/village-2d/**',timeout=20000)
            page.reload(wait_until='domcontentloaded')
            first=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            assert first['story']['healerRescueLetter'] and first['inventory']['healerCottageMap']
            assert not first['inventory'].get('lockpickTools')
            page.locator('#village-map').tap()
            expect(objective).to_contain_text('Win one more battle')
            button('Find battles · Western lane').tap()
            page.wait_for_url('**/combat/**',timeout=45000)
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
            expect(page.get_by_text('Found: Map to the Healer’s Cottage', exact=True)).to_have_count(0)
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
        if legacy: assert before['winCount']==1 and not before['story'].get('healerRescueLetter')
        else: assert before['winCount']==2 and before['story'].get('healerRescueLetter')
        button('Step away').tap()
        page.reload(wait_until='domcontentloaded', timeout=45000)
        expect(door).to_be_visible()
        door.tap()
        expect(button('Try the lock')).to_be_visible()
        after = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        for field in ('inventory','winCount','xp','gold'):
            assert before.get(field) == after.get(field), (field,before.get(field),after.get(field))
        for flag in ('healerRescueLetter','firstBattleLootClaimed','lockpicksFound','healerDoorOpen'):
            assert bool(before['story'].get(flag)) == bool(after['story'].get(flag)), flag
        assert not errors, errors
        print(f'PASS: {size[0]}×{size[1]}, '+('existing tools preserved at the locked door' if legacy else 'letter → reload → real road encounter → tools → locked cottage'), flush=True)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        base = os.getenv('WM_VILLAGE_BASE', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        settings = {'executable_path': os.getenv('WM_CHROME')}
        if os.getenv('WM_TRUST_HOME'):
            settings.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': os.environ['WM_TRUST_HOME']})
        browser = pw.chromium.launch(**settings)
        for size in [(320, 680), (393, 852)]:
            if os.getenv('WM_WIDTH') and int(os.environ['WM_WIDTH'])!=size[0]: continue
            for legacy in (True, False):
                exercise(browser, base, size, legacy)
        browser.close()
