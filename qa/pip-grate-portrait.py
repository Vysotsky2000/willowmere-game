"""Phone proof through the ordinary village entrance. Every context has disposable storage."""
import argparse, math, os, re, runpy, time
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[1]
helpers=runpy.run_path(str(ROOT/'qa/east-house-stories-portrait.py'))
Walk=helpers['HouseWalk']
basewalk=helpers['walk']
class GrateWalk(Walk):
    def illustrated(self):
        wheel=self.page.get_by_role('img',name='High water covers the stepping stones.')
        if wheel.is_visible():
            expect(wheel).to_be_in_viewport()
            return None
        return super().illustrated()
    def travel(self,points):
        for end in points:
            deadline=time.monotonic()+14
            while math.dist(basewalk['read_hero'](self.page),end)>9:
                combat=self.page.locator('#east-combat[open]')
                if combat.is_visible():
                    combat.get_by_role('button',name='Step back').tap()
                    continue
                assert time.monotonic()<deadline,(end,basewalk['read_hero'](self.page))
                x,y=basewalk['read_hero'](self.page)
                dx,dy=end[0]-x,end[1]-y;d=math.hypot(dx,dy)
                box=self.page.locator('#east-stick').bounding_box()
                cx,cy=box['x']+box['width']/2,box['y']+box['height']/2
                r=box['width']*.15
                def event(kind,pts):self.touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=pts))
                event('touchStart',[dict(x=cx,y=cy)])
                event('touchMove',[dict(x=cx+r*dx/d,y=cy+r*dy/d)])
                self.page.wait_for_timeout(min(230,max(55,int(d*4))))
                event('touchEnd',[])
    def from_cottage(self):
        self.outside()
        # The covered cottage lane bends around two building bases.
        self.travel([(734,337),(753,340),(780,336),(807,326),(829,319),(844,321),(858,329)])
    def inspect(self):
        p=self.page
        marker=p.locator('[data-place="drain"]')
        expect(marker).to_have_accessible_name('Look through the grate')
        before=basewalk['read_hero'](p)
        marker.tap()
        expect(p.locator('.pip-grate-view')).to_be_visible()
        assert math.dist(before,basewalk['read_hero'](p))<.2,'Inspection moved the hero'
        return p.locator('#east-line').inner_text()
def shadow(t,lose=False):
    p=t.page
    t.go('drain');t.say('Fight the shadow')
    modal=p.locator('#east-combat')
    for _ in range(7):
        if modal.get_by_role('button',name='Continue').is_visible():break
        if modal.get_by_role('button',name='Steady yourself').is_visible():
            modal.get_by_role('button',name='Steady yourself').tap()
        equation=modal.locator('.east-equation')
        expect(equation).to_be_visible()
        a,b=map(int,re.findall(r'\d+',equation.inner_text()))
        buttons=modal.locator('[data-east-value]:enabled')
        value=a*b
        choice=buttons.filter(has_text=re.compile('^'+str(value)+'$')) if not lose else modal.locator(f'[data-east-value]:not([data-east-value="{value}"]):enabled').first
        choice.tap()
        shield=modal.locator('.legacy-shield-frame p')
        if not lose and not modal.get_by_role('button',name='Continue').is_visible():
            expect(shield).to_be_visible()
            a,b=map(int,re.findall(r'\d+',shield.inner_text()))
            modal.locator(f'[data-shield-value="{a-b}"]').tap()
        p.wait_for_timeout(220)
    modal.get_by_role('button',name='Continue').tap()
def protected(t):
    s=t.state()
    return dict(silver=s.get('silver'),gold=s.get('gold'),inventory=s['inventory'],
        chapter={k:v for k,v in s['story'].items() if k in ['eastSearchFocus','girlTrail','eastNera','eastGuardianDefeated','eastSunriseFreed','eastWaterRestored','eastWellThanksSeen','outdoorLamps']},
        dog=t.houses()['dog'], objective=t.page.locator('#east-objective').inner_text())
