"""Non-rat combat skips overworld art; walking gear still works when used."""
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
SAVE = json.dumps(dict(started=True, className='Fighter', maxHp=7, hp=7, xp=17, gold=9, roamWins=6))


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ['WM_CHROME'])
    base = f'http://127.0.0.1:{server.server_port}'
    for w, h in ((393, 852), (320, 680)):
        for foe in ('crow', 'moonshade', 'rat'):
            ctx = browser.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True)
            p = ctx.new_page()
            errors, art = [], []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.on('request', lambda req: art.append(urlsplit(req.url).path)
                 if urlsplit(req.url).path in (FIT, CLOTH) else None)
            p.add_init_script(f"""if(!localStorage.getItem('{KEY}')) {{
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(SAVE)});
            }}""")
            p.goto(base + '/combat/?villageEncounter=' + foe, wait_until='domcontentloaded')
            expect(p.locator('#combat-question [data-combat-answer]').first).to_be_enabled()
            if foe == 'rat':
                p.wait_for_function(f"performance.getEntriesByName(location.origin+{json.dumps(CLOTH)}).length")
                assert sorted(art) == sorted((CLOTH, FIT)), art
            else:
                assert not art, (foe, art)
                # Exercise the same appearance renderer used by the live hero
                # preview; requesting a real equipped image must still work.
                p.evaluate("""() => {
                  const canvas=document.createElement('canvas');
                  canvas.width=180;canvas.height=180;window.qaPreview=canvas;
                  const ctx=canvas.getContext('2d');
                  WillowmereAppearance.draw(ctx,{x:90,y:166,face:'down',row:0,frame:0,height:130});
                }""")
                p.wait_for_function(f"performance.getEntriesByName(location.origin+{json.dumps(CLOTH)}).length")
                p.wait_for_function("""() => {
                  const c=qaPreview.getContext('2d');
                  WillowmereAppearance.draw(c,{x:90,y:166,face:'down',row:0,frame:0,height:130});
                  return c.getImageData(0,0,180,180).data.some((v,i)=>i%4===3&&v>0);
                }""")
                p.wait_for_function(f"performance.getEntriesByName(location.origin+{json.dumps(FIT)}).length")
                assert sorted(art) == sorted((CLOTH, FIT)), art
            assert not errors, errors
            print(f'PASS {w}: {foe} startup requests and working gear art', flush=True)
            ctx.close()
    browser.close()
