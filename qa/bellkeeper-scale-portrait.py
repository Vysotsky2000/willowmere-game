"""Check Ilya draws the original-scale painting at his fixed feet on mobile."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SAVE='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    base=os.getenv('WM_BELL_SCALE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            page=ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            save=dict(started=True,story=dict(outfitterQuestComplete=True,cottageVisited=True,cottageShadeDefeated=True,cottageComplete=True),
                      cottagePosition=dict(x=608,y=695,face='down'))
            page.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
             localStorage.setItem('{SAVE}',{json.dumps(json.dumps(save))});
             const draw=CanvasRenderingContext2D.prototype.drawImage;
             CanvasRenderingContext2D.prototype.drawImage=function(image,...args){{
               if(image?.src?.includes('bellmaker-sprite-v2.svg')&&this.canvas.id==='scene'){{
                 window.WMIlyaDraw=args;
                 const transform=this.getTransform();
                 window.WMIlyaTop=(transform.d*args[1]+transform.f)/(this.canvas.height/window.innerHeight);
               }}
               return draw.call(this,image,...args);
             }};""")
            page.goto(base+'/forest-cottage/',wait_until='domcontentloaded',timeout=45000)
            page.wait_for_function('window.WMIlyaDraw')
            x,y,width,height=page.evaluate('window.WMIlyaDraw')
            assert abs(width/height-248/752)<.001 and height==325
            assert abs(x+width*.486-717)<.001 and abs(y+height*.996-695)<.001
            expect(page.get_by_role('button',name='Talk to Ilya Thorn')).to_be_visible()
            if h<760:
                page.wait_for_function("window.WMIlyaTop>document.querySelector('#hint').getBoundingClientRect().bottom+8")

            if folder:=os.getenv('WM_BELL_SCALE_SHOTS'):
                page.wait_for_function("!document.querySelector('#note').classList.contains('show')")
                page.screenshot(path=Path(folder)/f'{w}-ilya.png')
                page.get_by_role('button',name='Talk to Ilya Thorn').tap()
                page.wait_for_function("document.querySelector('#portrait')?.naturalWidth===650")
                page.screenshot(path=Path(folder)/f'{w}-ilya-dialogue.png')
            print(f'PASS {w}: new sprite aspect, 325 height, same feet and talk location',flush=True)
    browser.close()
