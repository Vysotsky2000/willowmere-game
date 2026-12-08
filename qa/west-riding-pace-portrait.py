"""Measure real touch travel and roll on a hard contact, not on assisted routes."""
import json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def play(browser, base, w,h):
    def hero(dex=10, rank=1, mounted=False, scene='forest', high=.99):
        c=browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce')
        p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        flags={'westHerd':{'started':True,'trained':True,'home':['bracken','ripple','ember']}}
        state=dict(started=True,hp=7,maxHp=7,stats={'DEX':dex},skills={'Ride':rank},story=flags)
        pos=dict(scene=scene,mounted=mounted,x=1500 if scene=='forest' else 385,y=484 if scene=='forest' else 355,face='left')
        p.add_init_script(f"""if(!sessionStorage.wmPace){{
            sessionStorage.wmPace=1;localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(pos))});
        }} Math.random=()=>{high};""")
        p.goto(base+'/west-forest/?qa=1',wait_until='domcontentloaded')
        trail=p.locator('#trail');expect(trail).to_have_attribute('data-feet',re.compile(r'\d+,\d+'),timeout=35000)
        expect(trail).to_have_attribute('data-mounted',str(mounted).lower())
        return c,p,trail,errors
    def touch(p,dx,dy,millis,selector='#stick'):
        stick=p.locator(selector);box=stick.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        spread=box['width']*.38
        assert stick.evaluate("(e,xy)=>e.contains(document.elementFromPoint(...xy))",[x,y])
        c=p.context.new_cdp_session(p)
        c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx*spread,'y':y+dy*spread}]})
        p.wait_for_timeout(millis)
        c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
    def feet(t):return [int(n) for n in t.get_attribute('data-feet').split(',')]
    def distance(**kw):
        canter=kw.pop('canter',False)
        c,p,t,errors=hero(**kw)
        before=feet(t)
        if canter:
            p.get_by_role('button',name='Canter').tap()
            expect(t).to_have_attribute('data-gait','canter')
        touch(p,-1,0,290)
        delta=before[0]-feet(t)[0]
        if canter:
            expect(p.locator('#ride-breath')).not_to_have_attribute('value','100')
            p.get_by_role('button',name='Ease to trot').tap()
            expect(t).to_have_attribute('data-gait','trot')
        assert not errors,errors
        c.close()
        return delta
    slow=distance(dex=6);fast=distance(dex=19)
    trot=distance(rank=1,mounted=True);skilled=distance(rank=6,mounted=True)
    sprint=distance(rank=1,mounted=True,canter=True)
    assert fast>slow+5 and skilled>trot+8 and sprint>trot+6,(slow,fast,trot,skilled,sprint)
    print(w,'travel',slow,fast,trot,skilled,sprint,flush=True)
    for high,stayed in ((.99,True),(.01,False)):
        c,p,t,errors=hero(mounted=True,scene='stable',high=high)
        touch(p,0,1,1150)
        expect(p.locator('#notice')).to_contain_text('Ride check:')
        expect(t).to_have_attribute('data-mounted',str(stayed).lower())
        if not stayed:
            expect(p.locator('#notice')).to_contain_text('You fall off')
            p.reload(wait_until='domcontentloaded')
            expect(t).to_have_attribute('data-mounted','false')
            p.get_by_role('button',name='Mount',exact=True).tap()
            expect(t).to_have_attribute('data-mounted','true')
        else:
            expect(p.locator('#notice')).to_contain_text('You stay in the saddle')
        assert not errors,errors
        c.close()
    with browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True) as c:
        p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        flags={'healerRescued':True,'firstNightWarningSeen':True,'westHerd':{'started':True,'trained':True,'home':['bracken','ripple','ember']}}
        state=dict(started=True,hp=7,maxHp=7,level=4,winCount=12,roamWins=10,horrorQuiet=True,skills={'Ride':1},
                   villagePosition={'x':438,'y':563,'face':'up','mounted':True},story=flags)
        p.add_init_script(f'''if(!sessionStorage.wmVillagePace){{
            sessionStorage.wmVillagePace=1;localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }} Math.random=()=>.01;''')
        p.goto(base+'/village-2d/',wait_until='domcontentloaded')
        expect(p.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'),timeout=35000)
        touch(p,0,-1,980,'#joystick')
        expect(p.locator('#note')).to_contain_text('You fall off')
        saved=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        assert not saved['villagePosition'].get('mounted') and saved['hp']==7 and not errors,errors
    print(f'PASS {w}: Dex and Ride speeds, canter, solid collision, stay and fall, reload and remount; village fall',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_RIDE_PACE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for size in ((393,852),(320,680)):play(browser,base,*size)
    browser.close()
