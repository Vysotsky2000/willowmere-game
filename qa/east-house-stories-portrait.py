"""Play East Village's optional house stories through touch controls on disposable saves.

WM_CHROME selects Chromium. WM_HOUSE_SHOTS selects the screenshot directory.
Usage: python qa/east-house-stories-portrait.py [--width 320|393] [--route arrival|return]
"""
import argparse
import math
import os
import re
import runpy
import time
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
walk = runpy.run_path(str(ROOT / 'qa/bell-beneath-well-portrait.py'))


class HouseWalk:
    def __init__(self, page, width):
        self.page = page
        self.width = width
        self.battles = []
        self.speech = page.locator('#east-speech')
        self.touch = page.context.new_cdp_session(page)
        self.errors = []
        page.on('pageerror', lambda error: self.errors.append(str(error)))

    def state(self):
        return walk['state'](self.page)

    def houses(self):
        return self.state()['story'].get('eastHouses', {})

    def shot(self, name):
        if folder := os.getenv('WM_HOUSE_SHOTS'):
            Path(folder).mkdir(parents=True, exist_ok=True)
            self.page.screenshot(path=Path(folder) / f'{name}-{self.width}.png')

    def close(self):
        if self.speech.is_visible():
            self.page.locator('#east-hush').tap()
            expect(self.speech).to_be_hidden()

    def say(self, choice):
        self.speech.get_by_role('button', name=choice, exact=True).tap()

    def illustrated(self):
        image = self.page.locator('#east-memory')
        expect(image).to_be_visible()
        self.page.wait_for_function("document.querySelector('#east-memory').naturalWidth > 0")
        walk['viewport'](self.page, self.speech)
        modal = self.page.locator('#east-closeup[open]')
        if modal.count():
            expect(modal).to_have_accessible_name('Speaking with Oren')
            expect(modal.locator('#east-speech')).to_be_visible()
            expect(modal.locator('#east-hush')).to_be_in_viewport()
            self.page.wait_for_function("document.querySelector('#east-closeup-face').naturalWidth > 0")
            return image.get_attribute('src')
        bubble = self.speech.bounding_box()
        heading = self.page.locator('.east-heading').bounding_box()
        footer = self.page.locator('.east-hands').bounding_box()
        assert bubble['y'] >= heading['y'] + heading['height'] - 1
        assert bubble['y'] + bubble['height'] <= footer['y'] + 1
        return image.get_attribute('src')

    def reload(self, room):
        self.page.reload(wait_until='domcontentloaded')
        walk['wait_room'](self.page, room)

    def outside(self):
        self.close()
        self.page.locator('#east-leave').tap()
        walk['wait_room'](self.page, 'street')

    def go(self, place, new_room=None):
        self.close()
        page = self.page
        scene = page.locator('#east-scene')
        room = scene.get_attribute('data-room')
        marker = page.locator(f'[data-place="{place}"]')
        deadline = time.monotonic() + 70
        last_tap = 0
        while time.monotonic() < deadline:
            if page.locator('#east-combat:visible').is_visible():
                walk['battle'](page, 'street', self.battles)
                last_tap = 0
            if new_room and scene.get_attribute('data-room') == new_room:
                walk['wait_room'](page, new_room)
                return
            if not new_room and self.speech.is_visible():
                self.illustrated()
                return
            if last_tap and time.monotonic() - last_tap < 4:
                page.wait_for_timeout(120)
                continue
            # Use a visible, unoccluded part of the actual touch label. Object
            # labels may overlap scenery and the hero's footer action stays live.
            if marker.count() and marker.is_visible():
                hit = marker.evaluate('''b => {
                    const r=b.getBoundingClientRect();
                    for (const fx of [.5,.2,.8]) for (const fy of [.5,.25,.75]) {
                        const x=r.left+r.width*fx,y=r.top+r.height*fy;
                        if (b.contains(document.elementFromPoint(x,y))) return [x,y];
                    }
                }''')
                if hit:
                    page.touchscreen.tap(*hit)
                    last_tap = time.monotonic()
                    continue
            # Pan toward an off-screen object using the touch joystick. Use
            # the room's authored floor and a path of grid nodes to plan taps,
            # leaving collision, walking speed and interaction to the live game.
            target = self.next_point(room, place)
            assert target, (room, place, walk['read_hero'](page))
            self.move_stick(target)
        raise AssertionError((room, place, walk['read_hero'](page), page.locator('body').inner_text()))

    def move_stick(self, target):
        x,y = walk['read_hero'](self.page)
        dx,dy = target[0]-x,target[1]-y
        distance = math.hypot(dx,dy)
        if distance < 1:
            self.page.wait_for_timeout(60)
            return
        stick = self.page.locator('#east-stick').bounding_box()
        cx,cy = stick['x']+stick['width']/2,stick['y']+stick['height']/2
        r = stick['width']*.45
        def send(action, points):
            self.touch.send('Input.dispatchTouchEvent', {'type':action,'touchPoints':points})
        send('touchStart',[{'x':cx,'y':cy}])
        send('touchMove',[{'x':cx+r*dx/distance,'y':cy+r*dy/distance}])
        self.page.wait_for_timeout(round(min(260,distance*6)))
        send('touchEnd',[])

    def drag_parcel(self):
        def center(selector):
            b = self.speech.locator(selector).bounding_box()
            return {'x': b['x'] + b['width']/2, 'y': b['y'] + b['height']/2}
        parcel,basket = center('.house-parcel'),center('.house-basket')
        self.touch.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[parcel]})
        self.touch.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[basket]})
        self.touch.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})

    def next_point(self, room, place):
        return self.page.evaluate('''async ([room,place])=>{
            const map=WillowmereEastLayout.rooms[room],canvas=document.querySelector('#east-scene');
            const [sx,sy]=canvas.dataset.hero.split(',').map(Number);
            const art=new Image();art.src='./art/'+map.art+'.svg';await art.decode();
            const w=map.worldWidth||1000,h=w*art.naturalHeight/art.naturalWidth;
            const [tx,ty]=map.places[place].slice(0,2).map((v,i)=>v*(i?h:w)/100);
            const floor=map.floor.map(([x,y])=>[x*w/100,y*h/100]);
            const open=(x,y)=>WillowmereIndoorGeometry.inside(floor,x,y)&&
                !(map.obstacles||[]).some(poly=>WillowmereIndoorGeometry.inside(poly,x*100/w,y*100/h));
            const clear=([x,y],[a,b])=>{
                const n=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/4));
                for(let i=1;i<=n;i++)if(!open(x+(a-x)*i/n,y+(b-y)*i/n))return false;
                return true;
            };
            const start=[sx,sy],goal=[tx,ty];
            if(clear(start,goal))return goal;
            const queue=[start],parents=[-1],seen=new Set();
            for(let i=0;i<queue.length;i++){
                const next=queue[i];
                if(clear(next,goal)){
                    const route=[goal];for(let j=i;j>0;j=parents[j])route.unshift(queue[j]);
                    return route.reverse().find(p=>clear(start,p));
                }
                const [cx,cy]=next.map(v=>Math.round(v/12));
                for(const [x,y] of [[cx-1,cy],[cx+1,cy],[cx,cy-1],[cx,cy+1]]){
                    const key=x+','+y,point=[x*12,y*12];
                    if(!seen.has(key)&&clear(next,point)){queue.push(point);parents.push(i);seen.add(key);}
                }
            }
        }''', [room, place])


