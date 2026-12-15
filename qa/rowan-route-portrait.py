"""Touch-only Willowmere road → Rowan → herd. Run from a local copy of main.

No Test Kit, game teleport, time control or direct encounter invocation. In a
new isolated context the site's normal HTTPS requests are fulfilled from the
checkout, never deployed. Set WM_ROWAN_SHOTS to retain in-game captures.
"""
import json
import mimetypes
import os
import re
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE='https://willowm.bitbucket.io'
KEY='math-quest-willowmere-v3'
SHOTS=os.environ.get('WM_ROWAN_SHOTS')

def serve(route):
    u=urlparse(route.request.url)
    assert u.netloc=='willowm.bitbucket.io',u.netloc
    f=(ROOT/unquote(u.path).lstrip('/')).resolve()
    if f.is_dir(): f=f/'index.html'
    assert ROOT in f.parents
    if f.is_file():
        route.fulfill(path=f,content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
    else:
        route.fulfill(status=404,body='Not found')

def button(p,label):
    return p.get_by_role('button',name=label,exact=True)

def battle(p):
    # Only solve what's actually printed on ordinary road encounters.
    for _ in range(40):
        prompt=p.locator('#combat-question .question:visible').first
        end=button(p,'Continue the adventure')
        training=p.locator('[data-training-choice]').first
        p.wait_for_function("""()=>location.pathname==='/village-2d/'||
          document.querySelector('#combat-question .question,[data-training-choice],[data-action=end-battle]')||
          document.body.innerText.includes('Continue the adventure')""",timeout=26000)
        if urlparse(p.url).path=='/village-2d/': return
        if training.is_visible():
            training.tap()
            p.wait_for_timeout(900)
        elif end.is_visible():
            end.tap()
            p.wait_for_timeout(900)
        elif prompt.is_visible():
            task=' '.join(prompt.inner_text().split())
            pair=re.fullmatch(r'(\d+) ([×+−÷]) (\d+)(?: ([+−]) (\d+))? = \?',task)
            if pair:
                a,op,b,op2,c=pair.groups()
                a,b=int(a),int(b)
                n={'×':a*b,'+':a+b,'−':a-b,'÷':a//b}[op]
                if c:n+=int(c)*(1 if op2=='+' else -1)
            else:
                a,b,total=re.fullmatch(r'(\d+|\?) × (\d+|\?) = (\d+)',task).groups()
                n=int(total)//int(b if a=='?' else a)
            old=prompt.element_handle()
            button(p,str(n)).tap()
            p.wait_for_function("""e=>!e.isConnected||!!document.querySelector('[data-action=end-battle]')""",arg=old)
        else:p.wait_for_timeout(350)
    raise AssertionError('Road interrupted')

def arrive(p,old,snap):
    p.goto(BASE+'/village-2d/',wait_until='domcontentloaded',timeout=75000)
    if not old:
        button(p,'Create and play').first.tap(timeout=30000)
        expect(p.locator('[data-sheet-action="create-character"]').first).not_to_be_visible(timeout=25000)
    for attempt in range(10):
        b=button(p,'Resume to West Stable')
        if attempt and b.is_visible():b.tap()
        else:
            p.locator('#village-map').tap(timeout=30000)
            road=button(p,'Follow road to West Stable · Optional')
            road.scroll_into_view_if_needed()
            if not attempt:snap('01-map')
            road.tap()
        result=p.wait_for_function("""()=>location.pathname==='/combat/'?'battle':
          (document.querySelector('#interact')?.getAttribute('aria-label')==='Enter West Stable'&&
          document.querySelector('#world')?.dataset.route==='0'?'stable':false)""",timeout=50000).json_value()
        if result=='stable':break
        battle(p)
        p.wait_for_timeout(700)
    else:raise AssertionError('West Stable entrance')
    snap('02-sign')
    button(p,'Enter West Stable').tap()
    expect(p.locator('#go')).to_be_enabled(timeout=50000)
    assert p.url in (BASE+'/west-forest/',BASE+'/west-forest/?from=village')
    button(p,'Paths').tap()
    button(p,'Stable doorway').tap()
    expect(p.locator('#go')).to_have_text('Enter stable',timeout=25000)
    snap('03-door')
    p.locator('#go').tap()
    expect(p.locator('#trail')).to_have_attribute('data-scene','inside',timeout=30000)
    expect(p.locator('#rowan-cue')).to_be_visible()
    snap('04-inside')
    p.locator('#rowan-cue').tap()
    expect(p.locator('#go')).to_have_text('Face the stable boy' if old else 'Search the hay',timeout=20000)
    p.wait_for_timeout(350)
    snap('05-discovery')

def search(p):
    for _ in range(8):
        p.locator('#go').tap()
        dialog=p.get_by_role('dialog',name='Search the hay')
        expect(dialog).to_be_visible()
        for task in dialog.locator('[data-q]').all():
            a,b=map(int,re.findall(r'\d+',task.inner_text()))
            task.tap()
            button(p,f'Answer {a*b}').tap()
        expect(dialog).to_have_count(0,timeout=14000)
        p.wait_for_timeout(250)
        if button(p,'Raise your guard').is_visible():return
    raise AssertionError('No successful Search roll')

def old_hero():
    return dict(started=True,className='Ranger',level=3,hp=7,maxHp=7,xp=55,gold=38,
      skills={'Ride':3,'Search':2},inventory={'millRootToken':True,'sisterCompass':True},
      equipment={'shield':'runed-shield'},shopOwned={'runed-shield':True,'rusted-mail':True},
      shopEquip={'torso':'rusted-mail'},story={'stableBoy':'trusted','healerRescued':True,
        'westHerd':dict(started=True,home=['bracken'],following=[],trained=False)},
      villagePosition={'x':176,'y':501,'face':'left'})

def run(browser,w,h,old):
    reduced=w==320
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
       device_scale_factor=1.5,reduced_motion='reduce' if reduced else 'no-preference',service_workers='block')
    ctx.route('**/*',serve)
    p=ctx.new_page()
    p.set_default_timeout(16000)
    tag=f'{w}-'+('legacy' if old else 'fresh')
    dest=Path(SHOTS)/tag if SHOTS else None
    if dest:dest.mkdir(parents=True,exist_ok=True)
    def snap(name):
        if dest:p.screenshot(path=dest/(name+'.png'),scale='css')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    b=lambda label:button(p,label)
    q=p.locator
    key=KEY+'-slot-2-g-1' if old else KEY
    if old:
        fixture={'willowmere-selected-character-v1':'2','willowmere-character-generation-v1-2':'1',
                 key:json.dumps(old_hero()),KEY:json.dumps({'xp':11,'started':True})}
        p.add_init_script("""if(!sessionStorage.rowanSeed){sessionStorage.rowanSeed='1';
          for(const [k,v] of Object.entries("""+json.dumps(fixture)+"""))localStorage.setItem(k,v);}""")
    read=lambda:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
    p.add_init_script("""window.touches=[];
      document.addEventListener('pointerdown',e=>touches.push([e.isTrusted,e.pointerType]),true);
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      window.views=[];
      CanvasRenderingContext2D.prototype.drawImage=function(img,...a) {
        if(this.canvas.id==='trail'&&img.src&&document.querySelector('.rowan-play')){
          const name=img.src.split('/').pop().split('?')[0];
          if(/stable-boy|rowan-moves|rowan-timber|shield|buckler/.test(name)){
            const m=this.getTransform(), ratio=innerWidth/this.canvas.width;
            const [x,y,w,h]=a.slice(-4);
            const pos=m.transformPoint(new DOMPoint(x+w/2,y+h/2));
            const kind=name.includes('timber')?a[0]+','+a[1]:name;
            views.push([performance.now(),kind,Math.round(pos.x*ratio),Math.round(pos.y*ratio),
              Math.round(m.a*w*ratio),Math.round(m.d*h*ratio),document.querySelector('.rowan-play').dataset.phase]);
          }
        }
        return draw.call(this,img,...a);
      };""")
    try:
        arrive(p,old,snap)
        if reduced:
            if q('#music-toggle').get_attribute('aria-pressed')=='true':q('#music-toggle').tap()
            expect(q('#music-toggle')).to_have_attribute('aria-label','Turn music on')
        else:
            expect(q('#music-toggle')).to_have_attribute('aria-pressed','true',timeout=12000)
        initial=read()
        assert not initial.get('testKit')
        if old:
            assert initial['story']['stableBoy']=='trusted' and 'stableRaftersV1' not in initial['story']
            q('#go').tap()
        else:search(p)
        play=q('.rowan-play')
        expect(b('Raise your guard')).to_be_visible()
        snap('06-spot')
        b('Back to trail').tap()
        expect(q('#go')).to_have_text('Face the stable boy')
        pre=read()
        if old:assert pre==initial
        else:assert pre['story']['stableBoy']=='found'
        p.reload(wait_until='domcontentloaded')
        expect(q('#go')).to_have_text('Face the stable boy',timeout=30000)
        q('#go').tap()
        expect(b('Raise your guard')).to_be_visible()
        p.evaluate("""()=>{
          const engine=window.WillowmereBattleMusic,fx=engine.effect;
          window.notes=[];
          engine.effect=f=>fx((audio,bus)=>{
            notes.push([performance.now(),document.querySelector('.rowan-play')?.dataset.phase]);
            f(audio,bus);
          });
        }""")
        b('Raise your guard').tap()
        def phase(name,timeout=10000):
            expect(play).to_have_attribute('data-phase',name,timeout=timeout)
        phase('run')
        p.wait_for_timeout(400)
        snap('07-run')
        phase('climb')
        p.wait_for_timeout(460)
        snap('08-climb')
        throws=[]
        def problem():
            a,extra=map(int,re.fullmatch(r'(\d\d) \+ (\d) = \?',q('.rowan-equation').inner_text()).groups())
            opts=list(map(int,q('.rowan-answers button').all_inner_texts()))
            boxes=[node.bounding_box() for node in q('.rowan-answers button').all()]
            assert all(r['width']>=60 and r['height']>=48 and r['y']+r['height']<h for r in boxes)
            assert all(y['x']-x['x']-x['width']>=9 for x,y in zip(boxes,boxes[1:]))
            assert a+extra in opts and extra>0 and len(set(opts))==len(opts)==3
            return (a,extra,opts)
        for i in range(3):
            phase('aim')
            p.wait_for_timeout(280)
            kind=play.get_attribute('data-throw')
            throws.append(kind)
            a,extra,opts=task=problem()
            snap(f'09-{i}-{kind}-aim')
            phase('fall')
            p.wait_for_timeout(2200)
            snap(f'10-{i}-{kind}-air')
            if i==0:
                b('Untimed shield').tap()
                assert problem()==task
                b('Untimed shield').tap()
                assert problem()==task
                wrong=next(n for n in opts if n!=a+extra)
                b(str(wrong)).tap()
                expect(q('.miss')).to_be_visible()
                snap('11-wrong')
                assert problem()==task and read()==pre
                if not old:
                    phase('land',25000)
                    p.wait_for_timeout(290)
                    snap('12-land')
                    phase('retry')
                    assert read()==pre
                    b('Try again · no timer').tap()
                    assert problem()==task
                    expect(b('Untimed shield')).to_have_attribute('aria-pressed','true')
                    b('Untimed shield').tap()
                    phase('fall')
                    p.wait_for_timeout(1300)
            b(str(a+extra)).tap()
            expect(q('.right')).to_have_text(str(a+extra))
            p.wait_for_timeout(260)
            phase('fall')
            snap(f'13-{i}-{kind}-raised')
            phase('bounce')
            p.wait_for_timeout(130)
            snap(f'14-{i}-{kind}-bounce')
        assert throws[0]=='hay' and sorted(throws)==['dung','hay','hay']
        phase('descend')
        snap('15-down')
        phase('talk')
        snap('16-talk')
        assert read()=={**pre,'xp':pre['xp']+(0 if old else 8),
            'story':{**pre['story'],'stableBoy':'trusted','stableRaftersV1':True}},read()
        saved=read()
        if old:
            expect(q('.rowan-award')).to_have_count(0)
            assert p.evaluate('k=>JSON.parse(localStorage.getItem(k)).xp',KEY)==11
        else:expect(q('.rowan-award')).to_contain_text('+8 XP')
        telemetry=p.evaluate("""()=>({touches,views,notes,sound:WillowmereBattleMusic.status()})""")
        shots=telemetry['views']
        assert all(trusted and kind=='touch' for trusted,kind in telemetry['touches'])
        assert bool(telemetry['notes'])!=reduced,(tag,telemetry['sound'])
        assert telemetry['sound']['enabled']!=reduced
        for phase_name,axis in [('run',2),('climb',3),('descend',3)]:
            pts=[r[axis] for r in shots if r[1].startswith('rowan-moves') and r[-1]==phase_name]
            assert len(pts)>4 and max(pts)-min(pts)>95,(tag,phase_name,pts)
        for item in ('100,116','200,236'):
            ys=[r[3] for r in shots if r[1]==item and r[-1]=='fall' and 145<r[3]<h*.62 and r[2]<w*.78]
            assert len(ys)>5 and max(ys)-min(ys)>70,(tag,item,ys)
        shields=[r for r in shots if 'shield' in r[1] and r[-1]=='fall']
        assert shields and ('runed' in shields[0][1])==old,tag
        speaker=next(r for r in reversed(shots) if r[1]=='stable-boy.svg')
        tail=q('.rowan-speech').evaluate("""s=>[s.getBoundingClientRect().left+
              parseFloat(s.style.getPropertyValue('--rowan-tail')),s.getBoundingClientRect().bottom]""")
        assert abs(speaker[2]-tail[0])<14 and 0<speaker[3]-.31*speaker[5]-tail[1]<32,(speaker,tail)
        b('Which way?').tap()
        snap('17-lead')
        b('Back to trail').tap()
        p.reload(wait_until='domcontentloaded')
        expect(q('#go')).to_have_text('Talk to Rowan',timeout=30000)
        q('#go').tap()
        expect(b('Which way?')).to_be_visible()
        expect(b('Raise your guard')).to_have_count(0)
        expect(q('.rowan-award')).to_have_count(0)
        assert read()==saved
        b('Which way?').tap()
        if not old:
            b('Walk to the stalls').tap()
            expect(q('#go')).to_have_text('Check stalls')
            q('#go').tap()
            snap('18-stalls')
            b('Follow the hoofprints').tap()
            assert read()['story']['westHerd']==dict(started=True,home=[],following=[],trained=False)
            b('To yard').tap()
        else:b('Walk to the yard').tap()
        expect(q('#go')).to_have_text('Step outside')
        q('#go').tap()
        expect(q('#trail')).to_have_attribute('data-scene','stable')
        snap('19-yard')
        b('Paths').tap()
        b('West forest').tap()
        expect(q('#go')).to_have_text('Enter forest')
        q('#go').tap()
        expect(q('#trail')).to_have_attribute('data-scene','forest')
        snap('20-forest')
        if old:assert read()==saved
        assert not errors,errors
        print('PASS',tag,'throws',throws,'effects',len(telemetry['notes']),'touches',len(telemetry['touches']),
              'XP',pre['xp'],'→',saved['xp'],'speaker',speaker[2:4],'tail',tail,flush=True)
    except BaseException:
        print('FAIL',tag,p.url,errors,q('body').inner_text()[:900],flush=True)
        snap('failure')
        raise
    finally:ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'))
        for w,h in [(393,852),(320,680)]:
            for legacy in (True,False):
                if os.environ.get('WM_CASE') not in (None,str(w)+('-legacy' if legacy else '-fresh')):continue
                run(browser,w,h,legacy)
        browser.close()
