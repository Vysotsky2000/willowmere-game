"""Play the story encounter and dated clues in disposable mobile-browser saves."""
import argparse
import math
import os
import time
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
bell=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))
fresh=bell['old_save']
seed,state,button=bell['seed'],bell['state'],bell['button']
shots=Path(os.environ.get('WM_INVESTIGATION_SHOTS',os.environ.get('WM_BELL_SHOTS','/tmp')))
shots.mkdir(parents=True,exist_ok=True)

def walk(page):
    page.wait_for_function("document.querySelector('#world')?.dataset.hero")
    # Use actual movement, outside the healer's safe yard. No quest state or
    # encounter counter is injected. Real road geography can stop a direction.
    for _ in range(4):
        for key in ('ArrowDown','ArrowUp','ArrowLeft','ArrowRight'):
            page.keyboard.down(key)
            page.wait_for_timeout(1700)
            page.keyboard.up(key)
            if 'memoryRoad=' in page.url:
                return
            if '/combat/' in page.url:
                finish_fight(page)
    raise AssertionError(('No road fight',page.url,page.locator('#world').get_attribute('data-hero')))

def math_choice(page, is_block, wrong=False):
    prompt=page.locator('.legacy-shield-frame p:visible' if is_block else '#combat-question .question:visible').inner_text()
    missing=re.search(r'(?:\?\s*×\s*(\d+)|(\d+)\s*×\s*\?)\s*=\s*(\d+)',prompt)
    answer=int(missing[3])//int(missing[1] or missing[2]) if missing else bell['numeric'](prompt)
    extra=re.search(r'×\s*\d+\s*([+−-])\s*(\d+)',prompt)
    if extra: answer+=int(extra[2])*(1 if extra[1]=='+' else -1)
    field='data-shield-value' if is_block else 'data-combat-answer'
    selector=f'[{field}]:not([{field}="{answer}"])' if wrong else f'[{field}="{answer}"]'
    choice=page.locator(selector+':enabled:visible').first
    old=choice.element_handle()
    choice.tap()
    page.wait_for_function("old=>!old.isConnected||old.disabled||!old.offsetWidth||!!document.querySelector('[data-action=end-battle]')",arg=old)
    return prompt


def finish_fight(page):
    end=button(page,'Continue the adventure')
    for _ in range(90):
        ready=page.wait_for_function("""()=>{
          if(document.querySelector('[data-training-choice]:enabled')?.offsetWidth)return 'train';
          if([...document.querySelectorAll('button')].some(b=>b.offsetWidth && b.textContent.trim()==='Continue the adventure'))return 'end';
          if(document.querySelector('[data-shield-value]:enabled')?.offsetWidth)return 'shield';
          if(document.querySelector('[data-combat-answer]:enabled')?.offsetWidth && !window.MQ?.battle?.busy)return 'attack';
        }""").json_value()
        if ready=='end':
            end.tap()
            expect(page).to_have_url(re.compile(r'/village-2d/'))
            return
        if ready=='train':
            page.locator('[data-training-choice]:visible').first.tap()
            continue
        math_choice(page,ready=='shield')
    raise AssertionError('Road fight did not finish')


SCENE_ORDER=['still','reach','strands','sister','dissolve','face','purpose','empowered','compass','reason']
SCENE_TEXT={
    'face':"The Shade has stolen the memory of your sister's face.",
    'purpose':"It has also stolen the memory of why you came to Willowmere.",
    'compass':"My sister gave me this. I remember that much. But her face… Why can't I remember her face?",
    'reason':"I came here for something important. What was it?"
}


