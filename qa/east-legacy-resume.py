"""Disposable release fixtures. Copy to qa/ in the working Willowmere repo.
Default: verify live-layout baseline on a local server. WM_BLACKWATER=1:
assert the approved new street has a named safe landing for the legacy hero.
"""
import math,os,re,runpy
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
common=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))
old_save,seed,state,Quiet,enter_district=[common[k] for k in ('old_save','seed','state','Quiet','enter_district')]
live_remap=os.getenv('WM_BLACKWATER')=='1'
fixture_layout=os.getenv('WM_MOCK_LAYOUT')=='1'
native=os.getenv('WM_BLACKWATER_NATIVE')=='1'
survey=native or os.getenv('WM_BLACKWATER_SURVEY')=='1'

def survey_layout(page):
    if not survey or native:return
    candidate=os.getenv('WM_BLACKWATER_UNLIT')
    art=Path(candidate) if candidate else ROOT/'qa/blackwater-row/art/east-bank.svg'
    code=(ROOT/'qa/blackwater-return-path/street-layout.js').read_text()
    def layout(route):
        response=route.fetch()
        route.fulfill(response=response,body=response.text()+('\nwindow.WillowmereBlackwaterUnlit=true;' if candidate else '')+'\n'+code)
    page.route(re.compile(r'/east-village/layout\.js(?:\?.*)?$'),layout)
    page.route(re.compile(r'/east-village/art/district\.svg(?:\?.*)?$'),
               lambda r:r.fulfill(path=art,content_type='image/webp' if candidate else 'image/svg+xml'))


def mock_layout(page):
    # Test the real gameplay/bootstrap with a changed geometry at the saved
    # position. This is not Blackwater art; never enable on the released game.
    if not fixture_layout: return
    def load(route):
        response=route.fetch()
        source=response.text()
        source += """
Object.assign(window.WillowmereEastLayout.rooms.street,{
          checkpointVersion:'fixture-v2',
          obstacles:[[[7,87],[10,87],[10,91],[7,91]]]
        });"""
        route.fulfill(response=response,body=source)
    page.route(re.compile(r'/east-village/layout\.js(?:\?.*)?$'),load)


def show(page,room):
    panel=page.locator('#east-scene')
    expect(panel).to_have_attribute('data-room',room)
    expect(panel).to_have_attribute('data-hero',re.compile(r'\d+\.\d,\d+\.\d'))
    return tuple(map(float,panel.get_attribute('data-hero').split(',')))

def keep_progress(s,b):
    for k in ('xp','gold','hp','level','inventory'):
        assert s[k]==b[k],(k,s[k],b[k])
    assert s['story']==b['story'],(s['story'],b['story'])

