"""Old Test Kit saves play normally; Pack and Hero no longer offer it."""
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
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    base = os.getenv('WM_NO_KIT_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True,
                                 reduced_motion='reduce') as context:
            page = context.new_page()
            issues = []
            page.on('pageerror', lambda exc: issues.append(str(exc)))
            hero = dict(started=True, testKit=True, horrorQuiet=True, className='Fighter', level=2,
                        xp=27, hp=5, maxHp=5, gold=41, weapon=1, weaponVariant='stone-sword', feats=[],
                        stats={'STR': 14}, skills={'Open Lock': 1}, shopEquip={'weapon':'stone-sword'},
                        shopOwned={'stone-sword': True}, story={'firstNightWarningSeen':True}, inventory={})
            spare = {**hero,'weapon':0,'weaponVariant':'tester-sword','shopEquip':{'weapon':'tester-sword'}}
            page.add_init_script(f"""if(!sessionStorage.retirementSeed){{
                sessionStorage.retirementSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(hero))});
                localStorage.setItem('{KEY}-slot-2',{json.dumps(json.dumps(spare))});
            }}""")
            page.goto(base+'/village-2d/'+('?qa=1' if w==320 else ''),wait_until='domcontentloaded',timeout=30000)
            page.locator('#character').tap(timeout=25000)
            expect(page.locator('#sheet-content')).not_to_contain_text(re.compile(r'Test Kit|testing equipment',re.I))
            page.locator('#sheet-close').tap()
            page.get_by_role('button',name='Open hero collection and equipment',exact=True).tap()
            page.get_by_role('button',name='Gear',exact=True).tap()
            expect(page.locator('#wmi-content')).to_contain_text('Stone sword',timeout=12000)
            expect(page.locator('#wmi-content')).not_to_contain_text(re.compile(r'Tester|one.hit|Test Kit',re.I))
            saved, reserve = [page.evaluate('key=>JSON.parse(localStorage.getItem(key))',k) for k in (KEY,KEY+'-slot-2')]
            assert 'testKit' not in saved and 'testKit' not in reserve and 'weaponVariant' not in reserve
            assert saved['weaponVariant']=='stone-sword' and saved['gold']==41 and saved['xp']==27
            assert saved['skills']['Open Lock']==1 and saved['shopOwned']['stone-sword']
            page.goto(base+'/shop/',wait_until='domcontentloaded',timeout=30000)
            expect(page).to_have_url(base+'/village-2d/',timeout=30000)
            page.goto(base+'/combat/?villageEncounter=rat',wait_until='domcontentloaded',timeout=30000)
            expect(page.locator('#combat-question .question-label')).to_have_text('Stone sword',timeout=30000)
            q=page.locator('#combat-question .question')
            a,b=map(int,re.findall(r'\d+',q.inner_text()))
            page.locator(f'[data-combat-answer="{a*b}"]').tap()
            page.wait_for_function('window.MQ?.battle?.hp === 2',timeout=16000)
            assert page.evaluate('!MQ.battleDone && MQ.s.xp === 28')
            assert not issues, issues
            print(f'PASS {w}: legacy slots migrated and gear retained; no offer, locked shop, correct strike does not one-shot',flush=True)
    browser.close()
