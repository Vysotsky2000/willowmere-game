"""Play the East Village traps via room landmarks and street walking.

Set WM_CHROME to a Chromium executable, WM_WIDTH to 393 or 320 to run one
viewport, and WM_EAST_ART_SHOTS to save real gameplay screenshots.
"""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
import re
import runpy
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
# Use the chapter walker's actual saves, room navigation and viewport checks.
walk = runpy.run_path(str(ROOT / 'qa/bell-beneath-well-portrait.py'))
state, viewport = walk['state'], walk['viewport']
ARENAS = {'oven': 'bakery', 'street': 'lane', 'guardian': 'cistern'}
LANE = dict(room='street',x=281,y=420,streetVersion='blackwater-row-v1')
ART = {'oven': ['oven-briar'], 'street': ['oven-briar', 'wellroot'], 'guardian': ['bellbound']}


def screenshot(page, name):
    if folder := os.getenv('WM_EAST_ART_SHOTS'):
        path = Path(folder)
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / f'{name}-{page.viewport_size["width"]}.png')


def touch_drag(page, source, target):
    """Send a physical touch sequence, including the movement threshold."""
    def center(loc):
        viewport(page, loc)
        box = loc.bounding_box()
        return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    x, y = center(source)
    tx, ty = center(target)
    session = page.context.new_cdp_session(page)
    try:
        for i in range(9):
            point = dict(x=x+(tx-x)*i/8, y=y+(ty-y)*i/8, id=1)
            session.send('Input.dispatchTouchEvent', dict(type='touchMove' if i else 'touchStart', touchPoints=[point]))
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    finally:
        session.detach()


def check_art(page, stage, kind):
    actors = stage.locator('.east-foe-paint img')
    expect(actors).to_have_count(len(ART[kind]))
    loaded = actors.evaluate_all("async imgs=>{await Promise.all(imgs.map(im=>im.decode()));return imgs.map(im=>im.src.split('/').pop()).sort()}")
    assert loaded == sorted(f'fight-{a}.svg' for a in ART[kind]), loaded
    assert 'fight-'+ARENAS[kind]+'.svg' in stage.evaluate('e=>getComputedStyle(e).backgroundImage')
    stage.evaluate(r"""async e=>{const src=getComputedStyle(e).backgroundImage.match(/fight-[^\s"')]+\.svg/)[0];const im=new Image();im.src='/east-village/art/'+src;await im.decode();}""")
    page.wait_for_function("""()=>{const c=document.querySelector('#east-combat .east-fighter canvas');
        return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>128);}""")
    viewport(page, stage.locator('.east-fight-controls'))
    viewport(page, stage.locator('.east-withdraw'))