def inspect_both_rooms(t):
    t.go('bakery', 'bakery')
    t.shot('bakery-room')
    for key in ('deliveryCrate', 'ovenMouth', 'breadOrder'):
        t.go(key)
        if key == 'deliveryCrate':
            t.close()
            t.shot('bakery-flour-chest')
    t.go('brina')
    t.say('Who needs bread?')
    t.illustrated()
    t.say('Who needs supper?')
    t.illustrated()
    t.say('Not now')
    assert not t.houses().get('bread')
    t.outside()
    t.go('well', 'orenHome')
    t.shot('oren-cottage')
    for key in ('wetRope', 'scratches', 'dogBed'):
        t.go(key)
        if key in ('dogBed','wetRope'):
            t.close()
            t.shot('well-' + key)
    t.go('oren')
    t.say('Find Pip')
    t.illustrated()
    t.say('What happened?')
    t.illustrated()
    t.shot('oren-remembers-pip')
    t.close()
    t.reload('orenHome')
    assert t.state()['story']['eastNera']['heard'] == 2
    expect(t.page.locator('#east-track')).to_contain_text('pawprints')
    expect(t.page.locator('#east-objective')).to_contain_text('Oven Briar')
    assert t.houses()['dog'] == 'trail'
    t.outside()
    t.go('bakery', 'bakery')
    t.go('brina')
    t.say('Who needs bread?')
    t.say('Who needs supper?')
    t.say('I’ll take it')
    assert t.houses()['bread'] == 'pack'


