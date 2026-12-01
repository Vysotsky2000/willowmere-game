"""Battle boot requests walking art only for an equipped rat-fight bow."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FIT = '/assets/hero-fittings-v1.svg'
CLOTH = '/assets/hero-walk-cloth-v2.webp'
FALLBACK = '/assets/hero-walk-painterly-v1.webp'
BOW = '/assets/field-shortbow-v1.svg'
SEED = dict(started=True, className='Fighter', maxHp=7, hp=7, xp=17, gold=9, roamWins=6)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_BATTLE_ART_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        for foe, bow in [('crow', False), ('moonshade', False), ('hound', False), ('rat', False), ('rat', True)]:
            seed = {**SEED, 'shopOwned': {'shortbow': True}, 'shopEquip': {'weapon': 'shortbow'} if bow else {}}
            ctx = browser.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True)
            p = ctx.new_page()
            errors, art = [], []
            p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.on('request', lambda req: art.append(urlsplit(req.url).path)
                 if urlsplit(req.url).path in (FIT, CLOTH, FALLBACK, BOW) else None)
            p.add_init_script(f"""if(!localStorage.getItem('{KEY}')) {{
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            }}""")
            p.goto(base + '/combat/?villageEncounter=' + foe, wait_until='domcontentloaded')
            expect(p.locator('#combat-question [data-combat-answer]').first).to_be_enabled()
            p.wait_for_function("() => !!window.WillowmereInventoryUI")
            p.wait_for_function("""() => {
              const images=MQ.BattleArt.images, id=MQ.battle.id;
              return images.unshielded?.naturalWidth && images[id==='rat'?'foes':id]?.naturalWidth;
            }""")
            if bow:
                assert p.evaluate('MQ.battle.roadBow')
                p.wait_for_function(f"performance.getEntriesByName(location.origin+{json.dumps(CLOTH)}).length")
                p.wait_for_function(f"performance.getEntriesByName(location.origin+{json.dumps(BOW)}).length")
                assert {CLOTH, FIT, FALLBACK, BOW} == set(art), art
            else:
                assert not art, (foe, art)
                # The legacy combat toolbar is hidden during a fight. Exercise
                # its real Pack panel through the public in-game UI function.
                saved = p.evaluate('key=>localStorage.getItem(key)', KEY)
                p.evaluate("WillowmereInventoryUI.open('hero')")
                expect(p.locator('#wmi-hero-canvas')).to_be_visible()
                p.wait_for_function("""() => {
                  const n=document.querySelector('#wmi-hero-canvas');
                  return n.getContext('2d').getImageData(0,0,n.width,n.height).data.some((v,i)=>i%4===3&&v>0);
                }""")
                assert {CLOTH, FIT, FALLBACK} == set(art), art
                p.get_by_role('button', name='Close inventory').tap()
                expect(p.locator('#combat-question [data-combat-answer]').first).to_be_enabled()
                assert p.evaluate('key=>localStorage.getItem(key)', KEY) == saved
            assert not errors, errors
            print(f'PASS {w}: {foe} bow={bow} startup requests and working gear art', flush=True)
            ctx.close()
    browser.close()