def battle(page, name, records, *, detailed=False, stop_at_chase=False):
    """Solve only from visible prompts. The chapter route also uses this helper."""
    stage = page.locator('#east-combat')
    expect(stage).to_have_attribute('data-kind', name)
    viewport(page, stage)
    check_art(page, stage, name)
    prompts, wrong, snapshots = [], set(), set()
    tested_pace = False
    width = page.viewport_size['width']

    def capture(beat):
        if detailed and beat not in snapshots:
            if beat == 'dawn' or (beat in ('ring', 'last-ring') and width == 393):
                page.wait_for_timeout(450)  # Photograph the settled rope and guardian poses.
            screenshot(page, f'{ARENAS[name]}-{beat}')
            snapshots.add(beat)

    def wrong_once(beat):
        if detailed and beat not in wrong:
            wrong.add(beat)
            return True
        return False

    def tap(loc):
        viewport(page, loc)
        loc.tap()

    def retry():
        tap(stage.get_by_role('button', name='Steady yourself', exact=True))

    def solve_product(inject_wrong=False):
        eq = stage.locator('.east-equation').inner_text()
        a, b = map(int, re.findall(r'\d+', eq))
        assert min(a,b) >= 3 and a*b >= 12, eq
        prompts.append(eq)
        picks = stage.locator('[data-east-value]')
        assert picks.count() == 3
        nums = list(map(int, picks.all_text_contents()))
        assert len(set(nums)) == 3 and a*b in nums, nums
        value = next(n for n in nums if n != a*b) if inject_wrong else a*b
        return stage.locator(f'[data-east-value="{value}"]')

    def check_defense(beat):
        nonlocal tested_pace
        panel = stage.locator('.regular-shield')
        eq = panel.locator('.legacy-shield-frame p').inner_text()
        parsed = re.fullmatch(r'([1-9]\d) − ([1-9]) = \?', eq)
        assert parsed, eq
        a, b = map(int, parsed.groups())
        assert a % 10 >= b, eq
        prompts.append(eq)
        if detailed:
            expect(panel).to_have_attribute('data-defense', 'block' if width == 393 else 'dodge')
            if not tested_pace:
                pace = panel.locator('[data-shield-untimed]')
                before = pace.get_attribute('aria-pressed')
                assert before == ('true' if width == 320 else 'false'), before
                tap(pace)
                expect(panel.locator('.legacy-shield-frame p')).to_have_text(eq)
                expect(pace).to_have_attribute('aria-pressed', str(before == 'false').lower())
                if width == 320:
                    tap(pace)
                    expect(panel.locator('.legacy-shield-frame p')).to_have_text(eq)
                tested_pace = True
        buttons = panel.locator('[data-shield-value]')
        bad = wrong_once(beat)
        value = next(int(n) for n in buttons.all_text_contents() if int(n) != a-b) if bad else a-b
        tap(panel.locator(f'[data-shield-value="{value}"]'))
        return bad, eq

    for _ in range(54):
        win = stage.locator('[data-east-continue]')
        if win.is_visible():
            if detailed:
                assert wrong and (tested_pace or name == 'oven')
                if name == 'guardian':
                    capture('dawn')
                    assert {'knots','ring','last-ring'} <= snapshots, snapshots
                if name == 'street':
                    assert {'flood','coals','collision'} <= snapshots, snapshots
            record = dict(name=name, questions=prompts, wrong_recovered=sorted(wrong))
            paint = page.evaluate('window.bellPaints?.at(-1)')
            if paint:
                record['paint'] = paint
            records.append(record)
            tap(win)
            expect(stage).to_have_count(0)
            return
        phase = stage.get_attribute('data-trap-beat')
        if phase == 'cloth':
            patch = stage.locator('.oven-ember-patch')
            expect(patch).to_be_enabled()
            floor_box = patch.bounding_box()
            panel_box = stage.locator('.east-fight-controls').bounding_box()
            assert floor_box['y'] + floor_box['height'] <= panel_box['y'] - 3, (floor_box,panel_box)
            eq = stage.locator('.east-equation').inner_text()
            a,b = map(int,re.findall(r'\d+',eq))
            expect(patch.locator('.oven-width')).to_have_text(f'{a} ft')
            expect(patch.locator('.oven-depth')).to_have_text(f'{b} ft')
            capture('cloth')
            bad = wrong_once('cloth')
            choice = solve_product(bad)
            if detailed and width == 393 and not bad and 'drag' not in snapshots:
                touch_drag(page, choice, patch)
                snapshots.add('drag')
            else:
                tap(choice)
                expect(choice).to_have_attribute('aria-pressed','true')
                tap(patch)
            if bad:
                expect(stage).to_have_attribute('data-trap-beat',re.compile('^(short|snagged)-cloth$'))
                expect(stage.locator('.east-fight-tell')).to_contain_text('armor',ignore_case=True)
                retry()
                expect(stage.locator('.east-equation')).to_have_text(eq)
            else:
                expect(stage).to_have_attribute('data-trap-beat','steam')
        elif phase == 'steam':
            expect(stage.locator('[data-foe=briar] small')).to_contain_text('cracked', ignore_case=True)
            capture('steam')
            tap(stage.locator('[data-oven-strike]'))
            expect(stage).not_to_have_attribute('data-trap-beat','steam')
        elif phase == 'flood':
            expect(stage.locator('[data-foe=stalker] small')).to_contain_text('Flood', ignore_case=True)
            capture('flood')
            bad, eq = check_defense(phase)
            if bad:
                expect(stage).to_have_attribute('data-trap-beat','swept')
                retry()
                expect(stage.locator('.legacy-shield-frame p')).to_have_text(eq)
        elif phase == 'coals':
            expect(stage.locator('[data-foe=stalker] small')).to_contain_text('broken', ignore_case=True)
            expect(stage.locator('[data-foe=briar] small')).to_contain_text('coal', ignore_case=True)
            capture('coals')
            bad = wrong_once('coals')
            tap(solve_product(bad))
            if bad:
                expect(stage).to_have_attribute('data-trap-beat','closed')
                retry()
                expect(stage).to_have_attribute('data-trap-beat','flood')
        elif phase == 'collision':
            expect(stage.locator('[data-foe=stalker] small')).to_contain_text(re.compile(r'Knocked back|Fleeing the lane'))
            expect(stage.locator('[data-foe=briar] small')).to_contain_text('soaked', ignore_case=True)
            capture('collision')
            if stage.get_attribute('data-stalker-escapes') == 'true':
                if stop_at_chase:
                    return
                tap(stage.get_by_role('button',name='Let it go',exact=True))
            else:
                tap(stage.get_by_role('button',name=re.compile('Cross')))
        elif phase == 'knots':
            loose = stage.locator('.cistern-binding[data-loose=true]').count()
            capture('knots')
            bad = loose == 1 and wrong_once('knots')
            tap(solve_product(bad))
            if bad:
                retry()
                assert stage.locator('.cistern-binding[data-loose=true]').count() == loose
            else:
                expect(stage.locator('.cistern-binding[data-loose=true]')).to_have_count(loose+1)
        elif phase in ('ring','last-ring'):
            capture(phase)
            action = '.cistern-bell-target' if detailed and width==393 and phase=='ring' else '[data-cistern-ring]'
            tap(stage.locator(action))
        elif phase == 'counter-tell':
            capture('counter-tell')
            tap(stage.locator('[data-cistern-brace]'))
        elif phase == 'counter':
            bad, _ = check_defense(phase)
            if bad:
                retry()
                assert stage.locator('.cistern-binding[data-loose=true]').count() == 3
        elif phase == 'struck':
            expect(stage).not_to_have_attribute('data-trap-beat','struck',timeout=2000)
        else:
            raise AssertionError((name,phase,stage.inner_text()))
    raise AssertionError((name, 'fight did not end', prompts))