def exercise_pip(page, base, records, before):
    # A disposable player accepted the rescue before the map changed.
    # From the normal bridge route, use only touch and current quest markers.
    go=common['go']
    paths=common['APPROACH']
    for place,route in {
        'pipTracks':[(746,338)],
        'pipWheel':[(786,337),(818,325)],
        'drain':[(839,324),(879,338)],
        'pipPlank':[(904,344),(937,363)],
        'well':[(903,343),(863,325),(819,324),(779,338),(713,335)],
    }.items(): paths['street',place]=route

    def button(name):return page.get_by_role('button',name=name,exact=True).tap()
    def dog():return state(page)['story']['eastHouses']['dog']
    def leave():
        page.keyboard.press('Escape')
        expect(page.locator('#east-speech')).not_to_be_visible()
    for target, wrong, correct, after in (
        ('pipTracks','48 feet','56 feet','sluice'),
        ('pipWheel','35 more','25 more','cast'),
        ('drain','Stone 9','Stone 8','crossing'),
        ('pipPlank','11 feet','8 feet','return'),
    ):
        print('Pip route:',target,flush=True)
        go(page,target,records,'speech')
        start=dog()
        if target=='drain':
            modal=page.locator('#east-combat')
            expect(page.locator('#east-evidence-name')).to_have_text('The shadow reaches for Pip')
            expect(page.locator('#east-memory')).to_have_attribute('src',re.compile('pip-shadow.svg'))
            expect(page.locator('#east-speech').get_by_role('button',name='Throw Pip’s lead')).to_have_count(0)
            if folder:=os.getenv('WM_SURVEY_SHOTS'):
                page.screenshot(path=f'{folder}/pip-{page.viewport_size["width"]}-shadow-reveal.png')
            button('Fight the shadow')
            expect(modal).to_have_attribute('data-kind','pip')
            if folder:=os.getenv('WM_SURVEY_SHOTS'):
                page.screenshot(path=f'{folder}/pip-{page.viewport_size["width"]}-shadow-battle.png')
            if page.viewport_size['width']==320:
                for i in range(3):
                    a,b=map(int,re.findall(r'\d+',modal.locator('.east-equation').inner_text()))
                    modal.locator(f'[data-east-value]:not([data-east-value="{a*b}"])').first.tap()
                    if i<2:modal.get_by_role('button',name='Steady yourself').tap()
                expect(modal.get_by_role('heading',name='Pip forgets Oren')).to_be_visible()
                expect(modal.locator('.east-pip-battle-dog')).to_have_class(re.compile('east-pip-flees'))
                assert dog()=='lost'
                modal.get_by_role('button',name='Continue').tap()
                expect(page.locator('#east-line')).to_contain_text('Pip bolts')
                leave()
                page.reload(wait_until='domcontentloaded')
                show(page,'street')
                assert dog()=='lost'
                expect(page.locator('#east-track')).to_contain_text('fresh pawprints')
                # Walk back through the same safe stones to the pawprint marker.
                paths['street','pipTracks']=[(839,324),(786,337),(746,338)]
                go(page,'pipTracks',records,'speech')
                button('18 prints')
                assert dog()=='lost'
                button('24 prints')
                assert dog()=='cast'
                leave()
                go(page,'drain',records,'speech')
                expect(page.locator('#east-evidence-name')).to_have_text('Get Pip’s memory back')
                button('Fight the shadow')
            for i in range(3):
                a,b=map(int,re.findall(r'\d+',modal.locator('.east-equation').inner_text()))
                modal.locator(f'[data-east-value="{a*b}"]').tap()
                if i<2:
                    defense=modal.locator('.legacy-shield')
                    a,b=map(int,re.findall(r'\d+',defense.locator('.legacy-shield-frame p').inner_text()))
                    defense.locator(f'[data-shield-value="{a-b}"]').tap()
            expect(modal.get_by_role('heading',name='Pip’s memory is safe')).to_be_visible()
            assert state(page)['story']['eastHouses']['pipShadow']=='won'
            modal.get_by_role('button',name='Continue').tap()
            expect(page.locator('#east-evidence-name')).to_have_text('You found Pip')
            if folder:=os.getenv('WM_SURVEY_SHOTS'):
                page.screenshot(path=f'{folder}/pip-{page.viewport_size["width"]}-shadow-win.png')
            leave()
            page.reload(wait_until='domcontentloaded')
            show(page,'street')
            go(page,'drain',records,'speech')
            expect(page.locator('#east-speech').get_by_role('button',name='Fight the shadow')).to_have_count(0)
            button('Throw Pip’s lead')
        if target=='pipWheel':
            narrow=page.viewport_size['width']==320
            page.emulate_media(reduced_motion='reduce' if narrow else 'no-preference')
            high=page.get_by_role('img',name='High water covers the stepping stones.')
            expect(high).to_be_in_viewport()
            expect(page.locator('#east-memory')).to_be_hidden()
            if folder:=os.getenv('WM_SURVEY_SHOTS'):
                high.screenshot(path=f'{folder}/pip-{page.viewport_size["width"]}-water-high.png')
        button(wrong)
        assert dog()==start,(target,dog())
        if target=='pipWheel':
            expect(high).to_be_visible()
            expect(page.locator('.pip-drain-view[data-water="falling"]')).to_have_count(0)
        button(correct)
        assert dog()==after,(target,dog())
        if target=='pipWheel':
            cleared=page.get_by_role('img',name='The water recedes and the first stepping stones are exposed.')
            expect(cleared).to_be_in_viewport()
            expect(page.locator('#east-memory')).to_be_hidden()
            expect(page.locator('#east-evidence-name')).to_have_text('The way to Pip is open')
            expect(page.locator('#east-track')).to_contain_text('lane drain')
            end=cleared.evaluate("""async el=>{
              const overlay=el.firstElementChild, motion=overlay.getAnimations();
              const y=()=>overlay.getBoundingClientRect().top-el.getBoundingClientRect().top;
              const start=y(); await Promise.all(motion.map(a=>a.finished));
              return {start,end:y(),height:el.clientHeight,animated:!!motion.length};
            }""")
            assert end['animated']!=narrow and end['end']>end['height']*.73,end
            if not narrow: assert end['end']-end['start']>end['height']*.25,end
            if folder:=os.getenv('WM_SURVEY_SHOTS'):
                cleared.screenshot(path=f'{folder}/pip-{page.viewport_size["width"]}-water-low.png')
        if folder:=os.getenv('WM_SURVEY_SHOTS'):
            page.screenshot(path=f'{folder}/pip-{page.viewport_size["width"]}-{target}.png')
        leave()
        if target=='pipWheel':
            page.reload(wait_until='domcontentloaded')
            show(page,'street')
            assert dog()=='cast'
            expect(page.locator('#east-track')).to_contain_text('lane drain')
            expect(page.locator('.pip-drain-view')).to_have_count(0)
    go(page,'well',records,'orenHome')
    silver=state(page).get('silver',0)
    go(page,'dogBed',records,'speech')
    assert dog()=='home'
    assert state(page)['silver']==silver+4
    page.reload(wait_until='domcontentloaded')
    show(page,'orenHome')
    go(page,'dogBed',records,'speech')
    assert dog()=='home' and state(page)['silver']==silver+4
    leave()
    page.locator('#east-leave').tap()
    show(page,'street')
    print('PASS Pip comes home once; +4 silver survives reload',flush=True)

