"""Cancel a queued pour while another window holds the save's potion lock."""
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
state = dict(started=True, className='Fighter', hp=5, maxHp=10,
             skills={'Alchemy': 1}, inventory={'gardenVegetables': 2},
             alchemy={'taught': True, 'batches': 1, 'bottles': {}},
             horrorQuiet=True, story={'alchemistSearch': {'rescued': True},
                                      'alchemistWorkshopComplete': True})


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_ALCHEMY_CANCEL_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True) as ctx:
            p = ctx.new_page()
            p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            p.add_init_script(f"""if (!sessionStorage.wmAlchemyCancel) {{
              sessionStorage.wmAlchemyCancel=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
            p.goto(base+'/alchemist-workshop/', wait_until='domcontentloaded', timeout=45000)
            save = lambda: p.evaluate("k=>JSON.parse(localStorage.getItem(k))", KEY)
            button = lambda name: p.get_by_role('button', name=name, exact=True)
            recipe = p.locator('.brew-recipe').filter(has_text='Mending Potion')

            def pour_answer():
                target = int(re.search(r'\d+', p.locator('.brew-question').inner_text()).group())
                initial = int(re.search(r'\d+', p.locator('.brew-measure.first strong').inner_text()).group())
                button(f'{target-initial} mL').tap()

            p.locator('#brew-potion').tap()
            recipe.tap()
            lock = 'willowmere-potions-'+KEY
            # Hold and drain a real Web Lock to make both race paths reproducible.
            p.evaluate("""name=>new Promise(held=>navigator.locks.request(name,()=>new Promise(release=>{
              window.qaReleaseBrew=release;held();
            })))""", lock)
            pour_answer()
            p.wait_for_function('async name=>(await navigator.locks.query()).pending.some(q=>q.name===name)', arg=lock)
            button('‹ Recipes').tap()
            recipe.tap()
            p.evaluate('name=>{window.qaReleaseBrew();return navigator.locks.request(name,()=>true)}', lock)
            expect(p.locator('.brew-question')).to_be_visible()
            assert save()['inventory']['gardenVegetables'] == 2, 'Cancelled pour spent an ingredient'
            assert not save()['alchemy']['bottles'], 'Cancelled pour created bottles'
            pour_answer()
            expect(button('Open Pack · Potions')).to_be_visible()
            assert save()['inventory']['gardenVegetables'] == 1
            assert save()['alchemy']['bottles']['mending'] == 2
            print(f'PASS {width}: back cancels an uncommitted pour; retry brews exactly once', flush=True)
    browser.close()
