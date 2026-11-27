"""Inspect darker West Stable yard and room through ordinary touch controls."""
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


def play(browser, base, width, height):
    ctx = browser.new_context(viewport={'width':width,'height':height},is_mobile=True,
        has_touch=True,reduced_motion='reduce')
    page = ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    seed={'started':True,'className':'Fighter','xp':12,'gold':10,'hp':4,
          'story':{'westHerd':{'started':True,'trained':True,'home':['bracken','ripple','ember']}}}
    draft={'scene':'stable','x':384,'y':352,'face':'up'}
    page.add_init_script(f"""if(!sessionStorage.stableNightSeed){{
      sessionStorage.stableNightSeed=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
      localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});
    }}""")
    def button(name):
        return page.get_by_role('button',name=name,exact=True)
    go=page.locator('#go')
    trail=page.locator('#trail')
    def measure(name):
        stats=trail.evaluate("""c=>{
          const g=c.getContext('2d'),w=c.width,h=c.height;
          const d=g.getImageData(0,0,w,h).data,a=[];
          for(let y=Math.floor(.16*h);y<.8*h;y+=5)for(let x=15;x<w-15;x+=5){
            const i=4*(y*w+x);a.push(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);
          }
          a.sort((x,y)=>x-y);return [a[a.length>>1],a[Math.floor(.98*a.length)]];
        }""")
        assert 20<stats[0]<68, (name,stats)
        assert stats[1]>stats[0]*1.55, (name,stats)
        if folder:=os.getenv('WM_STABLE_NIGHT_SHOTS'):
            page.screenshot(path=Path(folder)/f'{width}-{name}.png')
        print(f'PASS {width}px {name} ambient and highlight luminance {stats[0]:.1f}/{stats[1]:.1f}')
    page.goto(base+'/west-forest/',wait_until='domcontentloaded',timeout=65000)
    expect(go).to_be_enabled(timeout=45000)
    expect(trail).to_have_attribute('data-feet','384,352')
    measure('yard')
    # Observe several periodic HUD refreshes. An idle live-region must not be rewritten.
    mutations=page.evaluate('''()=>new Promise(resolve=>{
      let count=0;
      const observer=new MutationObserver(changes=>count+=changes.length);
      for(const id of ['clue','place','go','back','saddle'])observer.observe(document.getElementById(id),{childList:true});
      setTimeout(()=>{observer.disconnect();resolve(count);},860);
    })''')
    assert mutations==0, mutations
    button('Paths').tap()
    button('Stable doorway').tap()
    expect(go).to_have_text('Enter stable',timeout=45000)
    go.tap()
    expect(trail).to_have_attribute('data-scene','inside',timeout=45000)
    expect(page.get_by_role('heading',name='Inside West Stable')).to_be_visible()
    expect(button('To yard')).to_be_visible()
    measure('room')
    button('Paths').tap()
    button('Stable yard · way back').tap()
    expect(go).to_have_text('Step outside',timeout=45000)
    go.tap()
    expect(trail).to_have_attribute('data-scene','stable')
    assert page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)==seed
    assert not errors,errors
    ctx.close()


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_STABLE_NIGHT_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):play(browser,base,w,h)
    browser.close()