def ask_sister(t):
    t.say('Have you seen my sister?')
    import runpy
    suite=runpy.run_path(str(Path(__file__).with_name('memory-trail-portrait.py')))
    suite['sister_charisma'](t.page)


def both_favors(t):
    s = t.state()
    t.go('brina')
    ask_sister(t)
    t.illustrated()
    t.say('Keep the clue')
    assert t.state()['story']['girlTrail']['evidence']['brina']
    t.go('brina')
    t.say('Who needs bread?')
    t.say('Who needs supper?')
    t.say('I’ll take it')
    t.illustrated()
    expect(t.page.locator('#east-track')).to_contain_text('bread order')
    t.go('breadOrder')
    t.say('Tie basket · 8')
    expect(t.speech).to_contain_text('go hungry')
    t.drag_parcel()
    assert t.houses()['rolls'] == 12
    t.say('Add 4 rolls')
    assert t.houses()['rolls'] == 16
    t.shot('bread-packing')
    t.outside()
    t.reload('street')
    t.go('bakery', 'bakery')
    t.go('breadOrder')
    t.say('Add 4 rolls')
    t.say('Add 4 rolls')
    t.say('Add 4 rolls')
    t.say('Tie basket · 28')
    expect(t.speech).to_contain_text('Too many')
    t.say('Take 4 out')
    t.say('Tie basket · 24')
    assert t.houses()['bread'] == 'deliver'
    t.outside()
    t.go('well', 'orenHome')
    t.go('oren')
    t.say('Find Pip')
    t.say('What happened?')
    t.say('I’ll follow the pawprints')
    t.illustrated()
    tracker = t.page.locator('#east-track')
    t.close()
    expect(tracker).to_have_attribute('data-search-icon','dog')
    expect(tracker).to_contain_text('pawprints')
    t.reload('orenHome')
    expect(tracker).to_have_attribute('data-search-icon','dog')
    t.go('oren')
    expect(t.page.locator('#east-choices [data-search-icon="dog"]')).to_have_text('Ask about Pip')
    expect(t.page.locator('#east-choices [data-search-icon="compass"]')).to_have_text('Have you seen my sister?')
    ask_sister(t)
    t.say('Keep the clue')
    t.close()
    expect(tracker).to_have_attribute('data-search-icon','compass')
    expect(tracker).to_contain_text('Girl with the compass:')
    t.reload('orenHome')
    expect(tracker).to_have_attribute('data-search-icon','compass')
    t.go('oren')
    t.say('Ask about Pip')
    t.close()
    expect(tracker).to_have_attribute('data-search-icon','dog')
    t.go('oren')
    t.say('Ask about the black-haired woman')
    t.illustrated()
    expect(t.page.locator('#east-side')).to_contain_text('Ask Brina')
    expect(t.page.locator('#east-track')).to_be_visible()
    assert t.state()['story']['eastNera']['heard'] == 2
    t.outside()
    t.reload('street')
    assert t.houses()['dog'] == 'trail' and t.houses()['bread'] == 'deliver'
    # The towpath sign and Oren's door share a narrow stretch of the lane.
    # A tap at either label must go to the corresponding location.
    t.page.wait_for_function("""() => ['well','towpath'].every(id => {
      const button = document.querySelector(`[data-place="${id}"]`);
      if (!button || button.hidden) return false;
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.left+r.width/2, r.top+r.height/2));
    })""")
    tracker = t.page.locator('#east-track')
    before = tracker.inner_text()
    t.page.locator('#east-switch').tap()
    assert tracker.inner_text() != before
    # New rescue tasks help find Pip, drain the flooded stones, then get
    # him over the ditch. Leaving and reloading keeps each solved step.
    t.go('pipTracks')
    t.say('48 feet')
    assert t.houses()['dog'] == 'trail'
    expect(t.speech).to_contain_text('7 gaps')
    t.shot('pip-tracks')
    t.say('56 feet')
    assert t.houses()['dog'] == 'sluice'
    t.reload('street')
    t.go('pipWheel')
    t.say('35 more')
    assert t.houses()['dog'] == 'sluice'
    expect(t.speech).to_contain_text('38 to 63')
    t.shot('pip-wheel')
    t.say('25 more')
    assert t.houses()['dog'] == 'cast'
    t.go('well', 'orenHome')
    t.reload('orenHome')
    assert t.houses()['dog'] == 'cast'
    t.outside()
    t.go('drain')
    expect(t.speech).to_contain_text('A shadow reaches for Pip')
    t.say('Fight the shadow')
    modal=t.page.locator('#east-combat')
    for i in range(3):
        a,b=map(int,re.findall(r'\d+',modal.locator('.east-equation').inner_text()))
        modal.locator(f'[data-east-value="{a*b}"]').tap()
        if i<2:
            defense=modal.locator('.legacy-shield')
            a,b=map(int,re.findall(r'\d+',defense.locator('.legacy-shield-frame p').inner_text()))
            defense.locator(f'[data-shield-value="{a-b}"]').tap()
    modal.get_by_role('button',name='Continue').tap()
    expect(t.speech).to_contain_text('shivering behind the drain stones')
    assert 'pip-found.svg' in t.illustrated()
    t.shot('finding-pip')
    t.say('Throw Pip’s lead')
    t.say('Stone 9')
    expect(t.speech).to_contain_text('under water')
    t.reload('street')
    t.go('drain')
    t.say('Throw Pip’s lead')
    expect(t.speech).to_contain_text('whetstone')
    t.shot('pip-stones')
    t.say('Stone 8')
    t.illustrated()
    assert t.houses()['dog'] == 'crossing'
    t.reload('street')
    t.go('pipPlank')
    t.say('11 feet')
    assert t.houses()['dog'] == 'crossing'
    expect(t.speech).to_contain_text('both planks')
    t.shot('pip-planks')
    t.say('8 feet')
    assert t.houses()['dog'] == 'return'
    t.reload('street')
    t.page.wait_for_function("performance.getEntriesByName(location.origin+'/east-village/art/house-pip.svg').length > 0")
    t.shot('pip-on-lead')
    t.go('well', 'orenHome')
    silver = t.state().get('silver', 0)
    t.go('dogBed')
    assert t.houses()['dog'] == 'home' and t.state()['silver'] == silver + 4
    t.shot('pip-reunion')
    t.say('How is Pip?')
    t.illustrated()
    t.reload('orenHome')
    t.go('dogBed')
    t.close()
    t.shot('pip-at-home')
    t.go('oren')
    t.say('Ask about Pip')
    assert t.state()['silver'] == silver + 4
    t.outside()
    t.go('shutters')
    silver = t.state().get('silver', 0)
    t.say('Pass the basket')
    assert t.houses()['bread'] == 'fed' and t.state()['silver'] == silver + 4
    t.illustrated()
    t.shot('bread-supper')
    t.reload('street')
    t.go('shutters')
    t.close()
    t.shot('shutters-open')
    t.go('shutters')
    t.say('Look inside')
    assert t.state()['silver'] == silver + 4
    after = t.state()
    for key in ('gold','xp'):
        assert after.get(key) == s.get(key), key
    old_gear = {k:v for k,v in s['inventory'].items() if k != 'eastRootwood'}
    new_gear = {k:v for k,v in after['inventory'].items() if k != 'eastRootwood'}
    assert old_gear == new_gear
    # Walking between the favors may trigger legitimate lane victories.
    wins = after['story'].get('eastStreetWins',0) - s['story'].get('eastStreetWins',0)
    logs = after['inventory'].get('eastRootwood',0) - s['inventory'].get('eastRootwood',0)
    assert wins <= logs <= 2*wins, (wins,logs)
    for flag in ('eastBakeryLit','eastGrateRaised','eastSunriseFreed','compassMemoryTaken'):
        assert after['story'][flag] == s['story'][flag], flag
    assert after['story']['girlTrail']['evidence']['brina']
    assert after['story']['eastNera'] == {'heard': 2}


