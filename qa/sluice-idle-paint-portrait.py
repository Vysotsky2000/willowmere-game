"""Count redundant scene paints on the actual duel and verify motion stays responsive."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from statistics import median
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_SLUICE_PAINT_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True,
                                 reduced_motion='reduce' if w==320 else 'no-preference') as ctx:
            page = ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            state = {'started':True,'className':'Fighter','hp':4,'xp':3,'gold':9,
                     'story':{'gardenRootsComplete':True},'inventory':{'millRootToken':True}}
            page.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
                window.duelPaints=0;
                const original=CanvasRenderingContext2D.prototype.clearRect;
                CanvasRenderingContext2D.prototype.clearRect=function(...args){{
                    if(this.canvas.id==='duel-art')window.duelPaints++;
                    return original.apply(this,args);
                }};""")
            page.goto(base+'/sluice-warden/', wait_until='domcontentloaded')
            canvas = page.locator('#duel-art')
            button = lambda name: page.get_by_role('button', name=name, exact=True)
            expect(canvas).to_have_attribute('data-motion', 'calm' if w==320 else 'idle')
            page.wait_for_function("""() => !!document.querySelector('.arena').style.getPropertyValue('--sluice-backdrop') &&
                document.querySelector('#duel-art').getContext('2d').getImageData(0,0,document.querySelector('#duel-art').width,document.querySelector('#duel-art').height).data.some(a=>a>230)""")
            paints = lambda:page.evaluate('duelPaints')

            def samples():
                values = []
                for _ in range(3):
                    before = paints()
                    page.wait_for_timeout(600)
                    values.append(paints() - before)
                return values

            idle = samples()
            button('Begin the duel').tap()
            if w==320:button('Enable motion').tap()
            expect(canvas).to_have_attribute('data-motion','dueling')
            animated = samples()
            button('Calm motion').tap()
            expect(canvas).to_have_attribute('data-motion','calm')
            calm = samples()
            print(f'{w}: 600 ms idle {idle}, animated {animated}, calm {calm}',flush=True)
            if not os.getenv('WM_PAINT_BASELINE'):
                assert max(idle)<=1 and max(calm)<=1 and median(animated)>=9
            before = paints()
            page.set_viewport_size({'width':w+5,'height':h+12})
            page.wait_for_function('before=>duelPaints>before',arg=before)
            if out:=os.getenv('WM_SLUICE_PAINT_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-calm.png')
            assert not errors,errors
    browser.close()
