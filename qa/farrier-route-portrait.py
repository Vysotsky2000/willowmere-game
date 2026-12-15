"""Full touch journey through both the loft and farrier, using the local game.
Run with WM_CHROME and optionally WM_ROWAN_SHOTS or WM_CASE as in rowan-route-portrait.py.
"""
import json
import os
import re
import runpy
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

road=runpy.run_path(str(Path(__file__).with_name('rowan-route-portrait.py')))
button=road['button']
KEY=road['KEY']
trail_clue='Hoofprints lead deeper into the woods. None turn back.'

def travel(p,label):
    # A normal path may be interrupted by a roaming encounter. Use the
    # existing retreat control, which resumes the route without a reward.
    start=time.monotonic()
    while time.monotonic()-start<85:
        go=p.locator('#go')
        if go.is_visible() and go.inner_text()==label and go.is_enabled():
            return
        retreat=button(p,'Retreat')
        if retreat.is_visible():
            retreat.tap()
        else:p.wait_for_timeout(220)
    raise AssertionError('Did not reach '+label)

def to_forest(p,old,read,snap):
    b=lambda name:button(p,name)
    go=p.locator('#go')
    road['arrive'](p,old,snap)
    if old:
        assert 'stableRaftersV1' not in read()['story'] and read()['story']['stableBoy']=='trusted'
        go.tap()
    else:road['search'](p)
    if p.viewport_size['width']==320 and p.locator('#music-toggle').get_attribute('aria-pressed')=='true':
        p.locator('#music-toggle').tap()
    pre=read()
    b('Raise your guard').tap()
    guard=p.locator('.rowan-play')
    for _ in range(3):
        expect(guard).to_have_attribute('data-phase','aim',timeout=12000)
        a,b1=map(int,re.findall(r'\d+',p.locator('.rowan-equation').inner_text()))
        b(str(a+b1)).tap()
        expect(guard).to_have_attribute('data-phase','bounce',timeout=8000)
    expect(b('Which way?')).to_be_visible(timeout=10000)
    b('Which way?').tap()
    expect(p.locator('.rowan-speech')).to_contain_text('farrier’s cottage')
    snap('21-hint')
    assert read()=={**pre,'xp':pre['xp']+(0 if old else 8),
        'story':{**pre['story'],'stableBoy':'trusted','stableRaftersV1':True}}
    if not old:
        b('Walk to the stalls').tap()
        travel(p,'Check stalls')
        go.tap()
        b('Follow the hoofprints').tap()
        b('To yard').tap()
    else:b('Walk to the yard').tap()
    travel(p,'Step outside')
    go.tap()
    expect(p.locator('#clue')).to_contain_text('farrier’s cottage')
    expect(go).to_have_text('Enter stable')
    b('Paths').tap()
    expect(p.locator('.horse-journal')).to_contain_text('farrier’s cottage')
    b('West forest').tap()
    travel(p,'Enter forest')
    go.tap()
    expect(p.locator('#trail')).to_have_attribute('data-scene','forest')
    expect(go).to_contain_text('Farrier’s cottage')
    snap('22-forest-gate')