def finish_thief(page, *, checkpoint=False, on_beat=None, miss_before_theft=False, replay=False, miss_final_guard=False):
    """Tap visible answers and story controls. Never write combat or story state."""
    scene=page.locator('#memory-thief-scene')
    exit_action='leave-memory-replay' if replay else 'end-battle'
    actual=lambda: page.evaluate('MQ.s') if replay else state(page)
    final_guard=False
    heard=[]
    opening,defenses,after=0,0,0
    missed_attack=False
    missed_defense=False
    def observe(beat):
        if on_beat: on_beat(page,beat)
    for _ in range(110):
        ready=page.wait_for_function("""action=>{
          const s=document.getElementById('memory-thief-scene');
          if(s?.offsetWidth && s.dataset.phase)return s.dataset.phase;
          const el=sel=>document.querySelector(sel)?.offsetWidth;
          if(el('[data-training-choice]:enabled'))return 'train';
          if(el('[data-action='+action+']')&&document.querySelector('#overlay:not(.hidden) [data-action='+action+']'))return 'win';
          if(el('[data-shield-value]:enabled'))return 'guard';
          if(el('[data-combat-answer]:enabled')&&!window.MQ?.battle?.busy)return 'attack';
        }""", arg=exit_action).json_value()
        if ready in SCENE_ORDER:
            assert ready not in heard,(ready,heard)
            heard.append(ready)
            if ready=='still':
                assert opening==4 and defenses>=4 and final_guard,(opening,defenses)
                if miss_before_theft: assert missed_attack and missed_defense
            if ready=='compass': assert after>=1,after
            observe(ready)
            if ready=='dissolve':
                assert actual()['story']['compassMemoryTaken']
                if checkpoint and page.viewport_size['width']==320:
                    # The theft already committed. Closing during absorption
                    # resumes at the first unread message, without a second cast.
                    page.reload(wait_until='domcontentloaded')
                    expect(scene).to_have_attribute('data-phase','face')
            if ready in SCENE_TEXT:
                expect(scene).to_contain_text(SCENE_TEXT[ready])
                for other in (x for x in SCENE_TEXT if x!=ready):
                    assert SCENE_TEXT[other] not in scene.inner_text()
                if checkpoint and ready in ('face','purpose','compass','reason'):
                    prior=actual()
                    page.reload(wait_until='domcontentloaded')
                    expect(scene).to_have_attribute('data-phase',ready)
                    expect(scene).to_contain_text(SCENE_TEXT[ready])
                    assert actual()['story']['memoryThief']['phase']==prior['story']['memoryThief']['phase']
                onward=scene.locator('.memory-scene-next')
                bell['viewport'](page,onward)
                onward.tap()
            page.wait_for_function("""phase=>{
               const s=document.getElementById('memory-thief-scene');
               return !s?.offsetWidth||s.dataset.phase!==phase;
            }""",arg=ready)
        elif ready=='train':
            page.locator('[data-training-choice]:visible').first.tap()
        elif ready=='win':
            assert heard==SCENE_ORDER,heard
            assert actual()['story']['compassMemoryTaken'] and not actual()['story'].get('memoryThief')
            observe('win')
            page.locator('#overlay [data-action='+exit_action+']:visible').first.tap()
            return
        else:
            assert ready in ('guard','attack'),ready
            if 'empowered' not in heard:
                assert not actual()['story'].get('compassMemoryTaken')
            observe(ready)
            # Miss just before the expected fourth strike, including the ensuing
            # defense. The normal question must return before any theft can start.
            is_miss=miss_before_theft and opening==3 and (
                (ready=='attack' and not missed_attack) or
                (ready=='guard' and missed_attack and not missed_defense))
            if ready=='guard' and opening==4 and 'still' not in heard:
                final_guard=True
                expect(page.locator('.legacy-shield-frame strong')).to_contain_text('the long fingers')
                is_miss=miss_final_guard
            prompt=math_choice(page,ready=='guard',is_miss)
            if ready=='guard':
                a, b=map(int,re.search(r'(\d+)\s*[−-]\s*(\d+)',prompt).groups())
                assert 10<=a<=99 and 1<=b<=9 and a%10>=b,prompt
                if 'still' not in heard: defenses+=1
                if is_miss: missed_defense=True
            elif is_miss:
                missed_attack=True
            elif 'empowered' in heard:
                after+=1
            else:
                opening+=1
    raise AssertionError(('Memory Thief encounter did not finish',heard))


