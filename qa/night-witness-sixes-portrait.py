"""Use an actual touchscreen gesture to attack the Night Witness."""
from collections import deque
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json,os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def route(marks,field):
    xy=lambda b:(b['x']+b['width']/2,b['y']+b['height']/2)
    src=marks[0]
    targets=[xy(b) for b in marks[1:3]]
    traps=[(*xy(b),min(b['width'],b['height'])*.49+2) for b in marks[3:]]
    origin=(round(field['x'])+2,round(field['y'])+2);step=4
    cell=lambda p:(round((p[0]-origin[0])/step),round((p[1]-origin[1])/step))
    real=lambda p:(origin[0]+p[0]*step,origin[1]+p[1]*step)
    def safe(p):
        x,y=real(p)
        return 0<=p[0] and 0<=p[1] and x<field['x']+field['width']-1 and y<field['y']+field['height']-1 and all((x-a)**2+(y-b)**2>r*r for a,b,r in traps)
    def go(a,z):
        parent={a:None};c=deque([a])
        while c:
            n=c.popleft()
            if n==z:
                result=[]
                while n is not None:result.append(real(n));n=parent[n]
                return result[::-1]
            for m in ((n[0]+1,n[1]),(n[0]-1,n[1]),(n[0],n[1]+1),(n[0],n[1]-1)):
                if m not in parent and safe(m):parent[m]=n;c.append(m)
        raise AssertionError('Could not route a swipe')
    a=cell(xy(src))
    z=cell(targets[0]); first=go(a,z); other=go(z,cell(targets[1]))
    return first+other[1:]

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},
            is_mobile=True,has_touch=True,reduced_motion='reduce') as context:
        page=context.new_page(); errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        seed={'started':True,'hp':40,'maxHp':40,'level':4,'xp':0,'weapon':2,'armor':2,
              'shopOwned':{'cold-iron-sword':True},'shopEquip':{'weapon':'cold-iron-sword'},'story':{}}
        page.add_init_script(f"""if(!sessionStorage.sliceQA){{
            sessionStorage.sliceQA=1;localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/combat/?villageEncounter=night-witness',wait_until='domcontentloaded')
        field=page.locator('#witness-slash-field')
        expect(field.locator('button')).to_have_count(12,timeout=30000)
        expect(page.get_by_text('Slice 3 multiples of 6')).to_be_visible()
        assert field.bounding_box()['width']>145
        initial=page.evaluate('MQ.battle.hp')
        right=[b for b in field.locator('button').all() if int(b.inner_text())%6==0]
        wrong=[b for b in field.locator('button').all() if int(b.inner_text())%6!=0]
        if shots:=os.getenv('WM_SLASH_SHOTS'):page.screenshot(path=Path(shots)/f'witness-sixes-{w}.png')
        cdp=context.new_cdp_session(page)
        def touch(action,x=0,y=0):
            cdp.send('Input.dispatchTouchEvent',{'type':action,'touchPoints':([] if action in ('touchEnd','touchCancel') else [{'x':x,'y':y}])})
        def centre(b):
            r=b.bounding_box();return r['x']+r['width']/2,r['y']+r['height']/2
        touch('touchStart',*centre(right[0]));touch('touchCancel')
        expect(field.locator('.cut')).to_have_count(0)
        touch('touchStart',*centre(right[0]));touch('touchEnd')
        expect(page.locator('.witness-slash-note')).to_contain_text('Finish all three')
        assert page.evaluate('MQ.battle.hp')==initial and not page.evaluate('MQ.battle.busy')
        coords=route([b.bounding_box() for b in right+wrong],field.bounding_box())
        touch('touchStart',*coords[0])
        for x,y in coords[1:]:touch('touchMove',x,y)
        expect(field.locator('.cut')).to_have_count(3)
        assert not page.evaluate('MQ.battle.busy')
        if shots:page.screenshot(path=Path(shots)/f'witness-sixes-swipe-{w}.png')
        touch('touchEnd')
        page.wait_for_function('MQ.battle.hp<'+str(initial))
        expect(field.locator('button:enabled')).to_have_count(12,timeout=20000)
        wrong=next(b for b in field.locator('button').all() if int(b.inner_text())%6)
        hp=page.evaluate('MQ.battle.hp')
        touch('touchStart',*centre(wrong));touch('touchEnd')
        expect(page.locator('.witness-slash-note')).to_contain_text('wasn’t a multiple')
        expect(field.locator('button:enabled')).to_have_count(12,timeout=20000)
        page.get_by_role('button',name='Tap instead',exact=True).tap()
        for b in field.locator('button').all():
            if int(b.inner_text())%6==0:b.tap()
        page.wait_for_function('MQ.battle.hp<'+str(hp))
        assert not errors,errors
        print(f'PASS {w}×{h}: canceled and partial drags safe; full continuous swipe attacks; wrong rune misses; tap fallback attacks',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        url=os.getenv('WM_SLASH_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,url,w,h)
        browser.close()