def open_encounter(page, kind):
    if kind == 'street':
        # The distance counter accrues only on open pavement away from doors.
        for _ in range(12):
            for key in ('ArrowRight','ArrowLeft'):
                page.keyboard.down(key)
                page.wait_for_timeout(480)
                page.keyboard.up(key)
                if page.locator('#east-combat[open]').is_visible():
                    return
        raise AssertionError('No street encounter after walking across the lane')
    marker = 'oven' if kind == 'oven' else 'guardian'
    walk['go'](page, marker, [], 'fight')


def scenario(browser, base, width, height, kind):
    room = {'oven':'bakery','guardian':'depth','street':'street'}[kind]
    x,y = {'oven':(288,340),'guardian':(848,271),'street':(546,462)}[kind]
    with browser.new_context(viewport=dict(width=width,height=height), is_mobile=True,has_touch=True,
                             user_agent=walk['AGENT'], reduced_motion='reduce' if width==320 else 'no-preference') as ctx:
        page=ctx.new_page()
        crashes=[]
        page.on('pageerror',lambda e:crashes.append(str(e)))
        seed=walk['old_save']()
        serial=int(width == 320)
        seed.update(silver=11, weapon=2, eastVillagePosition=LANE if kind=='street' else dict(room=room,x=x,y=y))
        seed['story'].update(eastVisited=True,eastStreetWins=serial,compassMemoryTaken=True)
        if kind in ('oven','guardian'):
            seed['story']['eastBrinaHeard']=True
        if kind=='guardian':
            seed['story'].update(eastBakeryLit=True,eastBellHeard=True,eastGrateRaised=True)
        if width==393:
            seed.update(shopOwned={'wooden-shield':True},shopEquip={'shield':'wooden-shield'})
        walk['seed'](page,seed)
        page.goto(base+'/east-village/',wait_until='domcontentloaded')
        walk['wait_room'](page,room)
        open_encounter(page,kind)
        stage=page.locator('#east-combat')
        if width == 393 and kind == 'street':
            equation=stage.locator('.legacy-shield-frame p').inner_text()
            expect(stage).to_have_attribute('data-trap-beat','swept',timeout=15000)
            expect(stage.locator('.east-fight-tell')).to_contain_text('wave',ignore_case=True)
            stage.get_by_role('button',name='Steady yourself').tap()
            expect(stage.locator('.legacy-shield-frame p')).to_have_text(equation)
        if width == 320 and kind == 'oven':
            # Run out of footing, then prove a clean fight still opens in the same room.
            for attempt in range(3):
                correct=walk['numeric'](stage.locator('.east-equation').inner_text())
                choice=stage.locator(f'[data-east-value]:not([data-east-value="{correct}"])').first
                choice.tap()
                stage.locator('.oven-ember-patch').tap()
                stage.get_by_role('button',name='Try again' if attempt==2 else 'Steady yourself').tap()
            expect(stage.locator('.east-footing')).to_have_text('Footing 3 / 3')
        tap_back=page.get_by_role('button',name='Step back',exact=True)
        tap_back.tap()
        expect(page.locator('#east-combat')).to_have_count(0)
        page.reload()
        walk['wait_room'](page,room)
        assert state(page)['silver']==11
        open_encounter(page,kind)
        history=[]
        try:
            battle(page,kind,history,detailed=True)
        except Exception:
            screenshot(page,'failure-'+ARENAS[kind])
            print(page.locator('body').inner_text()[-1600:],flush=True)
            raise
        completed=state(page)
        expected={'oven':5,'guardian':9,'street':2*(serial+1)}[kind]
        assert completed['silver']==11+expected,(completed['silver'],expected)
        assert completed['story']['eastStreetWins']==serial+(kind=='street')
        if kind=='oven':
            assert completed['story']['eastBakeryLit']
        if kind=='guardian':
            assert completed['story']['eastGuardianDefeated']
        assert len(completed['sixWinStreak']['recent'])==1
        page.reload()
        walk['wait_room'](page,room)
        if kind=='oven':
            walk['go'](page,'oven',[],'speech')
            expect(page.locator('#east-line')).to_contain_text('root is gone')
        elif kind=='guardian':
            expect(page.locator('[data-place=guardian]')).to_be_hidden()
            expect(page.locator('#east-objective')).to_contain_text('sunrise')
        again=state(page)
        assert all(completed.get(k)==again.get(k) for k in ('silver','sixWinStreak','xp','inventory'))
        assert not crashes,crashes
        print(f'PASS {width}×{height} {kind}, +{expected} silver, {history[0]}',flush=True)