def play(browser, base, size, mode):
    w, h = size
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
                             reduced_motion='reduce' if w == 320 else 'no-preference',
                             user_agent=walk['AGENT']) as context:
        page=context.new_page()
        page.set_default_timeout(10000)
        t=HouseWalk(page,w)
        hero=walk['old_save']()
        hero['story']['compassMemoryTaken']=True
        hero['villagePosition']={'x':926,'y':721,'face':'up'}
        if mode in ('return','legacy-dog'):
            hero['story'].update(eastBakeryLit=True,eastBellHeard=True,eastGrateRaised=True,
                eastGuardianDefeated=True,eastSunriseFreed=True,girlTrail={'alchemist':True})
            hero['eastVillagePosition']={'room':'bakery','x':470,'y':470}
        if mode=='legacy-dog':
            hero['story']['eastHouses']={'dog':'return','bread':'fed'}
            hero['eastVillagePosition']={'room':'well'}
        walk['seed'](page,hero)
        walk['instrument_battles'](page)
        try:
            if mode=='arrival':
                walk['enter_district'](page,base,True)
                walk['wait_room'](page,'street')
                inspect_both_rooms(t)
            else:
                page.goto(base+'/east-village/',wait_until='domcontentloaded',timeout=45000)
                if mode=='legacy-dog':
                    walk['wait_room'](page,'well')
                    t.go('exit', 'orenHome')
                    silver=t.state().get('silver',0)
                    t.go('dogBed')
                    assert t.houses()['dog']=='home' and t.state()['silver']==silver+4
                    t.reload('orenHome')
                    t.go('dogBed')
                    assert t.houses()['dog']=='home' and t.state()['silver']==silver+4
                    assert t.houses()['bread']=='fed'
                else:
                    walk['wait_room'](page,'bakery')
                    both_favors(t)
            assert not t.errors,t.errors
            print(f'PASS {w}×{h} {mode}',flush=True)
        except Exception:
            print(f'FAIL {w} {mode}: {page.url}\n{page.locator("body").inner_text()}\n{t.errors}',flush=True)
            t.shot(f'failure-{mode}')
            raise


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width',type=int,choices=(320,393))
    parser.add_argument('--route',choices=('arrival','return','legacy-dog'))
    args=parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        for size in ((393,852),(320,680)):
            if args.width and size[0]!=args.width:
                continue
            for mode in ([args.route] if args.route else ['arrival','return']):
                play(browser,f'http://127.0.0.1:{host.server_port}',size,mode)
        browser.close()
