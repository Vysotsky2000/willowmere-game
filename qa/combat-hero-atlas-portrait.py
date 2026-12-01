"""Combat chooses the needed art, and a failed bare hero has a playable fallback."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
BARE = '/assets/hero-combat-unshielded-v1.svg'
ATLAS = '/assets/asset-7e8e866e56555c1b.webp'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_HERO_ATLAS_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for size in [(393, 852), (320, 680)]:
        for foe, shield, fail in [('hound', '', False), ('hound', 'wooden-shield', False),
                                  ('hound', 'buckler', False), ('hound', 'runed-shield', False),
                                  ('beetle', '', False), ('bellwraith', '', False), ('hound', '', True)]:
            with browser.new_context(viewport=dict(width=size[0], height=size[1]), has_touch=True, is_mobile=True) as ctx:
                p = ctx.new_page()
                p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
                paths, errors = [], []
                p.on('pageerror', lambda e: errors.append(str(e)))
                p.on('request', lambda r: paths.append(urlparse(r.url).path))
                if fail:
                    p.route('**'+BARE, lambda r:r.abort())
                seed=dict(started=True, className='Fighter', hp=10,maxHp=10,roamWins=7,horrorQuiet=True,
                          shopOwned={shield:True} if shield else {},shopEquip={'shield':shield} if shield else {})
                p.add_init_script(f"""
                  localStorage.setItem('willowmere-selected-character-v1','1');
                  localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
                  window.atlasDraws=[];
                  const draw=CanvasRenderingContext2D.prototype.drawImage;
                  CanvasRenderingContext2D.prototype.drawImage=function(src,...args){{
                    const result=draw.call(this,src,...args);
                    if(this.canvas.id==='battle-canvas'&&atlasDraws.length<10000){{
                      const url=src instanceof HTMLImageElement?new URL(src.src,location.href).pathname:'composite';
                      atlasDraws.push([url,args[1]]);
                    }}
                    return result;
                  }};
                """)
                p.goto(f'{base}/combat/?villageEncounter={foe}', wait_until='domcontentloaded', timeout=45000)
                expect(p.locator('[data-combat-answer]:not(:disabled)').first).to_be_visible(timeout=15000)
                if shield in ('buckler','runed-shield'):
                    hero = 'composite'
                elif fail or shield == 'wooden-shield' or foe == 'bellwraith':
                    hero = ATLAS
                else:
                    hero = BARE
                p.wait_for_function('key=>atlasDraws.some(([art,y])=>art===key&&y===0)',arg=hero,timeout=20000)
                if foe == 'beetle':
                    p.wait_for_function('key=>atlasDraws.some(([art,y])=>art===key&&y>=550)',arg=ATLAS,timeout=20000)
                expected = ([BARE] if not (shield=='wooden-shield' or foe=='bellwraith') else [])
                if fail or shield=='wooden-shield' or foe in ('beetle','bellwraith'):
                    expected.append(ATLAS)
                assert [v for v in paths if v in (BARE,ATLAS)] == expected or sorted(v for v in paths if v in (BARE,ATLAS)) == sorted(expected), (paths, expected)
                if fail:
                    assert paths.index(BARE) < paths.index(ATLAS)
                assert not errors, errors
                print(f'PASS {size[0]} {foe} / {shield or "no shield"} / blocked art={fail}: expected actor art and playable arithmetic', flush=True)
    browser.close()