def fit(p,w,h,read,snap,downstream=False):
    b=lambda name:button(p,name)
    q=p.locator
    go=q('#go')
    canvas=q('#trail')
    root=q('.farrier')
    def stage(name):
        expect(root).to_have_attribute('data-stage',name,timeout=26000)
    def enter():
        expect(go).to_have_text('Enter farrier’s cottage')
        go.tap()
        expect(canvas).to_have_attribute('data-scene','farrier',timeout=40000)
        expect(b('Back outside')).to_be_visible()
    def speech():
        # Map the actor tile to the screen. Verify the speech pointer lands
        # on the active farrier, including the pointing pose.
        p.wait_for_timeout(260)
        tail=q('.farrier-voice').evaluate("""s=>[s.getBoundingClientRect().left+
          parseFloat(s.style.getPropertyValue('--mouth')),s.getBoundingClientRect().bottom]""")
        man=p.evaluate('lastFarrier')
        assert man and 0<man[0]<w and 0<man[1]<h,(man,tail)
        assert abs(tail[0]-man[0])<30 and 0<man[1]-tail[1]<48,(man,tail)
        assert tail[1]<h*.46 and q('.farrier-voice').bounding_box()['y']>53
        return [round(v) for v in tail]
    def feet():
        return list(map(float,canvas.get_attribute('data-feet').split(',')))
    def targetSizes():
        boxes=[el.bounding_box() for el in q('[data-size]').all()]
        assert len(boxes)==3
        assert all(r['width']>=72 and r['height']>=70 and r['y']+r['height']<=h for r in boxes)
        assert all(y['x']-x['x']-x['width']>=9 for x,y in zip(boxes,boxes[1:]))
        return int(boxes[0]['width']),int(boxes[0]['height'])
    pre=read()
    original=feet()
    assert abs(original[0]-345)<27 and abs(original[1]-269)<27
    snap('23-old-eave')
    enter()
    stage('welcome')
    p.wait_for_timeout(800)
    assert read()==pre
    tail=speech()
    snap('24-hearth')
    b('Look at the loose shoe').tap()
    stage('measure')
    opened=q('.farrier-gauge').bounding_box()
    snap('25-gauge')
    b('Close the gauge').tap()
    stage('slide')
    stage('choose')
    dims=targetSizes()
    assert abs(opened['y']-q('.farrier-gauge').bounding_box()['y'])<=1
    speech()
    measured=read()
    state=measured['story']['westFarrier']
    assert set(state.keys())=={'version','width','fitted'} and state['fitted'] is False
    assert measured=={**pre,'story':{**pre['story'],'westFarrier':state}}
    left,right=map(int,re.findall(r'\d+',q('.farrier-gauge').get_attribute('aria-label')))
    assert left+right==state['width']
    snap('26-choose')
    b('Back outside').tap()
    expect(canvas).to_have_attribute('data-scene','forest')
    assert feet()==original
    p.reload(wait_until='domcontentloaded')
    expect(go).to_have_text('Enter farrier’s cottage',timeout=35000)
    enter()
    stage('choose')
    assert read()==measured
    expect(q('.farrier-gauge')).to_have_attribute('aria-label',f'{left} plus {right} centimetres')
    p.reload(wait_until='domcontentloaded')
    stage('choose')
    assert read()==measured
    targetSizes()
    snaps=[]
    for n in (11,13,15):
        if n==left+right:continue
        b(f'{n} cm shoe').tap()
        stage('miss')
        assert read()==measured
        expect(q('.shoe-hint')).to_contain_text('Too wide' if n>state['width'] else 'Too narrow')
        expect(q('.moving-shoe')).to_be_visible()
        snap('27-wrong-'+str(n))
        stage('choose')
        expect(b(f'{n} cm shoe')).to_be_disabled()
        snaps.append(n)
    assert len(snaps)==2
    b(f'{left+right} cm shoe').tap()
    stage('seat')
    expect(q('.moving-shoe')).to_be_visible()
    snap('28-fits')
    stage('settled')
    p.wait_for_timeout(420)
    assert p.evaluate('lastHorse')==2
    snap('29-rest')
    after=read()
    assert after=={**pre,'story':{**pre['story'],'westFarrier':{**state,'fitted':True}}}
    b('Look out back').tap()
    stage('tracks')
    end_tail=speech()
    expect(q('.farrier-hud')).to_contain_text(trail_clue)
    snap('30-tracks')
    b('Back outside').tap()
    expect(go).to_have_text('Enter farrier’s cottage')
    p.evaluate('window.lastHorse=null')
    enter()
    stage('tracks')
    p.wait_for_timeout(400)
    assert p.evaluate('lastHorse') is None
    snap('30-return')
    expect(q('[data-size]')).to_have_count(0)
    assert read()==after
    b('Walk to the hoofprints').tap()
    travel(p,'Read hoofprints')
    expect(q('#hoof-note')).to_have_text(trail_clue)
    assert abs(feet()[0]-431)<27 and abs(feet()[1]-296)<27
    go.tap()
    expect(q('.horse-journal')).to_contain_text(trail_clue)
    b('Back to trail').tap()
    p.reload(wait_until='domcontentloaded')
    expect(canvas).to_have_attribute('data-scene','forest',timeout=32000)
    expect(q('#hoof-note')).to_have_text(trail_clue)
    expect(q('#hoof-note')).to_be_visible()
    snap('31-path-reload')
    b('Paths').tap()
    journal=q('.horse-journal')
    expect(journal).to_contain_text(trail_clue)
    snap('32-journal')
    assert read()==after
    print('PASS fit',w,h,'shoe',state['width'],'taps',dims,'bubble tails',tail,end_tail,flush=True)
    if downstream:
        expect(journal).to_contain_text('All three horses are home.')
        expect(journal.locator('[data-follow]')).to_have_count(0)
        b('Forester’s hut').tap()
        travel(p,'Leave the feed')
        go.tap()
        expect(p.get_by_role('heading',name='First ride complete')).to_be_visible()
        final=read()
        assert final=={**after,'xp':after['xp']+10,'gold':after['gold']+4,
          'story':{**after['story'],'westRideDelivery':'delivered'}}
        b('Back to trail').tap()
        p.reload(wait_until='domcontentloaded')
        expect(q('#clue')).to_have_text('Ride the woodland trail.',timeout=40000)
        assert read()==final
        return
    horse='Ripple' if 'bracken' in after['story']['westHerd']['home'] else 'Bracken'
    b('Track '+horse).tap()
    travel(p,'Approach '+horse)
    go.tap()
    expect(q('#panel h2')).to_contain_text(horse)
    snap('33-next-horse')
    b('Back to trail').tap()
    assert read()==after
    b('To stable').tap()
    travel(p,'Enter stable yard')
    go.tap()
    expect(canvas).to_have_attribute('data-scene','stable')
    b('Paths').tap()
    expect(journal).to_contain_text(trail_clue)
    assert read()==after
    print('PASS route',w,h,horse,'and the normal gate back',flush=True)