def never_exactly_name(page,locator):
    assert not re.search(r'\bsister\b',locator.inner_text(),re.I)

# The physical door is identified by its painted map coordinates. Each trip
# uses the real map and its walking route, including ordinary road encounters.
DOORS = {'shop': (602, 803, '/shop/'), 'alchemistWorkshop': (1215, 354, '/alchemist-workshop/'),
         'eastVillage': (1512, 653, '/east-village/')}


def road(page, place, *, wait_until='load'):
    tx, ty, dest = DOORS[place]
    world = page.locator('#world')
    for _ in range(12):
        page.wait_for_function("document.querySelector('#world')?.dataset.hero")
        door = button(page,'Enter East Village') if place=='eastVillage' else page.locator('#interact')
        at_door = math.dist(tuple(map(float, world.get_attribute('data-hero').split(','))), (tx, ty)) < 20
        if not (at_door and door.is_visible() and not page.get_by_label('Current objective').is_visible()):
            if not page.get_by_label('Current objective').is_visible():
                page.locator('#village-map').tap()
            route = page.locator(f'[data-sheet-action="village-map-follow-{place}"]:visible').first
            if not route.is_visible():
                page.locator(f'[data-map-row="{place}"]').tap()
            route.tap()
            reached = page.wait_for_function("""([x,y,id])=>{
              if(location.pathname==='/combat/')return 'fight';
              const world=document.querySelector('#world')?.dataset, action=document.querySelector('#interact');
              const [hx,hy]=(world?.hero||'').split(',').map(Number);
              return world?.route==='0' && action?.offsetWidth && Math.hypot(x-hx,y-hy)<22 &&
                (id!=='eastVillage'||action.textContent==='Enter East Village') && 'door';
            }""", arg=[tx, ty, place], timeout=110000).json_value()
            if reached == 'fight':
                finish_fight(page)
                continue
        try:
            door.tap(timeout=3000)
        except PlaywrightTimeout:
            # A hostile encounter can begin its transition on the last road
            # step, just as the real doorway first becomes available.
            if '/combat/' not in page.url:
                raise
            finish_fight(page)
            continue
        if place == 'alchemistWorkshop':
            button(page, 'Enter the workshop').tap()
        page.wait_for_url('**'+dest+'**',wait_until=wait_until)
        print(f'{page.viewport_size["width"]}: entered {place} by its door', flush=True)
        return
    raise AssertionError(f'Could not reach {place}')


def check_diplomacy(page, roll):
    q = page.locator('.wm-quick-equation')
    answer = bell['numeric'](q.inner_text())
    tap = page.locator(f'.wm-quick-answers [data-answer="{answer}"]')
    # Fix only the actual die thrown by this tap; keep its arithmetic, UI and
    # onComplete path real, and the rest of the world’s randomness untouched.
    tap.evaluate('''(button,roll)=>button.addEventListener('click',()=>{
      const previous=Math.random;
      Math.random=()=>{Math.random=previous;return (roll-.5)/20};
      setTimeout(()=>{Math.random=previous},0);
    },{once:true,capture:true})''', roll)
    tap.tap()
    expect(page.locator('.wm-check-overlay')).to_have_count(0, timeout=16000)


def sister_charisma(page, roll=20):
    prompt=page.locator('.sister-talk')
    expect(prompt).to_be_visible(timeout=12000)
    prompt.get_by_role('button',name=re.compile(' · Charisma$')).tap()
    expect(page.locator('.wm-quick-equation')).to_be_visible()
    check_diplomacy(page,roll)


