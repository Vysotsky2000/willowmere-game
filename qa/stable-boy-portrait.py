"""Enter the real stable, find the boy with Search, and defend without changing horse progress."""
import json,os,math,re
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def copyfile(self,a,b):
        try: super().copyfile(a,b)
        except (BrokenPipeError,ConnectionResetError): pass

def play(ctx, base, w,h):
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('response',lambda r: os._exit(49) if r.status==429 else None)
    save={'started':True,'className':'Fighter','hp':6,'xp':7,'gold':11,
          'story':{'westHerd':{'started':True,'home':['bracken'] if w==320 else [],'following':[],'trained':False}},
          'inventory':{'millRootToken':True}}
    draft={'scene':'stable','x':285,'y':191,'face':'up'}
    p.add_init_script(f"""Math.random=()=>window.wmSearchRoll??.98;
        if(!sessionStorage.wmStableBoySeed){{
            sessionStorage.wmStableBoySeed='1';
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
            localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});
        }}""")
    p.goto(base+'/west-forest/',wait_until='domcontentloaded',timeout=45000)
    button=lambda name:p.get_by_role('button',name=name,exact=True)
    trail=p.locator('#trail')
    go=p.locator('#go')
    read=lambda:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
    def walk(x,y):
        cur=list(map(int,trail.get_attribute('data-feet').split(',')))
        z=max(1.05,min(1.65,h/512))
        c=[min(max(cur[0],w/(2*z)),768-w/(2*z)), min(max(cur[1],h/(2*z)),512-h/(2*z))]
        px=w/2+(x-c[0])*z;py=h/2+(y-c[1])*z
        assert 0<px<w and 0<py<h,(x,y,px,py,cur)
        p.touchscreen.tap(px,py)
        p.wait_for_function(
            't=>{const [x,y]=document.querySelector("#trail").dataset.feet.split(",").map(Number);return Math.hypot(x-t[0],y-t[1])<8}',
            arg=[x,y],timeout=14000)
    expect(go).to_have_text('Enter stable',timeout=30000)
    go.tap()
    expect(trail).to_have_attribute('data-scene','inside',timeout=36000)
    expect(go).not_to_have_text('Search the hay')
    button('Paths').tap()
    expect(p.get_by_text('Rustling hay',exact=True)).to_have_count(0)
    button('Back to trail').tap()
    for x,y in ((457,367),(531,309),(617,255)):walk(x,y)
    expect(go).to_have_text('Search the hay')
    expect(p.locator('#clue')).to_have_text('Something rustles in the hay.')
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-hidden.png')
    def search(roll):
        p.evaluate('n=>window.wmSearchRoll=n',roll)
        go.tap()
        check=p.get_by_role('dialog',name='Search the hay')
        expect(check).to_be_visible()
        for q in check.locator('[data-q]').all():
            a,b=map(int,re.findall(r'\d+',q.inner_text()))
            q.tap()
            check.get_by_role('button',name=f'Answer {a*b}',exact=True).tap()
        expect(check).to_have_count(0,timeout=10000)
    search(.01)
    assert 'stableBoy' not in read()['story']
    expect(go).to_have_text('Search the hay')
    search(.98)
    expect(button('Raise your guard')).to_be_visible()
    assert read()['story']['stableBoy']=='found'
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-found.png')
    button('Back to trail').tap()
    p.reload(wait_until='domcontentloaded')
    expect(go).to_have_text('Face the stable boy',timeout=35000)
    go.tap()
    button('Raise your guard').tap()
    button('54').tap()
    expect(p.get_by_text('Your guard slipped. Try again.',exact=True)).to_be_visible()
    button('54').tap()
    expect(button('Try again')).to_be_visible()
    button('Try again').tap()
    button('Raise your guard').tap()
    for n in ('46','37'):button(n).tap()
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-duel.png')
    p.evaluate("""() => {
        const original=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
          if(k==='math-quest-willowmere-v3' && JSON.parse(v).story?.stableBoy==='trusted' && !window.wmDenied){
            window.wmDenied=true;throw new DOMException('Full','QuotaExceededError');
          }
          return original.call(this,k,v);
        };
    }""")
    button('34').tap()
    expect(button('Try saving again')).to_be_focused()
    assert read()['xp']==7 and read()['story']['stableBoy']=='found'
    button('Try saving again').tap()
    expect(p.get_by_text('Rowan trusts you · +8 XP',exact=True)).to_be_visible()
    button('Ask about the lantern').tap()
    expect(p.get_by_text('“The rats won’t cross this light.”',exact=True)).to_be_visible()
    button('Back to trail').tap()
    p.reload(wait_until='domcontentloaded')
    expect(go).to_have_text('Talk to Rowan',timeout=35000)
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-trusted.png')
    go.tap()
    expect(button('Ask about the lantern')).to_be_visible()
    expect(button('Raise your guard')).to_have_count(0)
    assert read()=={**save,'xp':15,'story':{**save['story'],'stableBoy':'trusted'}}
    assert not errors,errors
    print(f'PASS {w}: hidden at entry, real touch Search fail/win, rematch, save retry and trust once; herd unchanged',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_ROWAN_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            play(ctx,base,w,h)