def hook(p):
    p.add_init_script("""window.touchLog=JSON.parse(sessionStorage.farrierTouches||'[]');
      window.lastFarrier=null;window.lastHorse=null;
      document.addEventListener('pointerdown',e=>{
        touchLog.push([e.isTrusted,e.pointerType]);
        sessionStorage.farrierTouches=JSON.stringify(touchLog);
      },true);
      const paint=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(im,...a) {
        if(this.canvas.id==='trail' && im.src?.includes('farrier-company-v1')) {
          const [x,y,w,h]=a.slice(-4),m=this.getTransform();
          if(a[1]){
           const pos=m.transformPoint(new DOMPoint(x+w*.54,y+h*.16));
           lastFarrier=[pos.x*innerWidth/this.canvas.width,pos.y*innerHeight/this.canvas.height];
          } else lastHorse=a[0]/a[2];
        }
        return paint.apply(this,[im,...a]);
      };""")

def verify(browser,w,h,mode):
    tag=str(w)+'-'+mode
    old=mode=='legacy'
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1.5,is_mobile=True,has_touch=True,
      reduced_motion='reduce' if w==320 else 'no-preference',service_workers='block')
    ctx.route('**/*',road['serve'])
    p=ctx.new_page()
    p.set_default_timeout(20000)
    errors=[]
    p.on('crash',lambda _:errors.append('Browser tab crashed'))
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    hook(p)
    key=KEY+'-slot-2-g-1' if old else KEY
    read=lambda:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
    dest=Path(os.environ['WM_ROWAN_SHOTS'])/tag if 'WM_ROWAN_SHOTS' in os.environ else None
    if dest:dest.mkdir(parents=True,exist_ok=True)
    def snap(name):
        if dest:p.screenshot(path=dest/(name+'.png'),scale='css')
    try:
        if old:
            data={'willowmere-selected-character-v1':'2','willowmere-character-generation-v1-2':'1',
                key:json.dumps(road['old_hero']()),KEY:json.dumps({'started':True,'xp':19})}
        elif mode=='trained':
            hero=road['old_hero']()
            hero['story'].update(westRideDelivery='packed',westHerd=dict(started=True,home=['bracken','ripple','ember'],following=[],trained=True))
            data={'willowmere-selected-character-v1':'1',key:json.dumps(hero),
                  key+'-west-trail-v1':json.dumps(dict(scene='forest',x=418,y=239,face='left',mounted=True))}
        if old or mode=='trained':
            p.add_init_script("""if(!sessionStorage.oneFixture) {
              sessionStorage.oneFixture='1';for(const [k,v] of Object.entries("""+json.dumps(data)+"""))localStorage.setItem(k,v);
            }""")
        if mode=='trained':
            p.goto(road['BASE']+'/west-forest/',wait_until='domcontentloaded')
            expect(p.locator('#go')).to_have_text('Leave the feed',timeout=40000)
            button(p,'Paths').tap()
            button(p,'Farrier’s cottage').tap()
        else:
            to_forest(p,old,read,snap)
            p.locator('#go').tap()
        travel(p,'Enter farrier’s cottage')
        p.wait_for_timeout(350)
        fit(p,w,h,read,snap,mode=='trained')
        assert not errors,errors
        events=p.evaluate('touchLog')
        assert events and all(trusted and kind=='touch' for trusted,kind in events),events
        if old:assert p.evaluate('k=>JSON.parse(localStorage.getItem(k)).xp',KEY)==19
        print('PASS',tag,len(events),'trusted touch events',flush=True)
    except BaseException:
        print('FAIL',tag,p.url,errors,flush=True)
        try:
            print(p.locator('body').inner_text()[:800],flush=True)
            snap('failure')
        except Exception:pass
        raise
    finally:ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'))
        for w,h in [(393,852),(320,680)]:
            for mode in ['trained','legacy','fresh']:
                if os.environ.get('WM_CASE') not in (None,str(w)+'-'+mode):continue
                verify(browser,w,h,mode)
        browser.close()