def visit_torren(page):
    road(page, 'shop')
    page.locator('#inspect').tap()
    button(page, 'Have you seen my sister?').tap()
    sister_charisma(page,1)
    assert not state(page)['story']['girlTrail'].get('torren')
    button(page,'Try Charisma again').tap()
    check_diplomacy(page,20)
    expect(page.locator('#speech')).to_contain_text(re.compile('alchemist',re.I))
    never_exactly_name(page, page.locator('#speech'))
    assert state(page)['story']['girlTrail']['torren']
    page.locator('#close').tap()
    page.locator('#leave').tap()
    page.wait_for_url('**/village-2d/**')


def picture(page, selector):
    image = page.locator(selector)
    expect(image).to_be_in_viewport()
    image.evaluate('img=>img.decode()')
    assert image.evaluate('img=>img.naturalWidth>0')


def investigate_workshop(page):
    ask = page.locator('#ask-workshop-girl')
    panel = page.locator('#discovery')
    close = panel.get_by_role('button', name='Close')
    ask.tap()
    sister_charisma(page)
    expect(panel).to_contain_text('I’ve never met her')
    expect(button(page,'Ask him to help · Diplomacy')).to_have_count(0)
    assert not state(page)['inventory'].get('girlPrescription')
    assert not state(page)['story']['girlTrail'].get('alchemist')
    close.tap()
    page.reload(wait_until='domcontentloaded')
    expect(ask).to_have_text('Look in the herb book')
    ask.tap()
    expect(panel).to_contain_text('The folded request')
    expect(page.locator('#prescription')).to_be_visible()
    picture(page,'#detail')
    page.screenshot(path=shots/f'folded-request-{page.viewport_size["width"]}.png')
    button(page,'Keep the request').tap()
    assert state(page)['inventory']['girlPrescription']
    ask.tap()
    button(page,'Ask him to help · Diplomacy').tap()
    check_diplomacy(page,1)
    expect(button(page,'Try Diplomacy again')).to_be_visible()
    assert not state(page)['story']['girlTrail'].get('alchemist')
    button(page,'Try Diplomacy again').tap()
    check_diplomacy(page,20)
    button(page,'Go to the measuring bench').tap()
    button(page,'48 mL').tap()
    expect(page.locator('#description')).to_contain_text('eight millilitres')
    button(page,'56 mL').tap()
    expect(page.locator('#oil-order')).to_contain_text('56 mL − 19 mL')
    close.tap()
    page.locator('#leave').tap()
    page.wait_for_url('**/village-2d/**')
    page.reload(wait_until='domcontentloaded')
    road(page,'alchemistWorkshop')
    expect(ask).to_have_text('Finish the lamp oil')
    ask.tap()
    button(page,'37 mL').tap()
    button(page,'Ask what happened').tap()
    button(page,'What for?').tap()
    expect(panel).to_contain_text('turning into a creature')
    button(page,'Did you help?').tap()
    expect(panel).to_contain_text('keep myself safe')
    button(page,'Where did she go?').tap()
    expect(panel).to_contain_text('stone bridge toward Brina’s bakery')
    expect(panel).not_to_contain_text('East Gate')
    expect(panel).to_contain_text('copper fox button')
    never_exactly_name(page, panel)
    s=state(page)
    assert s['story']['girlTrail']['alchemist'] and not s['inventory'].get('girlRemedy')
    button(page,'Follow her trail').tap()
    page.wait_for_url('**/village-2d/**')
    print(f'{page.viewport_size["width"]}: denial, proof, failed and successful rolls, resumed favor and confession',flush=True)


# Walkable stones between the three buildings and the bridge. These extend
# the original Bell playtest paths so witnesses can be visited in either order.
BAKERY = [(210,505),(275,492),(340,468),(387,435)]
JUNCTION = [(422,465),(464,461),(513,460)]
GATE = [(525,365),(530,260),(531,187)]
WELL = [(520,495),(600,494),(690,465),(764,463)]


