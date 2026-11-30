"""Verify real sprite sole/touch contact in the rendered Sluice Warden duel."""
import json
import os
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
    base = os.getenv('WM_SLUICE_GROUND_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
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
                const draw=CanvasRenderingContext2D.prototype.drawImage;
                const ellipse=CanvasRenderingContext2D.prototype.ellipse;
                window.groundContact=null;
                CanvasRenderingContext2D.prototype.ellipse=function(...args){{
                    if(this.canvas.id==='duel-art'&&!this._shadows?.length)this._shadows=[];
                    if(this.canvas.id==='duel-art')this._shadows.push(args);
                    return ellipse.apply(this,args);
                }};
                CanvasRenderingContext2D.prototype.drawImage=function(...args){{
                    if(this.canvas.id==='duel-art'&&args[0].src?.includes('/hero-walk-cloth-v2.webp')){{
                        const [source,sx,sy,sw,sh,dx,dy,dw,dh]=args;
                        const aux=document.createElement('canvas');aux.width=sw;aux.height=sh;
                        const g=aux.getContext('2d');
                        draw.call(g,source,sx,sy,sw,sh,0,0,sw,sh);
                        const pixels=g.getImageData(0,0,sw,sh).data;
                        let sole=sh-1;
                        for(;sole>=0;sole--)if(pixels.slice(sole*sw*4,(sole+1)*sw*4).some((n,i)=>i%4===3&&n>=128))break;
                        const t=this.getTransform();
                        const y=(dy+(sole+1)*dh/sh)*t.d+t.f;
                        window.groundContact={{y,ground:this._shadows.at(-2)[1]*t.a,sole,sourceHeight:sh}};
                        this._shadows=[];
                    }}
                    return draw.apply(this,args);
                }};""")
            page.goto(base+'/sluice-warden/', wait_until='domcontentloaded')
            canvas = page.locator('#duel-art')
            button = lambda name: page.get_by_role('button', name=name, exact=True)
            expect(canvas).to_have_attribute('data-motion', 'calm' if w==320 else 'idle')
            page.wait_for_function("() => !!window.groundContact && !!document.querySelector('.arena').style.getPropertyValue('--sluice-backdrop')")
            ground = page.evaluate('groundContact')
            gap=ground['ground']-ground['y']
            print(f'{w}: standing sole is {gap:.2f} canvas pixels above the ground center',flush=True)
            if not os.getenv('WM_GROUND_BASELINE'):
                assert ground['sole']==342 and ground['sourceHeight']==362 and abs(gap)<1.1,ground
            if out:=os.getenv('WM_SLUICE_GROUND_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-standing.png')
            button('Begin the duel').tap()
            if w==393:button('Calm motion').tap()
            expect(canvas).to_have_attribute('data-motion','calm')
            if not os.getenv('WM_GROUND_BASELINE'):
                assert abs(page.evaluate('groundContact.ground-groundContact.y'))<1.1
            assert not errors,errors
    browser.close()
