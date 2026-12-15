"""Revisit both stable bales, restart the browser, then find Rowan and earn his trust once."""
import os
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
POSITION=KEY+'-west-trail-v1'
BALE=KEY+'-west-stable-bale-v1'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def copyfile(self,a,b):
        try: super().copyfile(a,b)
        except (BrokenPipeError,ConnectionResetError): pass

def play(reopen, base, w,h):
    errors=[]
    def open_page():
        ctx=reopen()
        p=ctx.pages[0] if ctx.pages else ctx.new_page()
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('response',lambda r: os._exit(49) if r.status==429 else None)
        p.add_init_script('Math.random=()=>window.wmSearchRoll??.07;')
        return p
    p=open_page()
    save={'started':True,'className':'Fighter','hp':6,'xp':7,'gold':11,
          'story':{'westHerd':{'started':True,'home':['bracken'] if w==320 else [],'following':[],'trained':False}},
          'inventory':{'millRootToken':True}}
    # 320px starts from the old broken state after returning: an inside
    # position without a baleId, while the independent fight is still ready.
    old_bale={'wins':3,'nextAt':4102444800000,
              'fight':{'id':7,'dims':[6,4,5],'answers':[24,120,100],'status':'ready'}}
    draft=({'scene':'inside','x':424,'y':344,'face':'up'} if w==320 else
           {'scene':'stable','x':285,'y':191,'face':'up'})
    p.goto(base+'/profile-saves.js')
    p.evaluate("""([key,position,bale,save,draft,old])=>{
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem(key,JSON.stringify(save));
        localStorage.setItem(position,JSON.stringify(draft));
        if(old)localStorage.setItem(bale,JSON.stringify(old));
    }""",[KEY,POSITION,BALE,save,draft,old_bale if w==320 else None])
    p.goto(base+'/west-forest/',wait_until='domcontentloaded',timeout=45000)
    button=lambda name:p.get_by_role('button',name=name,exact=True)
    trail=p.locator('#trail')
    go=p.locator('#go')
    read=lambda:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
    read_bale=lambda:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',BALE)
    def tap_world(x,y):
        cur=list(map(int,trail.get_attribute('data-feet').split(',')))
        z=max(1.05,min(1.65,h/512))
        c=[min(max(cur[0],w/(2*z)),768-w/(2*z)), min(max(cur[1],h/(2*z)),512-h/(2*z))]
        px=w/2+(x-c[0])*z;py=h/2+(y-c[1])*z
        assert 0<px<w and 0<py<h,(x,y,px,py,cur)
        p.touchscreen.tap(px,py)
    def walk(x,y):
        tap_world(x,y)
        p.wait_for_function(
            't=>{const [x,y]=document.querySelector("#trail").dataset.feet.split(",").map(Number);return Math.hypot(x-t[0],y-t[1])<8}',
            arg=[x,y],timeout=14000)
    def enter():
        expect(go).to_have_text('Enter stable',timeout=30000)
        go.tap()
        expect(trail).to_have_attribute('data-scene','inside',timeout=36000)
    def leave():
        button('To yard').tap()
        expect(go).to_have_text('Step outside',timeout=15000)
        go.tap()
        expect(trail).to_have_attribute('data-scene','stable')
    def check_optional_bale():
        # Wait for the asynchronously decoded prop to attach to this room.
        p.wait_for_function("""([pos,bale])=>{
          const draft=JSON.parse(localStorage.getItem(pos)),saved=JSON.parse(localStorage.getItem(bale));
          return saved?.fight.status==='ready' && draft.baleId===saved.fight.id;
        }""",arg=[POSITION,BALE],timeout=15000)
        button('Paths').tap()
        expect(button('Evil Hay Bale · optional')).to_be_visible()
        expect(p.get_by_text('Rustling hay',exact=True)).to_have_count(0)
        button('Back to trail').tap()
    def approach_hay():
        for x,y in ((457,367),(531,309),(617,255)):walk(x,y)
        expect(go).to_have_text('Search the hay')
        expect(p.locator('#clue')).to_have_text('Something rustles in the hay.')
    if w!=320: enter()
    expect(trail).to_have_attribute('data-scene','inside',timeout=36000)
    expect(go).not_to_have_text('Search the hay')
    check_optional_bale()
    original_bale=read_bale()
    if w==320:
        assert original_bale==old_bale
        # Restoring the prop also moves feet saved inside its footprint to the approach.
        expect(trail).to_have_attribute('data-feet','424,366')
    for _ in range(3):
        approach_hay()
        assert read()==save
        leave()
        assert read()==save
        enter()
        check_optional_bale()
        assert read_bale()==original_bale
    approach_hay()
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-hidden.png')
    tap_world(631,220)
    check=p.get_by_role('dialog',name='Search the hay')
    expect(check).to_be_visible()
    p.keyboard.press('Escape')
    expect(check).to_have_count(0)
    assert read()==save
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
    assert read()==save
    expect(go).to_have_text('Search the hay')
    leave()
    p.context.close()
    p=open_page()
    p.goto(base+'/west-forest/',wait_until='domcontentloaded',timeout=45000)
    trail,go=p.locator('#trail'),p.locator('#go')
    expect(trail).to_have_attribute('data-scene','stable',timeout=36000)
    enter()
    check_optional_bale()
    approach_hay()
    go.tap()
    expect(p.get_by_role('dialog',name='Search the hay')).to_be_visible()
    p.reload(wait_until='domcontentloaded')
    expect(go).to_have_text('Search the hay',timeout=35000)
    assert read()==save and read_bale()==original_bale
    search(.98)
    expect(button('Raise your guard')).to_be_visible()
    assert read()['story']['stableBoy']=='found'
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-found.png')
    button('Back to trail').tap()
    p.reload(wait_until='domcontentloaded')
    expect(go).to_have_text('Face the stable boy',timeout=35000)
    go.tap()
    button('Raise your guard').tap()
    play=p.locator('.rowan-play')
    expect(play).to_have_attribute('data-phase','run')
    expect(play).to_have_attribute('data-phase','climb')
    expect(play).to_have_attribute('data-phase','aim')
    def problem():
        a,b=map(int,re.fullmatch(r'(\d\d) \+ (\d) = \?',play.locator('.rowan-equation').inner_text()).groups())
        answers=play.locator('.rowan-answers button')
        nums=list(map(int,answers.all_inner_texts()))
        assert len(set(nums))==len(nums)==3 and a+b in nums and b>0
        return a+b,nums
    def answer():
        n,_=problem()
        button(str(n)).tap()
        expect(play.locator('.right')).to_have_text(str(n))
        expect(play.locator('.rowan-line')).to_have_text('Shield up!')
        expect(play).to_have_attribute('data-phase','bounce',timeout=6000)
    total,options=problem()
    wrong=next(n for n in options if n!=total)
    button(str(wrong)).tap()
    expect(play.locator('.miss')).to_have_text(str(wrong))
    expect(play.locator('.rowan-line')).to_contain_text('Try a')
    expect(play).to_have_attribute('data-phase','fall')
    for _ in range(2):
        button('Untimed shield').tap()
        assert problem()==(total,options)
    answer()
    expect(play).to_have_attribute('data-phase','fall')
    second_kind=play.get_attribute('data-throw')
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-duel.png')
    answer()
    expect(play).to_have_attribute('data-phase','aim')
    assert sorted([second_kind,play.get_attribute('data-throw')])==['dung','hay']
    p.evaluate("""() => {
        const original=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
          if(k==='math-quest-willowmere-v3' && JSON.parse(v).story?.stableRaftersV1 && !window.wmDenied){
            window.wmDenied=true;throw new DOMException('Full','QuotaExceededError');
          }
          return original.call(this,k,v);
        };
    }""")
    answer()
    expect(button('Try saving again')).to_be_focused(timeout=10000)
    assert read()['xp']==7 and read()['story']['stableBoy']=='found'
    button('Try saving again').tap()
    expect(p.get_by_text('Rowan trusts you · +8 XP',exact=True)).to_be_visible()
    button('Ask about the lantern').tap()
    expect(p.get_by_text('The rats won’t cross this light.',exact=True)).to_be_visible()
    button('Ask about the horses').tap()
    button('Which way?').tap()
    expect(play.locator('.rowan-speech')).to_contain_text('Ripple' if w==320 else 'Bracken')
    button('Back to trail').tap()
    p.reload(wait_until='domcontentloaded')
    expect(go).to_have_text('Talk to Rowan',timeout=35000)
    if out:=os.getenv('WM_ROWAN_SHOTS'):p.screenshot(path=f'{out}/{w}-trusted.png')
    go.tap()
    expect(button('Ask about the lantern')).to_be_visible()
    expect(button('Raise your guard')).to_have_count(0)
    assert read()=={**save,'xp':15,'story':{**save['story'],'stableBoy':'trusted','stableRaftersV1':True}}
    assert not errors,errors
    assert read_bale()==original_bale
    p.context.close()
    print(f'PASS {w}: three unsearched round trips, failed Search, browser restart, reload, rematch and trust once; hero and optional bale preserved',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    base=os.getenv('WM_ROWAN_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with TemporaryDirectory() as profile:
            def reopen():
                return pw.chromium.launch_persistent_context(profile,viewport={'width':w,'height':h},
                    has_touch=True,is_mobile=True,reduced_motion='reduce',**opts)
            play(reopen,base,w,h)