def east_clues(page, width):
    road(page,'eastVillage')
    bell['wait_room'](page,'street')
    order = ('brina','oren','edra') if width==393 else ('edra','brina','oren')
    trails = bell['go'].__globals__['APPROACH']
    trails[('street','gate')] = (BAKERY[:3]+JUNCTION if width==320 else list(reversed(WELL))) + GATE
    trails[('street','bakery')] = BAKERY if width==393 else list(reversed(GATE[:-1]))+list(reversed(JUNCTION))+[BAKERY[-1]]
    trails[('street','well')] = JUNCTION+WELL
    battles=[]
    for id in order:
        room={'brina':'bakery','oren':'orenHome','edra':'street'}[id]
        if room!='street':
            door='well' if id=='oren' else room
            bell['go'](page,door,battles,room)
            bell['wait_room'](page,room)
        bell['go'](page,'gate' if id=='edra' else id,battles,'speech')
        button(page,'Have you seen my sister?').tap()
        sister_charisma(page)
        never_exactly_name(page,page.locator('#east-line'))
        picture(page,'#east-memory')
        assert page.locator('#east-memory').get_attribute('src').endswith(f'/{id}.svg')
        assert not state(page)['story']['girlTrail'].get('evidence',{}).get(id)
        bell['viewport'](page,button(page,'Keep the clue'))
        button(page,'Keep the clue').tap()
        assert state(page)['story']['girlTrail']['evidence'][id]
        page.locator('#east-hush').tap()
        expect(page.locator('#east-speech')).to_be_hidden()
        expect(page.locator('#east-track')).to_have_attribute('data-search-icon','compass')
        expect(page.locator('#east-track')).to_contain_text('Girl with the compass:')
        if room!='street':
            page.locator('#east-leave').tap()
            bell['wait_room'](page,'street')
    s=state(page)
    assert all(s['story']['girlTrail']['evidence'][id] for id in order)
    assert s['story']['eastSunriseFreed'] and s['inventory']['eastSoundingPlate']
    assert not s['inventory'].get('girlRemedy') and not s['story'].get('eastNera')
    expect(page.locator('#east-objective')).to_contain_text('Alchemist')
    page.reload(wait_until='domcontentloaded')
    bell['wait_room'](page,'street')
    expect(page.locator('#east-objective')).to_contain_text('Alchemist')
    page.locator('#east-leave').tap()
    page.wait_for_url('**/village-2d/**')
    print(f'{width}: all evidence by touch, in order {order}',flush=True)


def cure_and_descend(page, public_well_route=None):
    road(page,'alchemistWorkshop')
    ask=page.locator('#ask-workshop-girl')
    expect(ask).to_have_text('Show the east clues')
    ask.tap()
    before=state(page)
    button(page,'Take the cure').tap()
    expect(page.locator('#description')).to_have_text('Take the cure below and find her before she loses herself.')
    picture(page,'#detail')
    expect(page.locator('#cure-mark')).to_be_visible()
    page.screenshot(path=shots/f'cure-handoff-{page.viewport_size["width"]}.png')
    assert state(page)['inventory']=={**before['inventory'],'girlRemedy':True}
    page.reload(wait_until='domcontentloaded')
    expect(ask).to_have_text('Check the marked steps')
    ask.tap()
    expect(button(page,'Take the cure')).to_have_count(0)
    assert all(state(page)[k]==before[k] for k in ('gold','xp'))
    button(page,'Find the marked steps').tap()
    page.wait_for_url('**/village-2d/**')
    road(page,'eastVillage')
    bell['wait_room'](page,'street')
    trails=bell['go'].__globals__['APPROACH']
    trails[('street','publicWell')]=public_well_route or list(reversed(GATE))+WELL
    trails[('well','down')]=[(465,511),(515,493),(574,454),(635,429)]
    battles=[]
    bell['go'](page,'publicWell',battles,'well')
    bell['wait_room'](page,'well')
    expect(page.locator('#east-objective')).to_contain_text('marked well steps')
    bell['go'](page,'down',battles,'depth')
    bell['wait_room'](page,'depth')
    page.reload(wait_until='domcontentloaded')
    bell['wait_room'](page,'depth')
    s=state(page)
    assert s['inventory']['girlRemedy'] and s['story']['girlTrail']['descended']
    expect(page.locator('#east-objective')).to_contain_text('leads deeper')


