"""Verify that the village paints outfits but fetches the old atlas only as a fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LEGACY = 'hero-walk-painterly-v1.webp'
CLOTH = 'hero-walk-cloth-v2.webp'
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def play(browser, base, w, h, armour, expected, failed_cloth=False):
    with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True) as ctx:
        page = ctx.new_page()
        errors, requests = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: requests.append(request.url))
        if failed_cloth:
            page.route('**/assets/' + CLOTH, lambda route: route.abort())
        save = dict(started=True, armor=armour, horrorQuiet=True, hp=6, maxHp=6)
        page.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
          window.wmAtlasDraws=new Set();window.wmPackPainted=false;
          const C=CanvasRenderingContext2D.prototype, draw=C.drawImage;
          C.drawImage=function(image,...args){{
            const [,,,,,,,height]=args;
            if(this.canvas.id==='wmi-hero-canvas'&&args.length===8&&image?.naturalWidth&&image.src?.includes('hero-walk-'))wmPackPainted=true;
            if(args.length===8&&height===49.6&&image?.naturalWidth&&image.src?.includes('hero-walk-'))
              wmAtlasDraws.add(new URL(image.src).pathname.split('/').pop());
            if(args.length===8&&height===49.6&&image?.tagName==='CANVAS'&&image.width===1448&&image.height===1086)
              wmAtlasDraws.add('{LEGACY}');
            return draw.call(this,image,...args);
          }};""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=45000)
        page.locator('#village-map:enabled').wait_for(timeout=25000)
        page.wait_for_function("name=>wmAtlasDraws.has(name)", arg=expected, timeout=25000)
        assert any(url.split('?')[0].endswith('/' + LEGACY) for url in requests) == (expected == LEGACY)
        if expected == CLOTH:
            page.get_by_role('button', name='Open hero collection and equipment').tap()
            page.locator('#wmi-hero-canvas').wait_for(timeout=15000)
            page.wait_for_function('wmPackPainted', timeout=15000)
        assert not errors, errors
        print(f'PASS {w}px: painted {expected}; legacy requested only when used.', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.environ['WM_CHROME'])
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_ATLAS_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for w, h in [(320,680),(393,852)]:
        play(browser, base, w, h, 0, CLOTH)
        if not os.getenv('WM_ATLAS_PUBLIC_SMOKE'):
            play(browser, base, w, h, 2, 'hero-walk-mail-v2.webp')
            play(browser, base, w, h, 3, LEGACY)
            play(browser, base, w, h, 0, LEGACY, failed_cloth=True)
    browser.close()
