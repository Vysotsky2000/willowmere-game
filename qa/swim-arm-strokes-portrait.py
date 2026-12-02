"""Inspect the actual riverbank swim entry and both arms, not just hero bob."""
import json, os, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
key = 'math-quest-willowmere-v3'
state = dict(started=True,story={'riverDiveLearned':True,'firstNightWarningSeen':True},
    hp=4,maxHp=4,gold=11,xp=6,horrorQuiet=True,villagePosition={'x':1270,'y':591,'face':'up'})
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def copyfile(self,a,b):
        try: super().copyfile(a,b)
        except (BrokenPipeError,ConnectionResetError): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'))
    base=os.getenv('WM_SWIM_ARMS_BASE',f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        for mode in ('no-preference','reduce'):
            with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion=mode) as ctx:
                p=ctx.new_page()
                errors=[]
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('response',lambda r:os._exit(49) if r.status==429 else None)
                p.add_init_script(f"""if(!sessionStorage.wmArms){{
                  sessionStorage.wmArms=1;
                  localStorage.setItem('willowmere-selected-character-v1','1');
                  localStorage.setItem('{key}',{json.dumps(json.dumps(state))});
                }}""")
                p.goto(base+'/village-2d/',wait_until='domcontentloaded')
                swim=p.get_by_role('button',name='Swim under bridge',exact=True)
                swim.tap(timeout=30000)
                panel=p.get_by_role('dialog',name='Swim downstream')
                expect(panel).to_have_attribute('data-phase','practice')
                p.wait_for_selector('.wm-swim-hero[data-painted-arms]')
                strokes=panel.locator('.wm-swim-strokes')
                sample=lambda: strokes.evaluate("""c=>{
                    const g=c.getContext('2d'),n=Math.floor(c.width/3);
                    function sig(x){
                      const data=g.getImageData(x,0,n,c.height).data;
                      let a=2166136261,v=0;
                      for(let i=3;i<data.length;i+=4){a=Math.imul(a^data[i],16777619);v+=data[i];}
                      return [a,v];
                    }
                    return [sig(0),sig(c.width-n)];
                }""")
                frames=[]
                for i in range(4):
                    p.wait_for_timeout(210);frames.append(sample())
                    if mode=='no-preference' and (folder:=os.getenv('WM_SWIM_ARMS_SHOTS')):
                        path=Path(folder);path.mkdir(parents=True,exist_ok=True)
                        panel.screenshot(path=path/f'{w}-stroke-{i}.png')
                assert all(a[0][1]>0 and a[1][1]>0 for a in frames),frames
                for arm in (0,1):
                    assert len({a[arm][0] for a in frames}) >= (3 if mode=='no-preference' else 1),frames
                    if mode=='reduce':assert len({a[arm][0] for a in frames})==1,frames
                a,b=map(int,re.findall(r'\d+',panel.locator('[data-swim-prompt]').inner_text()))
                panel.locator(f'[data-swim-answer="{a*b}"]').tap()
                expect(panel).to_have_attribute('data-phase','cross')
                panel.get_by_role('button',name='Back to bank').tap()
                expect(panel).to_be_hidden()
                after=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
                assert [after['xp'],after['gold'],after['hp']]==[6,11,4]
                # Finish the genuine route. Sample the overworld renderer
                # after the modal closes, when the bridge masks the swimmer.
                p.evaluate("""() => {
                  const art=WillowmereSurfaceStrokes;
                  window.wmWorldSwim=[];
                  window.WillowmereSurfaceStrokes={draw(...args){
                    if(args[3]===54)window.wmWorldSwim.push([args[4],args[5].still,willowmereDiagnostics.heroX]);
                    return art.draw(...args);
                  }};
                }""")
                swim.tap()
                for n in range(6):
                    q=panel.locator('[data-swim-prompt]')
                    a,b,*c=map(int,re.findall(r'\d+',q.inner_text()))
                    panel.locator(f'[data-swim-answer="{a*b-(c[0] if c else 0)}"]').tap()
                    if panel.get_attribute('data-phase')=='landed':break
                expect(panel).to_be_hidden(timeout=12000)
                p.wait_for_function('window.wmWorldSwim.length>=4',timeout=16000)
                calls=p.evaluate('window.wmWorldSwim.slice(0,4)')
                assert len({c[0] for c in calls})==4 and all(c[1]==(mode=='reduce') for c in calls),calls
                if mode=='no-preference' and (folder:=os.getenv('WM_SWIM_ARMS_SHOTS')):
                    p.screenshot(path=Path(folder)/f'{w}-world.png')
                expect(p.locator('#note')).to_contain_text('downstream bank',timeout=30000)
                assert not errors,errors
                print(f'PASS {w} {mode}: both painted arms, first stroke, exit and save',flush=True)
    browser.close()