def old_confession(browser, base, w, h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
                             reduced_motion='reduce') as context:
        page=context.new_page()
        hero=fresh()
        # #464 wrote these flags when each character spoke. No physical clues
        # existed then, including in saves with every old conversation heard.
        hero['story'].update(compassMemoryTaken=True,eastSunriseFreed=True,
                             girlTrail=dict(alchemist=True,brina=True,oren=True,edra=True))
        hero['villagePosition']={'x':1215,'y':354,'face':'up'}
        hero['inventory']['eastSoundingPlate']=True
        seed(page,hero)
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        road(page,'alchemistWorkshop')
        expect(page.locator('#ask-workshop-girl')).to_have_text('Recall his clue')
        page.locator('#ask-workshop-girl').tap()
        expect(page.locator('#description')).to_contain_text('Brina’s bakery')
        assert state(page)['story']['girlTrail']==hero['story']['girlTrail']
        assert not state(page)['inventory'].get('girlRemedy')
        assert state(page)['story']['eastSunriseFreed']
        print(f'{w}: old confession and completed dawn kept without awarding evidence or cure',flush=True)


def adventure(browser, base, w, h):
    with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True,
                             user_agent=bell['AGENT'], reduced_motion='reduce') as context:
        page = context.new_page()
        page.set_default_timeout(16000)
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        hero=fresh()
        hero['story'].update(memoryRoadPace={'walked':95900,'after':96000},
                             alchemistSearch={'started':True,'clues':1023,'rescued':True},
                             alchemistErrand=2 if w==320 else 0,
                             shopDoorOpen=True, forgeRescue='free', torrenNightSeen=True,
                             eastBakeryLit=True,eastBellHeard=True,eastGrateRaised=True,
                             eastGuardianDefeated=True,eastSunriseFreed=True)
        hero['inventory']['eastSoundingPlate']=True
        hero['weapon']=2
        hero['villagePosition']={'x':303,'y':578,'face':'down'}
        seed(page, hero)
        bell['instrument_battles'](page)
        try:
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
            walk(page)
            expect(page.locator('#battle')).to_have_attribute('data-foe','memory-thief')
            once=page.url.split('memoryRoad=')[1]
            finish_thief(page)
            expect(page).to_have_url(re.compile('/village-2d/'))
            settled=state(page)
            assert settled['story']['compassMemoryTaken'] and 'roadSpell' not in settled['story'].get('girlTrail',{})
            page.goto(base+'/combat/?villageEncounter=moonshade&memoryRoad='+once,wait_until='domcontentloaded')
            expect(page).to_have_url(re.compile(r'/village-2d/'))
            assert all(state(page)[k]==settled[k] for k in ('gold','xp'))
            visit_torren(page)
            road(page, 'alchemistWorkshop')
            investigate_workshop(page)
            east_clues(page, w)
            cure_and_descend(page)
            assert not errors, errors
            print(f'PASS {w}×{h}: road Shade, witness, proof, Diplomacy retry, interrupted favor, confession, all evidence, cure and descent',flush=True)
        except Exception:
            page.screenshot(path=shots/f'investigation-failure-{w}.png')
            print('Failure at',page.url,page.locator('body').inner_text()[:2500],errors,flush=True)
            raise


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--width',type=int,choices=(320,393))
    width=args.parse_args().width
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)):
            if width is None or width==w:
                base=f'http://127.0.0.1:{host.server_port}'
                old_confession(browser,base,w,h)
                adventure(browser,base,w,h)
        browser.close()