def exercise_water(page, records, width):
    """Complete the normal bakery-to-well chapter on the alternate street."""
    go=common['go']
    story=lambda:state(page)['story']
    log=lambda name:print(f'Water route {width}: {name}',flush=True)
    tap=lambda name:page.get_by_role('button',name=name,exact=True).tap()
    out=lambda:page.locator('#east-leave').tap()
    reload=lambda room:(page.reload(wait_until='domcontentloaded'),show(page,room))
    lights=native or bool(os.getenv('WM_BLACKWATER_UNLIT'))
    scene=page.locator('#east-scene')
    if lights: expect(scene).to_have_attribute('data-bakery-lights','0')
    go(page,'bakery',records,'bakery')
    go(page,'brina',records,'speech')
    expect(page.locator('#east-line')).to_contain_text('oven')
    page.keyboard.press('Escape')
    go(page,'oven',records,'fight')
    common['battle'](page,'oven',records)
    assert story()['eastBakeryLit']
    out()
    show(page,'street')
    if lights:
        expect(scene).to_have_attribute('data-bakery-lights','1')
        expect(scene).to_have_attribute('data-bakery-lights','2')
        if folder:=os.getenv('WM_SURVEY_SHOTS'):
            page.screenshot(path=f'{folder}/bakery-{width}-lit.png')
        reload('street')
        expect(scene).to_have_attribute('data-bakery-lights','2')
    log('bakery rescue, followed next objective to the workroom')
    expect(page.locator('#east-objective')).to_contain_text('Well workroom')
    go(page,'publicWell',records,'well')
    go(page,'villagers',records,'speech')
    expect(page.locator('#east-line')).to_contain_text('Not a drop')
    page.keyboard.press('Escape')
    go(page,'bucket',records,'speech')
    expect(page.locator('#east-line')).to_contain_text('bell')
    reload('well')
    go(page,'weights',records,'weights')
    common['lift_first'](page)
    go(page,'weights',records,'weights')
    common['lift_second'](page,keyboard=width==320)
    reload('well')
    assert story()['eastGrateRaised']
    log('counterweights opened the grate, including reload')
    go(page,'down',records,'depth')
    go(page,'guardian',records,'fight')
    common['battle'](page,'guardian',records)
    reload('depth')
    go(page,'sunrise',records,'speech')
    tap('24 buckets')
    assert not story().get('eastSluiceBalanced')
    tap('29 buckets')
    assert story()['eastSluiceBalanced'] and not story().get('eastWaterRestored')
    reload('depth')
    go(page,'sunrise',records,'speech')
    saved=state(page)
    assert saved['story']['eastWaterRestored'] and saved['inventory']['eastSoundingPlate']
    reload('depth')
    go(page,'sunrise',records,'speech')
    for key in ('inventory','silver','xp','gold'):
        assert state(page).get(key)==saved.get(key),key
    out()
    show(page,'well')
    go(page,'villagers',records,'speech')
    expect(page.locator('#east-memory')).to_have_attribute('src',re.compile('well-jugs-full'))
    expect(page.locator('#east-line')).to_contain_text('fill our jugs again')
    if folder:=os.getenv('WM_SURVEY_SHOTS'):
        page.screenshot(path=f'{folder}/water-{width}-neighbors.png')
    out()
    show(page,'street')
    expect(page.locator('#east-scene')).to_have_attribute('data-arrival-anchor','publicWell')
    log('water returned to neighbors; restored position; no second reward')