def play(b,base,w,mode,out):
    h=852 if w==393 else 680
    with b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,user_agent=basewalk['AGENT'],
        reduced_motion='reduce' if w==320 else 'no-preference') as ct:
        p=ct.new_page();p.set_default_timeout(9500)
        t=GrateWalk(p,w);s=basewalk['old_save']()
        s.update(silver=19,villagePosition=dict(x=1512,y=653,face='up'))
        s['story'].update(eastVisited=True,eastArrivalSeen=True,eastBakeryLit=True,outdoorLamps={'east-bridge-ne':'relit'})
        if mode=='complete':s['story'].update(eastGuardianDefeated=True,eastGrateRaised=True,eastBellHeard=True)
        if mode in ['legacy','investigation']:
            s['story'].update(eastSunriseFreed=True,eastWaterRestored=True,eastWellThanksSeen=True,eastGuardianDefeated=True,eastGrateRaised=True)
            s['inventory']['eastSoundingPlate']=True
        if mode=='investigation':
            s['story'].update(compassMemoryTaken=True,girlTrail={'alchemist':True,'evidence':{'brina':True}},eastSearchFocus='compass')
        if mode in ['legacy','investigation']:
            s['story']['eastHouses']={'dog':'home','bread':'fed'}
            s['eastVillagePosition']=dict(room='street',x=858,y=329,streetVersion='blackwater-row-v1')
        elif mode=='complete':s['eastVillagePosition']=dict(room='depth',x=873,y=256)
        elif mode=='lost':
            s['story']['eastHouses']={'dog':'cast'}
            s['eastVillagePosition']=dict(room='street',x=877,y=333,streetVersion='blackwater-row-v1')
        else:
            s['eastVillagePosition']=dict(room='orenHome')
        basewalk['seed'](p,s)
        p.add_init_script("localStorage.setItem('willowmere-ambient-audio-v1','0');localStorage.setItem('willowmere-overworld-music-enabled-v1','0');")
        p.goto(base+'/village-2d/',wait_until='networkidle')
        p.get_by_role('button',name='Enter East Village',exact=True).tap()
        basewalk['wait_room'](p,s['eastVillagePosition']['room'])
        if mode=='complete':
            p.locator('[data-place="sunrise"]').tap()
            t.say('29 buckets');t.say('Pull the sluice lever')
            assert t.state()['story']['eastWaterRestored'] and t.state()['inventory']['eastSoundingPlate']
            t.close();t.go('sunrise');expect(t.speech).to_contain_text('Third Arch')
            p.screenshot(path=str(out/f'{w}-third-arch.jpg'))
            t.close();p.locator('#east-leave').tap();basewalk['wait_room'](p,'well')
            t.go('villagers');expect(t.speech).to_contain_text('fill our jugs')
            t.outside();t.go('well','orenHome')
            print('PASS',w,'set sluice, restored water, earned and read Third Arch plate; neighbors then Oren',flush=True)
        if mode=='lost':
            shadow(t,True);assert t.houses()['dog']=='lost'
            t.close();t.reload('street')
            expect(p.get_by_role('button',name='Look through the grate')).to_have_count(0)
            assert 'pipGrateSeen' not in t.houses()
            print('PASS',w,'lost fight, fresh pawprint route and no grate clue after reload',flush=True);return
        if mode in ['pending','complete']:
            t.go('oren');t.say('Find Pip');t.say('What happened?');t.say('I’ll follow the pawprints')
            assert t.houses()['dog']=='trail';t.outside()
            t.go('pipTracks');t.say('56 feet');t.go('pipWheel');t.say('25 more')
            shadow(t);t.say('Throw Pip’s lead');t.say('Stone 8');t.go('pipPlank');t.say('8 feet')
            t.go('well','orenHome');silver=t.state()['silver'];t.go('dogBed')
            assert t.houses()['dog']=='home' and t.state()['silver']==silver+4 and 'pipGrateSeen' not in t.houses()
            expect(t.speech).to_contain_text('Pip leaps into Oren’s arms')
            p.screenshot(path=str(out/f'{w}-{mode}-reunion.jpg'))
            t.say('How is Pip?');t.close()
            print('PASS',w,mode,'complete real rescue, one reunion reward and uninterrupted blanket beat',flush=True)
            t.from_cottage()
        expect(p.locator('.pip-grate-view')).to_have_count(0)
        assert 'pipGrateSeen' not in t.houses()
        p.screenshot(path=str(out/f'{w}-{mode}-approach.jpg'))
        # Collect pixels inside the page. Touch dispatch and screenshot latency
        # must not accidentally compare the tail of one pulse to the next pass.
        p.evaluate('''()=>{
          window.pipGold=[];
          let start=null;
          function sample(now){
            const c=document.querySelector('.pip-grate-view');
            if(!c){requestAnimationFrame(sample);return;}
            start??=now;
            if(now-start>1640)return;
            const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let sum=0,count=0;
            for(let i=0;i<data.length;i+=4){
              if(data[i]>176&&data[i+1]>117&&data[i]-data[i+2]>72){
                sum+=Math.floor(i/4/c.width);count++;
              }
            }
            if(count)pipGold.push([now-start,sum/count]);
            requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        }''')
        before=protected(t);line=t.inspect()
        assert ('Well workroom' in line)==(mode=='pending'),(mode,line,before)
        assert t.houses()['pipGrateSeen'] and protected(t)==before
        p.wait_for_function("pipGold.some(x=>x[0]>1450)")
        trace=p.evaluate('pipGold')
        y=[min(trace,key=lambda pair:abs(pair[0]-ms))[1] for ms in (90,795,1510)]
        assert y[1]>y[0]+12 and y[2]>y[1]+12,(w,mode,y,trace)
        p.screenshot(path=str(out/f'{w}-{mode}-root.jpg'))
        print('PASS',w,mode,'gold light travels downward in three rendered samples',[round(v,1) for v in y],flush=True)
        # Dismiss by an actual ground tap where the canvas is exposed.
        pos=p.locator('#east-scene').evaluate("""c=>{const r=c.getBoundingClientRect();for(let y=r.top+30;y<r.bottom-15;y+=12)for(let x=r.left+10;x<r.right-10;x+=12)if(document.elementFromPoint(x,y)===c)return [x,y]}""")
        p.touchscreen.tap(*pos)
        expect(t.speech).to_be_hidden()
        t.reload('street');expect(t.speech).to_be_hidden()
        assert protected(t)==before
        t.inspect();p.reload();basewalk['wait_room'](p,'street');expect(t.speech).to_be_hidden()
        assert t.houses()['pipGrateSeen'] and protected(t)==before and not t.errors,(before,t.errors)
        print('PASS',w,mode,'inspection / repeat / reload, coordinates, quest, rewards; line:',line,flush=True)
        if mode=='pending':
            t.travel([(844,321),(827,320),(804,328),(778,337),(750,340),(720,336),
                      (688,337),(659,339),(632,329),(605,319),(581,327),(552,338),(526,336)])
            well=p.locator('[data-place="publicWell"]')
            expect(well).to_be_visible()
            well.tap();basewalk['wait_room'](p,'well');t.go('bucket')
            assert t.state()['story']['eastBellHeard']
            print('PASS',w,'existing public well entrance and bucket follow-up',flush=True)
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('width',type=int);a.add_argument('modes',nargs='+');args=a.parse_args()
    out=Path(os.environ['WM_PIP_SHOTS']);out.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(basewalk['Quiet'],directory=str(ROOT))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for mode in args.modes:play(browser,f'http://127.0.0.1:{server.server_port}',args.width,mode,out)
        browser.close()
