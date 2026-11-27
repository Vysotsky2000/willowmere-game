"""Check the actual stable in/out and distance-paced walker on phone portraits."""
import json, os, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,s,o):
        try:super().copyfile(s,o)
        except (BrokenPipeError,ConnectionResetError):pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as p:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=p.chromium.launch(**launch)
    base=os.getenv('WM_GROUND_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
        page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        seed={'started':True,'className':'Fighter','xp':12,'gold':10,'hp':4,'horrorQuiet':True,
              'story':{'firstNightWarningSeen':True,'westHerd':{'started':True,'trained':True,'home':['bracken','ripple','ember']}},
              'villagePosition':{'x':787,'y':544,'face':'down'}}
        draft={'scene':'stable','x':384,'y':352,'face':'up'}
        page.add_init_script(f"""if(!sessionStorage.groundSeed){{sessionStorage.groundSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});}}""")
        def button(label):
            return page.get_by_role('button',name=label,exact=True)
        def trace():
            page.evaluate("""()=>{const app=WillowmereAppearance,o=app.draw;window.steps=[];
              app.draw=function(ctx,o2){const r=o(ctx,o2);steps.push({x:o2.x,y:o2.y,h:o2.height,g:o2.grounded,f:o2.frame,r});if(steps.length>230)steps.shift();return r;};}""")
        def shot(name):
            if out:=os.getenv('WM_GROUND_SHOTS'):page.screenshot(path=Path(out)/f'{w}-{name}.png')
        page.goto(base+'/west-forest/',wait_until='domcontentloaded')
        go=page.locator('#go');trail=page.locator('#trail')
        expect(go).to_be_enabled(timeout=45000)
        expect(trail).to_have_attribute('data-feet','384,352')
        trace();page.wait_for_function("steps.some(o=>o.g && o.h===49.6 && o.r)")
        button('Paths').tap();button('Stable doorway').tap()
        expect(go).to_have_text('Enter stable',timeout=45000);go.tap()
        expect(trail).to_have_attribute('data-scene','inside',timeout=45000)
        page.wait_for_function("steps.some(o=>o.g && o.h===64 && o.r)")
        shot('stable-idle');page.evaluate('steps.length=0')
        button('Paths').tap();button('Stable stalls').tap(timeout=12000)
        page.wait_for_function("new Set(steps.filter(o=>o.h===64&&o.r).map(o=>o.f)).size>1",timeout=14000)
        shot('stable-step')
        expect(go).to_have_text('Pack feed',timeout=25000)
        page.wait_for_timeout(200)
        assert all(o['f']==1 for o in page.evaluate('steps.filter(o=>o.h===64).slice(-5)')),page.evaluate('steps.slice(-5)')
        button('Paths').tap();button('Stable yard · way back').tap()
        expect(go).to_have_text('Step outside',timeout=45000);go.tap()
        expect(trail).to_have_attribute('data-scene','stable')
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)==seed
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        expect(page.locator('#world')).to_have_attribute('data-hero','787,544',timeout=30000)
        trace();page.wait_for_function("steps.some(o=>o.g&&o.h===49.6&&o.r)")
        page.keyboard.down('ArrowDown')
        page.wait_for_function("new Set(steps.filter(o=>o.h===49.6&&o.r).map(o=>o.f)).size>1",timeout=5000)
        page.keyboard.up('ArrowDown');shot('village-step')
        page.wait_for_timeout(200);assert all(o['f']==1 for o in page.evaluate('steps.slice(-5)'))
        assert not errors,errors
        c.close()
        print(f'PASS {w}: 64-unit stable rider on foot, 49.6 outside, real gait then idle, normal exits and intact save.')
    b.close()