def exercise_supper(page, records, width):
    """Bake, deliver and visit Sella using the west fork from the normal bridge."""
    go=common['go']
    paths=common['APPROACH']
    western=[(277,416),(247,418),(216,374),(214,356),(229,339),
             (244,321),(250,283),(247,263),(232,238),(251,208),(272,182)]
    paths['street','shutters']=western[:5]
    paths['street','sella']=western[5:]
    tap=lambda name:page.get_by_role('button',name=name,exact=True).tap()
    h=lambda:state(page)['story']['eastHouses']
    say=page.locator('#east-speech')
    page.locator('#east-hush').click() if say.is_visible() else None
    go(page,'bakery',records,'bakery')
    go(page,'brina',records,'speech')
    tap('Who needs bread?')
    tap('Who needs supper?')
    tap('I’ll take it')
    assert h()['bread']=='pack'
    tap('Close speech')
    go(page,'breadOrder',records,'speech')
    tap('Tie basket · 8')
    expect(say).to_contain_text('go hungry')
    for _ in range(3):tap('Add 4 rolls')
    page.reload(wait_until='domcontentloaded')
    show(page,'bakery')
    assert h()['rolls']==20
    go(page,'breadOrder',records,'speech')
    tap('Add 4 rolls')
    tap('Tie basket · 24')
    assert h()['bread']=='deliver'
    page.locator('#east-leave').tap()
    show(page,'street')
    expect(page.locator('#east-track')).to_contain_text('west shutters')
    go(page,'shutters',records,'speech')
    silver=state(page).get('silver',0)
    tap('Pass the basket')
    assert h()['bread']=='fed' and state(page)['silver']==silver+4
    expect(say).to_contain_text('Six families share the rolls')
    page.reload(wait_until='domcontentloaded')
    show(page,'street')
    assert state(page)['silver']==silver+4
    go(page,'sella',records,'speech')
    expect(say).to_contain_text('That sound comes from under the well')
    tap('Ask about the black-haired woman')
    expect(say).to_contain_text('She tried to break into my workshop')
    assert state(page)['story']['eastNera']['heard']&4==4
    if folder:=os.getenv('WM_SURVEY_SHOTS'):
        page.screenshot(path=f'{folder}/sella-{width}.png')
    page.keyboard.press('Escape')
    print(f'PASS {width}: bread arithmetic persists, paid once, Sella’s old lead works on the new west path.',flush=True)