def chase_scenario(browser, base, width, height, decision, motion='reduce'):
    with browser.new_context(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True,
                             user_agent=walk['AGENT'],reduced_motion=motion) as ctx:
        page=ctx.new_page()
        crashes=[]
        page.on('pageerror',lambda e:crashes.append(str(e)))
        seed=walk['old_save']()
        seed.update(silver=11, eastVillagePosition=LANE)
        seed['story'].update(eastVisited=True,eastStreetWins=0,compassMemoryTaken=True)
        walk['seed'](page,seed)
        page.goto(base+'/east-village/',wait_until='domcontentloaded')
        walk['wait_room'](page,'street')
        stage=page.locator('#east-combat')
        def tap(name):
            action=stage.get_by_role('button',name=name,exact=True)
            viewport(page,action)
            action.tap()
        open_encounter(page,'street')
        battle(page,'street',[],stop_at_chase=True)
        screenshot(page,'lane-chase-choice')
        assert state(page)['silver']==11
        def gap():
            return stage.evaluate("""s=>{
              const x=sel=>{const b=s.querySelector(sel).getBoundingClientRect();return b.x+b.width/2;};
              return x('[data-foe=stalker] .east-foe-paint')-x('.east-fighter');
            }""")
        original_gap=gap()
        if decision=='leave':
            # Capture the state at dispatch, before Playwright waits for actionability again.
            stage.evaluate("""stage=>stage.addEventListener('click', e=>{
              if(e.target.textContent!=='Let it go') return;
              const stalker=stage.querySelector('[data-foe=stalker] .east-foe-paint');
              window.fleeProof={
                beat:stage.dataset.trapBeat,
                reward:!!stage.querySelector('.east-payout'),
                name:getComputedStyle(stalker).animationName,
                visibility:getComputedStyle(stalker).visibility
              };
            },{once:true})""")
            tap('Let it go')
            proof=page.evaluate('window.fleeProof')
            assert proof['beat']=='flee' and not proof['reward'],proof
            if motion=='reduce':
                assert proof['name']=='none' and proof['visibility']=='hidden',proof
            else:
                assert proof['name']=='lane-stalker-depart' and proof['visibility']=='visible',proof
                screenshot(page,'lane-stalker-flee')
                # The creature moves away; the hero does not give chase.
                expect(stage).to_have_attribute('data-trap-beat','flee')
                page.wait_for_function("""base=>{
                  const f=document.querySelector('[data-foe=stalker] .east-foe-paint').getBoundingClientRect();
                  const h=document.querySelector('.east-fighter').getBoundingClientRect();
                  return f.x+f.width/2-h.x-h.width/2>base+20;
                }""",arg=original_gap)
            expect(stage).to_have_attribute('data-trap-beat','escaped')
        else:
            tap('Chase the Stalker')
            panel=stage.locator('.regular-shield')
            expect(stage).to_have_attribute('data-trap-beat','intercept')
            viewport(page,stage.locator('.east-fight-controls'))
            viewport(page,stage.get_by_role('button',name='Let it go'))
            screenshot(page,'lane-chase-intercept')
            question=panel.locator('.legacy-shield-frame p').inner_text()
            a,b=map(int,re.findall(r'\d+',question))
            assert 10<=a<=99 and 1<=b<=a%10, question
            correct=a-b
            attempts=3 if decision=='miss' else 1
            for i in range(attempts):
                panel.locator(f'[data-shield-value]:not([data-shield-value="{correct}"])').first.tap()
                if decision=='miss' and i==2:
                    tap('Return to the lane')
                else:
                    tap('Steady yourself')
                    expect(panel.locator('.legacy-shield-frame p')).to_have_text(question)
            if decision=='catch':
                panel.locator(f'[data-shield-value="{correct}"]').tap()
                if motion!='reduce':
                    expect(stage).to_have_attribute('data-trap-beat','closing')
                    expect(stage).to_have_attribute('data-move','chase')
                expect(stage).to_have_attribute('data-trap-beat','caught')
                assert abs(gap())<original_gap*.65,(gap(),original_gap)
                assert state(page)['silver']==11
                screenshot(page,'lane-chase-at-striking-distance')
                tap('Cross the open lane')
        win=2 if decision=='catch' else 1
        expect(stage.locator('.east-payout')).to_have_text(f'+{2*win} silver')
        expect(stage.locator('.east-rootwood-payout')).to_have_text(f'+{win} rootwood')
        completed=state(page)
        assert completed['silver']==11+2*win
        assert completed["inventory"]["eastRootwood"]==win
        assert completed['story']['eastStreetWins']==1
        assert completed['sixWinStreak']['victories']==win, completed['sixWinStreak']
        # Reload before closing the reward screen, the payout must not replay.
        page.reload()
        walk['wait_room'](page,'street')
        assert all(state(page).get(k)==completed.get(k) for k in ('silver','sixWinStreak','xp','inventory'))
        assert not crashes,crashes
        print(f'PASS {width}×{height} Stalker {decision}, +{2*win} silver, {win} streak credit',flush=True)


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        base=os.getenv('WM_EAST_ART_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for width,height in ((393,852),(320,680)):
            if os.getenv('WM_WIDTH') and int(os.environ['WM_WIDTH'])!=width:
                continue
            if not os.getenv('WM_CHASE_ONLY'):
                for kind in ('oven','street','guardian'):
                    scenario(browser,base,width,height,kind)
            for decision in ('leave','catch','miss'):
                chase_scenario(browser,base,width,height,decision)
            for decision in ('leave','catch'):
                chase_scenario(browser,base,width,height,decision,motion='no-preference')
        browser.close()
