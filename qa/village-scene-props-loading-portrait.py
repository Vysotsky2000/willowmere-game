"""Track cold village prop requests and real Canvas paint at both phone widths."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BOARDS = 'boarded-door-planks-v1.svg'
SIGN = 'bridle-sign.svg'
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def play(browser, base, width, height, case, expected, baseline):
    with browser.new_context(viewport={'width': width, 'height': height},
                             has_touch=True, is_mobile=True) as ctx:
        page = ctx.new_page()
        seen, failures = [], []
        page.on('pageerror', lambda err: failures.append(str(err)))
        page.on('request', lambda req: seen.extend(n for n in (BOARDS, SIGN)
                                                   if req.url.endswith('/' + n)))
        save = dict(started=True, horrorQuiet=True, hp=6, maxHp=6)
        if case == 'zoom':
            save['villagePosition'] = dict(x=520, y=500, face='left')
        if case == 'stable':
            save['villagePosition'] = dict(x=151, y=500, face='left')
        if case.startswith('tavern'):
            save['villagePosition'] = dict(x=551, y=247, face='up')
        if case in ('tavern-open', 'stable'):
            save['story'] = dict(healerRescued=True, tavernQuestComplete=True, outfitterQuestComplete=True)
        page.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
            window.wmPaintedProps=new Set();
            const C=CanvasRenderingContext2D.prototype, draw=C.drawImage;
            C.drawImage=function(image,...args){{
              if(this.canvas.id==='world' && image?.naturalWidth)
                wmPaintedProps.add(new URL(image.src).pathname.split('/').pop());
              return draw.call(this,image,...args);
            }};
        """)
        page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=45000)
        page.locator('#village-map:enabled').wait_for(timeout=25000)
        page.wait_for_function("()=>document.querySelector('#world').dataset.readyMs")
        for name in expected:
            page.wait_for_function("name=>wmPaintedProps.has(name)", arg=name)
        if baseline:
            assert set(seen) == {SIGN, BOARDS}, seen
        else:
            assert set(seen) == expected, seen
        initial = sorted(seen)
        if case == 'zoom':
            # Reveal the western edge by using the ordinary zoom control.
            # The sign must appear without reopening or reloading the map.
            for _ in range(5):
                page.get_by_role('button', name='Zoom out').tap()
            page.wait_for_function("name=>wmPaintedProps.has(name)", arg=SIGN)
            assert seen.count(SIGN) == 1, seen
        if case == 'stable' and (shots := os.getenv('WM_PROPS_SHOTS')):
            page.screenshot(path=Path(shots) / f'{width}-western-post.png')
        assert not failures, failures
        print(f'PASS {width}px {case}: initial requests {initial}; expected visible props painted.', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.environ['WM_CHROME'])
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_PROPS_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for w, h in [(320, 680), (393, 852)]:
        for case, expected in [('fresh', {BOARDS}), ('zoom', {BOARDS}), ('stable', {SIGN}),
                               ('tavern-locked', {BOARDS}), ('tavern-open', set())]:
            play(browser, base, w, h, case, expected, bool(os.getenv('WM_PROPS_BASELINE')))
    browser.close()