def exercise_watch(page, records, width):
    """Existing rumor quest, resumed at its three-witness checkpoint."""
    go=common['go']; paths=common['APPROACH']
    touch=page.context.new_cdp_session(page)
    def walk_stick(page, points, index):
        hx,hy=show(page,'street')
        while index<len(points) and math.dist((hx,hy),points[index])<22:index+=1
        if index==len(points):return index
        tx,ty=points[index]; span=math.hypot(tx-hx,ty-hy)
        box=page.locator('#east-stick').bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        reach=box['width']*.37
        touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(tx-hx)*reach/span,'y':y+(ty-hy)*reach/span}]})
        page.wait_for_timeout(min(230,max(110,span*4)))
        touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        return index
    # The stick keeps these guided walks from tapping another visible door
    # where phone-size labels happen to cover the same paving.
    normal=go.__globals__['advance']
    go.__globals__['advance']=walk_stick
    track=page.locator('#east-side')
    expect(track).to_contain_text('watch shelter')
    paths['street','gate']=[(226,425),(295,419),(368,391),(425,373),(461,343),
                            (555,327),(582,278),(568,245),(549,218),(584,188),
                            (617,149),(646,173),(700,166)]
    paths['street','nera']=[(673,168),(637,174),(618,159),(594,188),(557,219),
                            (570,247),(585,282),(584,317),(607,316),(684,348),
                            (744,338),(818,325),(890,345)]
    tap=lambda name:page.get_by_role('button',name=name,exact=True).tap()
    say=page.locator('#east-speech')
    go(page,'gate',records,'speech')
    expect(say).to_contain_text('Edra at the watch shelter')
    tap('Ask about the black-haired woman')
    tap('I’ll confront her')
    expect(say).to_contain_text('culvert rail')
    page.keyboard.press('Escape')
    page.reload(wait_until='domcontentloaded')
    show(page,'street')
    expect(track).to_contain_text('culvert rail')
    go(page,'nera',records,'speech')
    tap('Lift your torch')
    expect(say).to_contain_text('I’m Nera.')
    story=state(page)['story']
    assert story['eastNera']['met'] and story['eastNera']['heard']==7
    if folder:=os.getenv('WM_SURVEY_SHOTS'):
        page.screenshot(path=f'{folder}/watch-nera-{width}.png')
    page.keyboard.press('Escape')
    go.__globals__['advance']=normal
    touch.detach()
    print(f'PASS {width}: Edra’s watch directs player to Nera at the culvert, including reload.',flush=True)

