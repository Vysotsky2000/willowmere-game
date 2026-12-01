"""Use real touch input: a two-finger zoom must not also tell the hero to walk."""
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
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_PINCH_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True) as ctx:
            p = ctx.new_page()
            p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            state = dict(started=True, className='Fighter', hp=7, horrorQuiet=True,
                         villagePosition={'x': 787, 'y': 544, 'face': 'left'})
            p.add_init_script(f"""if (!sessionStorage.wmPinchTest) {{
              sessionStorage.wmPinchTest=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
            p.goto(base+'/village-2d/', wait_until='domcontentloaded', timeout=45000)
            canvas = p.locator('#world')
            expect(canvas).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=35000)
            expect(canvas).to_have_attribute('data-hero', re.compile(r'\d+,\d+'))
            initial = canvas.get_attribute('data-hero')
            cdp = ctx.new_cdp_session(p)
            a, b = {'x': width//2-53, 'y': height//2, 'id': 0}, {'x': width//2+53, 'y': height//2, 'id': 1}

            def touch(kind, *points):
                cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': list(points)})

            # Move only one finger; the stationary finger can look like a tap on release.
            for moved in (a, b):
                touch('touchStart', a, b)
                touch('touchMove', {**a, 'x': a['x']-31} if moved is a else a,
                      {**b, 'x': b['x']+31} if moved is b else b)
                touch('touchEnd')
                p.wait_for_timeout(480)  # two hero diagnostic samples after touch end
                assert canvas.get_attribute('data-hero') == initial, 'Pinch release moved the hero'
                assert canvas.get_attribute('data-route') == '0', 'Pinch release queued a walk'
            # A subsequent genuine single-finger tap still sends the hero along the road.
            p.touchscreen.tap(b['x'], b['y'])
            p.wait_for_function("""initial=>{
              const a=initial.split(',').map(Number), b=document.querySelector('#world').dataset.hero.split(',').map(Number);
              return Math.hypot(a[0]-b[0],a[1]-b[1])>=8;
            }""", arg=initial, timeout=6000)
            print(f'PASS {width}: pinch does not walk and the next tap still walks', flush=True)
    browser.close()
