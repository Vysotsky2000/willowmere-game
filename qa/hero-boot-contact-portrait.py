"""Check visible boot planting, faint contact, and mobile walk poses in the reported workshop."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_BOOT_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            p=ctx.new_page()
            errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
            save=dict(started=True,story={k:True for k in ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete')},
                      inventory={'gardenRoot':True},alchemistWorkshopPosition=dict(x=746,y=678,face='left'))
            p.add_init_script(f"""
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
              window.wmBoot={{frames:[]}};
              const C=CanvasRenderingContext2D.prototype,draw=C.drawImage, create=C.createRadialGradient;
              C.createRadialGradient=function(...a){{
                const ink=create.apply(this,a),T=this.getTransform();
                if(this.canvas.id==='scene' && a[0]===0&&a[1]===0&&a[2]===0&&a[3]===0&&a[5]>8&&a[5]<50) {{
                  const add=ink.addColorStop;const colors=[];
                  ink.addColorStop=function(x,c){{
                    colors.push(c);
                    if (x===0 && c==='rgba(9,6,4,0.24)') window.wmBoot.shadow={{y:T.f,x:T.e,ratio:Math.abs(T.d/T.a),colors}};
                    return add.call(this,x,c);
                  }};
                }}
                return ink;
              }};
              C.drawImage=function(img,...a){{
                if(this.canvas.id==='scene'&&img?.src?.includes('hero-walk-')&&a.length===8){{
                  const [sx,sy,sw,sh,dx,dy,w,h]=a,T=this.getTransform();
                  const boot=window.wmBoot;
                  boot.frames.push(sx/sw);
                  if(boot.frames.length>200)boot.frames.shift();
                  boot.d={{frame:sx/sw,row:sy/sh, flatY:T.f, x:T.e, zoom:T.d, height:h, img: img.src }};
                }}
                return draw.call(this,img,...a);
              }};""")
            p.goto(base+'/alchemist-workshop/',wait_until='domcontentloaded',timeout=45000)
            expect(p.locator('#scene')).to_have_attribute('data-room','workshop',timeout=25000)
            p.wait_for_function("wmBoot.d?.img.includes('cloth-v2')&&wmBoot.shadow")
            v=p.evaluate('wmBoot')
            assert v['d']['frame']==1, v
            idle_margin = [.047, .052, .028][v['d']['row']]
            planted=v['d']['flatY']-idle_margin*v['d']['height']*v['d']['zoom']
            assert abs(planted-v['shadow']['y'])<1, (v,planted)
            assert v['shadow']['ratio']<.20 and v['shadow']['colors'][0].endswith(',0.24)'),v
            if folder:=os.getenv('WM_BOOT_SHOTS'):
                p.screenshot(path=Path(folder)/f'{w}-grounded.png')
            p.evaluate('wmBoot.frames.length=0')
            box=p.locator('#joystick').bounding_box()
            x,y=box['x']+box['width']/2,box['y']+box['height']/2
            cdp=ctx.new_cdp_session(p)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x-60,'y':y}]})
            p.wait_for_function('new Set(wmBoot.frames).size>=3',timeout=5000)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            p.wait_for_timeout(210)
            assert p.evaluate('wmBoot.frames.slice(-4).every(f=>f===1)')
            assert not errors,errors
            print(f'PASS {w}: planted side-view boot, soft contact centred under sole, touch travel and idle',flush=True)
    browser.close()