def exercise_towpath(page, records, width):
    """Test the workroom and actual linked Millstream country gate in both directions."""
    view=page.locator('#east-scene')
    controls={n:page.locator(f'[data-place="{n}"]') for n in ('publicWell','towpath')}
    visible_hit=lambda k:controls[k].evaluate("""b=>{
      const r=b.getBoundingClientRect();
      return !b.hidden && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }""")
    common['go'](page,'publicWell',records,'well')
    show(page,'well')
    page.locator('#east-leave').tap()
    show(page,'street')
    expect(view).to_have_attribute('data-arrival-anchor','publicWell')
    assert visible_hit('publicWell')
    wallet=lambda:state(page)
    before=wallet()
    tap=page.context.new_cdp_session(page)
    def stick(selector,dx,dy,ms):
        rect=page.locator(selector).bounding_box()
        x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
        reach=rect['width']*.38
        tap.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        tap.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+reach*dx,'y':y+reach*dy}]})
        page.wait_for_timeout(ms)
        tap.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    def arrive_up_to(k,route):
        for wx,wy in route:
            for _ in range(10):
                if visible_hit(k):return
                if page.locator('#east-combat:visible').is_visible():common['battle'](page,'street',records)
                x,y=show(page,'street');d=math.hypot(wx-x,wy-y)
                if d<19:break
                stick('#east-stick',(wx-x)/d,(wy-y)/d,min(240,max(110,d*4)))
        assert visible_hit(k),(k,show(page,'street'))
    arrive_up_to('towpath',[(584,317),(625,334),(690,348),(745,340),(818,325),(865,326),(917,349)])
    controls['towpath'].tap()
    expect(page).to_have_url(re.compile('/country/'))
    expect(page.locator('#area')).to_have_text('Millstream Towpath')
    departing=wallet()
    arrived=departing['eastVillagePosition']
    assert arrived.get('streetVersion') and abs(arrived['x']-947.5)<2 and abs(arrived['y']-367.5)<2,arrived
    gate=page.get_by_role('button',name='Enter East Village',exact=True)
    expect(gate).to_be_visible()
    stick('#stick',1,0,550)
    expect(gate).to_be_hidden()
    for _ in range(10):
        if gate.is_visible():break
        stick('#stick',-1,0,130)
    expect(gate).to_be_visible()
    gate.tap()
    expect(page).to_have_url(re.compile('/east-village/'))
    at=show(page,'street')
    expect(view).to_have_attribute('data-bakery-lights',re.compile('[02]'))
    assert abs(at[0]-arrived['x'])<=1 and abs(at[1]-arrived['y'])<=1,(at,arrived)
    page.reload(wait_until='domcontentloaded')
    assert show(page,'street')==at
    keep_progress(wallet(),departing)
    expect(controls['towpath']).to_be_visible()
    assert visible_hit('towpath')
    arrive_up_to('publicWell',[(921,353),(879,336),(838,324),(799,337),(743,337),
                               (685,346),(626,334),(573,330),(513,335)])
    common['go'](page,'publicWell',records,'well')
    show(page,'well')
    # A legitimate lane fight on the approach can grant materials. Check
    # that the old quest items and chapter flags still survive going inside.
    assert all(wallet()['inventory'].get(k)==v for k,v in before['inventory'].items())
    assert all(wallet()['story'].get(k)==v for k,v in before['story'].items()
               if k not in ('memoryRoadPace','eastStreetWins','battleCount','totalBattles'))
    page.locator('#east-leave').tap()
    show(page,'street')
    expect(view).to_have_attribute('data-arrival-anchor','publicWell')
    tap.detach()
    print(f'PASS {width}: well and Towpath taps distinct, real country-gate round trip and reload preserve the correct doorstep.',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    base=os.getenv('WM_EAST_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    for width,height in ((393,852),(320,680)):
      for room,x,y in (('street',85,589),('bakery',470,553)):
        with browser.new_context(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True) as ctx:
            page=ctx.new_page()
            mock_layout(page)
            survey_layout(page)
            page.on("pageerror",lambda e: print("BROWSER ERROR",e,flush=True))
            before=old_save()
            before['story'].update(eastVisited=True,eastBrinaHeard=True,eastBakeryLit=True)
            before['eastVillagePosition']=dict(room=room,x=x,y=y)
            seed(page,before)
            page.goto(base+'/east-village/',wait_until='domcontentloaded')
            point=show(page,room)
            keep_progress(state(page),before)
            if live_remap and room=='street':
                assert point!=(x,y),point
                expect(page.locator('#east-scene')).to_have_attribute('data-arrival-anchor',re.compile(r'\S+'))
                assert state(page)['eastVillagePosition']==before['eastVillagePosition'],'opening alone rewrote old position'
                page.reload(wait_until='domcontentloaded')
                assert show(page,'street')==point
                keep_progress(state(page),before)
                # Real joystick gesture. Commit on the normal blur handler,
                # not by setting storage ourselves.
                print('MAP START',width,point,page.locator('#east-scene').get_attribute('data-arrival-anchor'),flush=True)
                if filename:=os.getenv('WM_SURVEY_SHOTS'):
                    page.screenshot(path=filename+f'/{width}-legacy-landing.png')
                stick=page.locator('#east-stick').bounding_box()
                sx,sy=stick['x']+stick['width']/2,stick['y']+stick['height']/2
                cdp=ctx.new_cdp_session(page)
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':sx,'y':sy}]})
                cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':sx+stick['width']*.38,'y':sy}]})
                try:
                    page.wait_for_function(
                        "([x,y])=>{const [a,b]=document.querySelector('#east-scene').dataset.hero.split(',').map(Number);return Math.hypot(a-x,b-y)>5}",
                        arg=point,timeout=5000)
                finally:
                    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
                    cdp.detach()
                page.evaluate("dispatchEvent(new Event('blur'))")
                walked=state(page)
                after=walked['eastVillagePosition']
                assert after.get('streetVersion'),after
                # Pacing distance may legitimately advance while walking.
                keep_progress({**walked,'story':{k:v for k,v in walked['story'].items() if k!='memoryRoadPace'}},before)
                page.reload(wait_until='domcontentloaded')
                pos=show(page,'street')
                assert abs(pos[0]-after['x'])<=1 and abs(pos[1]-after['y'])<=1,(pos,after)
                saved_after_reload=state(page)
                # Simulate the checkpoint write of a still-open old-build tab.
                page.evaluate("""point=>{
                  const k='math-quest-willowmere-v3',s=JSON.parse(localStorage.getItem(k));
                  s.eastVillagePosition=point;localStorage.setItem(k,JSON.stringify(s));
                }""",before['eastVillagePosition'])
                page.reload(wait_until='domcontentloaded')
                assert show(page,'street')==point
                assert state(page)=={**saved_after_reload,'eastVillagePosition':before['eastVillagePosition']},(state(page),walked)

            else:
                assert abs(point[0]-x)<2 and abs(point[1]-y)<2,point
            if room=='bakery':
                page.get_by_role('button',name='Step outside').tap()
                spot=show(page,'street')
                # The door in screen space can be projected/clamped; the
                # hero still needs to spawn at the bakery approach in world space.
                if not live_remap: assert abs(spot[0]-387)<5,spot
                else: expect(page.locator('#east-scene')).to_have_attribute('data-arrival-anchor','bakery')
                keep_progress(state(page),before)
            print(f'PASS {width} {room}: {point}; reward state and objective flags unchanged',flush=True)
      if os.getenv('WM_BRIDGE')=='1':
        with browser.new_context(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True) as ctx:
            page=ctx.new_page()
            mock_layout(page)
            survey_layout(page)
            page.on("pageerror",lambda e: print("BROWSER ERROR",e,flush=True))
            before=old_save()
            before['villagePosition']=dict(x=926,y=721,face='up')
            before['story']['memoryRoadPace']=dict(walked=24000,after=96000)
            if os.getenv('WM_WATCH')=='1':
                before['story'].update(eastNera={'heard':7})
            if os.getenv('WM_PIP')=='1':
                before['story'].update(eastNera={'met':True},eastHouses={'dog':'trail'})
            seed(page,before)
            enter_district(page,base,False)
            show(page,'street')
            if live_remap: expect(page.locator('#east-scene')).to_have_attribute('data-arrival-anchor','west-bridge')
            if survey:
                # The actual doors use the painted approaches, real walking
                # and the original room loader, not a QA jump to coordinates.
                common['APPROACH'][('street','bakery')]=[(226,425),(295,419),(368,391)]
                common['APPROACH'][('street','publicWell')]=[(425,373),(461,343),(514,335)]
                common['APPROACH'][('street','well')]=[(575,329),(602,317),(622,333),(715,335)]
                battle_records=[]
                if os.getenv('WM_TOWPATH')=='1':
                    exercise_towpath(page,battle_records,width)
                if os.getenv('WM_WATCH')=='1':
                    exercise_watch(page,battle_records,width)
                if os.getenv('WM_SUPPER')=='1':
                    exercise_supper(page,battle_records,width)
                if os.getenv('WM_WATER')=='1':
                    exercise_water(page,battle_records,width)
                for target,room in ([] if os.getenv('WM_WATER')=='1' or os.getenv('WM_SUPPER')=='1' or os.getenv('WM_WATCH')=='1' or os.getenv('WM_TOWPATH')=='1' else [('bakery','bakery'),('publicWell','well'),('well','orenHome')]):
                    print(f'{width}: walking to {target}',flush=True)
                    common['go'](page,target,battle_records,room)
                    show(page,room)
                    page.locator('#east-leave').tap()
                    show(page,'street')
                    expect(page.locator('#east-scene')).to_have_attribute('data-arrival-anchor',target)
                if os.getenv('WM_PIP')=='1':
                    exercise_pip(page,base,battle_records,before)
                print('Route encounters completed:',len(battle_records),flush=True)
                page.locator('#east-leave').tap()
                page.wait_for_url('**/village-2d/**')
                print(f'PASS {width} connected street: quest doors return to the same street',flush=True)

            print(f'PASS {width} fresh bridge arrival',flush=True)
    browser.close()
