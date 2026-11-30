"""Check the live light falloff in the alchemist rooms without touching real saves."""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def run(base,w,h):
    with sync_playwright() as pw:
        opts={'executable_path':os.getenv('WM_CHROME')}
        if trust:=os.getenv('WM_TRUST_HOME'): opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**opts)
        context=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=context.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        fixture=dict(started=True,story={**{k:True for k in ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete')},'alchemistSearch':{'started':True,'clues':255}},alchemistWorkshopPosition=dict(x=520,y=710,face='right'))
        page.add_init_script(f"""if(!sessionStorage.wmTorchFixture){{
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(fixture))});sessionStorage.wmTorchFixture=1;
        }}
        window.wmTorch={{seen:0}};
        const C=CanvasRenderingContext2D.prototype,radial=C.createRadialGradient;
        C.createRadialGradient=function(...a){{
          const grad=radial.apply(this,a);
          if(this.canvas.id==='scene'&&a[2]===0&&a[5]>240&&a[5]<360){{
           const T=this.getTransform();
           window.wmTorch.fire={{x:a[0],y:a[1],r:a[5],sx:a[0]*T.a+T.e,sy:a[1]*T.d+T.f}};
           window.wmTorch.seen++;
          }}
          return grad;
        }};""")
        for room in ('workshop','attic','cellar','refuge','glass'):
            url='/alchemist-workshop/' if room=='workshop' else '/alchemist-workshop/search.html?room='+room
            page.goto(base+url,wait_until='domcontentloaded',timeout=45000)
            page.wait_for_function('window.wmTorch.seen>2',timeout=25000)
            before=page.evaluate('wmTorch.fire')
            after=page.evaluate("""() => {
              const c=document.querySelector('#scene'),g=c.getContext('2d'),f=wmTorch.fire;
              const lum=(x,y)=>{const p=g.getImageData(x,y,1,1).data;return .2126*p[0]+.7152*p[1]+.0722*p[2]};
              return {near:lum(Math.max(0,Math.min(c.width-1,Math.floor(f.sx))),Math.max(0,Math.min(c.height-1,Math.floor(f.sy)))),far:lum(c.width-2,2)};
            }""")
            assert after['near']>after['far']+12,(w,room,after)
            if os.getenv('WM_TORCH_SHOTS'):
                page.screenshot(path=Path(os.environ['WM_TORCH_SHOTS'])/f'{w}-{room}.png')
            page.keyboard.down('ArrowRight');page.wait_for_timeout(350);page.keyboard.up('ArrowRight')
            page.wait_for_function('x=>Math.abs(x-wmTorch.fire.x)>15',arg=before['x'])
            assert not errors,errors
            print(f'PASS {w} {room}: live light pool, deep peripheral shadow and moving torch',flush=True)
        browser.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host:
    Thread(target=host.serve_forever,daemon=True).start()
    base=os.getenv('WM_TORCH_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    with ThreadPoolExecutor(2) as pool:
        jobs=[pool.submit(run,base,w,h) for w,h in [(393,852),(320,680)]]
        for j in jobs:j.result()
