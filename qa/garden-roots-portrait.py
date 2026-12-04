"""Play the Workshop-to-mill handoff with touch, using disposable local heroes."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
CHAPTERS = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
            'outfitterQuestComplete', 'cottageComplete', 'tavernDoorOpen', 'shopDoorOpen')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, label):
    return page.get_by_role('button', name=label, exact=True)


def seed(page, xy, story=None, inventory=None, contract=False, quiet=True):
    state = {'started': True, 'hp': 7, 'gold': 17, 'xp': 14, 'horrorQuiet': quiet,
             'story': {**dict.fromkeys(CHAPTERS, True), **(story or {})},
             'inventory': {'libraryRootMap': True, **(inventory or {})},
             'villagePosition': {'x': xy[0], 'y': xy[1], 'face': 'up'}}
    if contract:
        # A normal beetle contract keeps incidental road battles reproducible.
        state.update(questStage=2, activeJob=2, weapon=2, maxHp=7)
    page.add_init_script(f"""if(!sessionStorage.gardenFixture){{
        sessionStorage.gardenFixture=1;
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
    }}""")


def save(page):
    return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)


def story_items(page):
    state = save(page)
    return {k: state.get(k) for k in ('story', 'inventory', 'gold', 'xp', 'hp', 'badges')}


def assert_story_items_preserved(before, after):
    # The village normalizes absent defaults when it saves the hero's position.
    # Visiting Garrick must preserve every existing flag, item and reward.
    for field in ('story', 'inventory'):
        assert before[field].items() <= after[field].items()
        assert not any(value for k, value in after[field].items() if k not in before[field])
    for field in ('gold', 'xp', 'hp', 'badges'):
        assert after[field] == before[field]


def shot(page, name):
    if folder := os.getenv('WM_GARDEN_SHOTS'):
        page.screenshot(path=Path(folder) / f"{page.viewport_size['width']}-{name}.png")


def map_open(page):
    target = page.get_by_label('Current objective')
    if not target.is_visible():
        page.locator('#village-map').tap(timeout=45000)
    return target


def at_door(page, xy):
    page.wait_for_function("""([x,y])=>{const w=document.querySelector('#world')?.dataset;
        const h=w?.hero?.split(',').map(Number);return h&&w.route==='0'&&Math.hypot(h[0]-x,h[1]-y)<25}""",
                           arg=xy, timeout=55000)


def road_arrival(page, xy):
    return page.wait_for_function("""([x,y])=>{
        if(location.pathname==='/combat/')return 'encounter';
        if(document.body.classList.contains('encountering'))return false;
        const w=document.querySelector('#world')?.dataset,h=w?.hero?.split(',').map(Number);
        return h&&w.route==='0'&&Math.hypot(h[0]-x,h[1]-y)<25?'arrived':false;
    }""", arg=xy, timeout=55000).json_value()


def finish_road_encounter(page):
    # Answer the arithmetic shown in the actual road encounter.
    end = button(page, 'Continue the adventure')
    for _ in range(15):
        if end.is_visible():
            end.tap()
            expect(page).to_have_url(re.compile(r'/village-2d/'))
            return
        question = page.locator('#combat-question .question')
        question.or_(end).first.wait_for()
        if end.is_visible():
            continue
        line = question.inner_text()
        missing = re.fullmatch(r'(\d+)\s*×\s*\?\s*=\s*(\d+)', line)
        if missing:
            factor,total=map(int,missing.groups())
            answer=total//factor
        else:
            match = re.search(r'(\d+)\s*([×x*+−-])\s*(\d+)', line)
            assert match, line
            left, op, right = match.groups()
            a, b = int(left), int(right)
            answer = a+b if op=='+' else a-b if op in ('−','-') else a*b
        old_question = question.element_handle()
        button(page, str(answer)).tap()
        page.wait_for_function("""old=>!old.isConnected||!!document.querySelector('[data-action="end-battle"]')""",
                               arg=old_question)
    raise AssertionError('The optional road encounter did not finish')


def follow(page, chapter, xy, pin=None):
    for _ in range(4):
        target = map_open(page)
        if pin:
            page.locator(f'[data-map-marker="{pin}"]').tap()
            target = page.locator('#sheet-content')
        target.get_by_role('button', name=re.compile('^Follow road to .*' + chapter)).tap()
        if road_arrival(page, xy) == 'arrived':
            page.locator('#interact').tap()
            return
        finish_road_encounter(page)
    raise AssertionError('The garden road did not reach its door')


def room_marks(page):
    ring = button(page, 'Touch the copper ring')
    expect(ring).to_be_visible(timeout=20000)
    ring.tap()
    expect(page.locator('#dialog-shade')).to_be_visible()


def arrive_at_garrick(page):
    for _ in range(6):
        reached = page.wait_for_function('''()=>{
            if(location.pathname==='/combat/')return 'battle';
            if(document.querySelector('#sheet-content .garden-visit'))return 'door';
            return false;
        }''',timeout=55000).json_value()
        if reached == 'door':
            return
        finish_road_encounter(page)
        button(page,'Resume to Garrick’s Cottage').tap(timeout=25000)
    raise AssertionError('The road did not reach Garrick.')


def chapter(page, base):
    # A sketch earned under the old bench rules still opens Garrick’s garden.
    seed(page, [1215, 354], {'alchemistWorkshopComplete': True}, {'gardenSurveySketch': True},
         quiet=False)
    page.add_init_script("localStorage.setItem('willowmere-ambient-audio-v1','0');localStorage.setItem('willowmere-battle-music-enabled-v2','0');localStorage.setItem('willowmere-overworld-music-enabled-v1','0')")
    page.goto(base + '/alchemist-workshop/', wait_until='domcontentloaded')
    page.locator('#find-garden').tap()
    expect(page.locator('.cr-dead-lamp img')).to_be_visible()
    shot(page, 'survey')
    page.get_by_role('dialog').get_by_role('button',name='Go to Garrick’s Cottage').tap()
    expect(page.locator('#message')).to_have_text('Following the road to Garrick’s Cottage…',timeout=20000)
    if page.viewport_size['width']==393:
        page.wait_for_function('document.querySelector("#world").dataset.route>0')
        page.reload(wait_until='domcontentloaded')
        button(page, 'Resume to Garrick’s Cottage').tap(timeout=25000)
    arrive_at_garrick(page)
    beat = page.locator('.garden-light-eater')
    expect(beat).to_be_visible()
    expect(page.get_by_role('heading', name='The light draws in')).to_be_focused()
    expect(button(page, 'Talk to Garrick')).to_be_in_viewport()
    assert button(page, 'Talk to Garrick').is_enabled() and not save(page)['story'].get('gardenLightEaterSeen')
    expect(page.locator('#ambient-toggle')).to_have_text('Sounds off')
    flower = beat.locator('img')
    flower.evaluate('img => img.decode()')
    still = page.viewport_size['width'] == 320
    assert flower.evaluate('img => img.currentSrc').endswith('moonwhite-still.svg' if still else 'moonwhite-turn.svg')
    before_beat = story_items(page)
    shot(page, 'flower-before')
    if not still:
        page.wait_for_timeout(3850)
    shot(page, 'flower-after')
    button(page, 'Talk to Garrick').tap()
    assert story_items(page) == {**before_beat, 'story': {
        **before_beat['story'], 'gardenLightEaterSeen': True}}
    expect(beat).not_to_be_attached()
    expect(page.locator('.garden-wall.lamp-dark')).to_contain_text('Gate lamp · Dark')
    button(page, 'Turn the window mirror · Optional').tap()
    mirror = page.locator('.light-encounter')
    expect(mirror.get_by_text('8 × 9')).to_be_visible()
    expect(button(page, 'Mirror stop, 54')).to_be_in_viewport()
    button(page, 'Mirror stop, 54').tap()
    expect(mirror).to_contain_text('Try another stop.')
    assert not save(page)['story'].get('gardenMirrorSteps')
    shot(page, 'window-retry')
    button(page, 'Mirror stop, 45').tap()
    expect(mirror).to_contain_text('The lower step catches the light.')
    button(page, 'Back to Garrick').tap()
    page.reload(wait_until='domcontentloaded')
    at_door(page, [926, 721])
    page.locator('#interact').tap()
    button(page, 'Turn the window mirror · Optional').tap()
    expect(mirror.get_by_text('7 × 8')).to_be_visible()
    button(page, 'Mirror stop, 37').tap()
    expect(mirror).to_contain_text('The upper step catches the light.')
    page.wait_for_timeout(900)
    shot(page, 'mirror-lit')
    button(page, 'Back to Garrick').tap()
    button(page, 'Visit the flower bed · Optional').tap()
    expect(button(page, 'Hold your lantern near a flower')).to_be_visible()
    button(page, 'Back to the stone wall').tap()
    expect(beat).not_to_be_attached()
    expect(page.get_by_role('img', name='The survey sketch shows stairs under the wall.')).to_be_visible()
    page.locator('.garden-painting img').evaluate('(image)=>image.decode()')
    shot(page, 'garden-wall')
    button(page, 'Enter beneath the garden').tap()
    expect(page.locator('#hint')).to_have_text('Tap the copper ring.', timeout=20000)
    music, hint = page.locator('#battle-music-button'), page.locator('#hint')
    assert hint.bounding_box()['y'] >= music.bounding_box()['y'] + music.bounding_box()['height']
    expect(music).to_have_attribute('title', 'Green Beneath the Stone')
    # The saved off setting also mutes the chamber's water effects.
    expect(music).to_have_text('♫ Off')
    original = story_items(page)
    room_marks(page)
    expect(page.get_by_text('Tap each mossy knot.')).to_be_visible()
    expect(page.locator('#root-equation')).not_to_be_visible()
    expect(page.locator('#root-buttons button')).to_have_count(4)
    shot(page, 'knots')
    for name in ('upper right', 'lower left'):
        knot = button(page, 'Brush the ' + name + ' knot')
        assert min(knot.bounding_box()['height'], knot.bounding_box()['width']) >= 44
        knot.tap()
    halfway = story_items(page)
    assert halfway == {**original, 'story': {**original['story'], 'gardenRootsBrushed': 6}}
    button(page, 'Step back').tap()
    page.reload()
    expect(music).to_have_text('♫ Off')
    room_marks(page)
    expect(page.locator('#root-buttons button')).to_have_count(2)
    for name in ('upper left', 'lower right'):
        button(page, 'Brush the ' + name + ' knot').tap()
    expect(page.locator('#root-equation')).to_have_text('4 × 5 − 3 = ?')
    expect(page.get_by_role('img', name='4 roots with 5 marks each. 3 marks are wet.')).to_be_visible()
    expect(page.locator('#mill-rubbing')).not_to_be_visible()
    expect(page.get_by_text('How many dry marks need a drop?')).to_be_visible()
    for n in (14, 17, 20):
        b = button(page, f'{n} drops').bounding_box()
        assert b['width'] >= 44 and b['height'] >= 44
    shot(page, 'choice')
    before = story_items(page)
    button(page, '20 drops').tap()
    expect(page.get_by_text('Leave out the three wet marks. Try again.')).to_be_visible()
    assert story_items(page) == before
    button(page, 'Step back').tap()
    expect(hint).to_have_text('Tap the ring to add water.')
    page.reload()
    room_marks(page)
    expect(page.locator('#root-equation')).to_be_visible()
    button(page, '14 drops').tap()
    button(page, '17 drops').tap()
    expect(page.get_by_role('heading', name='The stone lifts')).to_be_visible()
    expect(page.get_by_text('Gold light slips down a root toward the wheel', exact=False)).to_be_visible()
    expect(page.locator('#wall-view')).to_have_attribute('aria-label', re.compile('pulse runs down'))
    expect(page.get_by_role('img', name=re.compile('raised stone reveals'))).to_be_visible()
    page.wait_for_timeout(2300)  # Allow the stone and its camera to settle.
    shot(page, 'stone-lifted')
    solved = story_items(page)
    assert solved == {**original, 'story': {**original['story'], 'gardenRootsComplete': True},
                      'inventory': {**original['inventory'], 'millRootToken': True}}
    button(page, 'Free your lantern').tap()
    snare = page.locator('.light-encounter')
    expect(snare.get_by_text('83', exact=True)).to_be_visible()
    button(page, 'Left root, 46').tap()
    expect(snare).to_contain_text('Try another cut.')
    assert not save(page)['story'].get('gardenSnareReleased')
    shot(page, 'snare-retry')
    button(page, 'Middle root, 36').tap()
    expect(snare).to_contain_text('The cut ends fall apart.')
    page.wait_for_timeout(900)
    shot(page, 'snare-freed')
    button(page, 'Back to the wall').tap()
    solved = {**solved,'story':{**solved['story'],'gardenSnareReleased':True}}
    assert story_items(page) == solved
    button(page, 'See the rubbing').tap()
    expect(page.locator('#mill-rubbing')).to_be_visible()
    expect(page.get_by_text('The root runs under the river to the Old Mill. Cross the stone bridge. Take the stairs under the waterwheel.')).to_be_visible()
    shot(page, 'rubbing')
    button(page, 'Keep exploring').tap()
    expect(hint).to_have_text('Follow the light to the Old Mill.')
    expect(page.locator('#find-mill')).to_be_visible()
    page.reload()
    expect(page.locator('#find-mill')).to_be_visible()
    button(page, 'Read the Old Mill mark').or_(button(page, 'Inspect the Old Mill mark')).first.tap()
    expect(page.locator('#mill-rubbing')).to_be_visible()
    assert story_items(page) == solved
    if page.viewport_size['width']==393:
        button(page, 'Keep exploring').tap()
        page.locator('#find-mill').tap()
    else:
        page.get_by_role('dialog').get_by_role('button', name='Find the Old Mill', exact=True).tap()
    expect(page).to_have_url(base + '/village-2d/')
    target = page.get_by_label('Current objective')
    expect(target).to_contain_text('Take the stairs under the waterwheel.')
    expect(target.get_by_role('button',name='Follow road to the Old Mill')).to_be_visible()
    follow(page, 'Old Mill', [1472, 646])
    expect(page.get_by_text('The roots on your rubbing twist down the stairs. The Warden guards the watergate below.')).to_be_visible()
    expect(button(page, 'Listen at the shutters · Spot check · Optional')).to_be_visible()
    expect(page.locator('#sheet-content .skill-actions button').first).to_have_text('Take the stairs under the waterwheel')
    shot(page, 'mill-handoff')
    # The road may have paid a real battle reward on the way here. Entering the
    # mill itself must not pay the garden reward again or change that balance.
    arrived=save(page)
    button(page, 'Take the stairs under the waterwheel').tap()
    expect(page).to_have_url(base + '/sluice-warden/')
    assert save(page)['gold'] == arrived['gold'] and save(page)['xp'] == arrived['xp']

    match_warden(page, 'Begin the duel')
    expect(page.locator('#mill-payoff')).to_be_visible()
    expect(page.get_by_role('list', name='New rewards')).to_contain_text('Sluice seal')
    expect(button(page, 'See Garrick’s lamp')).to_be_in_viewport()
    assert save(page)['story']['sluiceWardenDefeated'] and save(page)['inventory']['sluiceSeal']
    if page.viewport_size['width'] == 320:
        assert page.locator('.sluice-current').evaluate("e => getComputedStyle(e).animationName") == 'none'
    else:
        page.locator('#mill-payoff').evaluate('e => Promise.all(e.getAnimations({subtree:true}).map(a => a.finished))')
    shot(page, 'mill-payoff')
    button(page, 'See Garrick’s lamp').tap()
    arrive_at_garrick(page)
    verify_restored_garden(page)


def match_warden(page, start):
    button(page, start).tap()
    for phase in (1, 2):
        for _ in range(4):
            problem = page.locator('#equations button').first
            left, right = map(int, problem.inner_text().split('×'))
            problem.tap()
            button(page, str(left * right)).tap()
        if phase == 1:
            button(page, 'Begin phase two').tap()


def verify_restored_garden(page):
    restored = page.locator('.garden-wall.lamp-restored')
    expect(restored).to_contain_text('Gate lamp · Lit')
    expect(page.locator('.garden-words')).to_contain_text('The light is moving east.')
    restored.locator('img').evaluate('image => image.decode()')
    shot(page, 'garrick-restored')
    before = story_items(page)
    button(page, 'Leave the garden').tap()
    page.reload(wait_until='domcontentloaded')
    at_door(page, [926, 721])
    hud = page.locator('#story-objective')
    expect(hud).to_contain_text('The roots are carrying daylight into East Village.')
    objective = hud.inner_text()
    shot(page, 'completed-hud')
    page.locator('#interact').tap()
    expect(restored).to_contain_text('Gate lamp · Lit')
    expect(button(page, 'Follow road to East Village')).to_be_visible()
    button(page, 'Leave the garden').tap()
    target = map_open(page)
    expect(target.locator('[data-story-objective]')).to_have_text(objective)
    expect(target).to_contain_text('Garrick’s lamp')
    expect(button(page, 'Follow road to East Village')).to_be_in_viewport()
    expect(button(page, 'Find fishing spot')).to_be_visible()
    expect(button(page, 'Follow road to West Stable · Optional')).to_be_visible()
    shot(page, 'completed-map')
    page.locator('#sheet-close').tap()
    page.locator('#character').tap()
    journal = page.locator('.hero-objective')
    expect(journal.locator('[data-story-objective]')).to_have_text(objective)
    expect(journal).to_contain_text('Garrick’s lamp')
    shot(page, 'completed-journal')
    assert_story_items_preserved(before, story_items(page))


def completed_mill(page, base):
    # A returning player with the old win and compass can skip straight to Garrick.
    page.add_init_script("localStorage.setItem('willowmere-ambient-audio-v1','0');localStorage.setItem('willowmere-battle-music-enabled-v2','0');localStorage.setItem('willowmere-overworld-music-enabled-v1','0')")
    seed(page, [926, 721], {'alchemistWorkshopComplete': True, 'gardenRootsComplete': True,
         'sluiceWardenDefeated': True, 'sisterCompass': True},
         {'gardenSurveySketch': True, 'millRootToken': True, 'sluiceSeal': True})
    page.goto(base + '/village-2d/')
    before = story_items(page)
    objective = map_open(page)
    expect(objective).to_contain_text('The roots are carrying daylight into East Village.')
    expect(objective.get_by_role('button', name='Follow road to East Village')).to_be_visible()
    page.locator('#sheet-close').tap()
    at_door(page, [926, 721])
    page.locator('#interact').tap()
    verify_restored_garden(page)
    after = story_items(page)
    assert_story_items_preserved(before, after)
    # Play every pair in a practice run. Replaying must never pay a second time.
    page.goto(base + '/sluice-warden/')
    original = save(page)
    match_warden(page, 'Begin practice duel')
    expect(page.locator('#duel-status')).to_contain_text('No new rewards')
    expect(page.get_by_role('list', name='New rewards')).to_have_count(0)
    assert save(page) == original


def sketch_revisit(page, base):
    # Completed garden, hero already at the target. No extra walk or repeat reward.
    seed(page,[926,721],{'alchemistWorkshopComplete':True,'gardenRootsComplete':True},
         {'gardenSurveySketch':True,'millRootToken':True})
    page.goto(base+'/village-2d/?route=garrick-cottage',wait_until='domcontentloaded')
    expect(button(page,'Enter beneath the garden')).to_be_visible(timeout=25000)
    expect(page.get_by_text('“Cross the stone bridge. You’ll see the Old Mill’s wheel on the far bank.”')).to_be_visible()
    button(page,'Turn the window mirror · Optional').tap()
    expect(button(page,'Mirror stop, 45')).to_be_in_viewport()
    button(page,'Back to Garrick').tap()
    stored=save(page)
    assert stored['gold']==17 and stored['xp']==14 and stored['inventory']['millRootToken']
    button(page,'Leave the garden').tap()
    page.reload()
    expect(button(page,'Enter beneath the garden')).to_have_count(0)


def gate(page, base):
    seed(page, [926, 721], {'alchemistWorkshopComplete': True, 'alchemistErrand': 3})
    page.goto(base + '/garden-roots/')
    expect(page).to_have_url(base + '/village-2d/')
    at_door(page, [926, 721])
    page.locator('#interact').tap()
    expect(button(page, 'Enter beneath the garden')).to_have_count(0)
    expect(page.get_by_text('Survey sketch', exact=True)).to_have_count(0)
    button(page, 'Take the fallen root-thread').tap()
    expect(page.get_by_role('heading', name='A fallen root-thread')).to_be_visible()
    state = save(page)
    assert state['inventory']['gardenRoot'] and not state['inventory'].get('villagerFlower')
    assert not state['inventory'].get('millRootToken') and state['story']['alchemistErrand'] == 3


def older(page, base):
    seed(page, [1472, 646], {'alchemistWorkshopComplete': True, 'gardenRootsComplete': True, 'lastMorningStage': 2},
         {'gardenPetal': True, 'villagerFlower': True})
    page.goto(base + '/village-2d/?route=old-mill')
    expect(page).to_have_url(base + '/village-2d/')
    expect(page.get_by_label('Current objective')).not_to_be_visible()
    at_door(page, [1472, 646])
    button(page, 'Inspect the Old Mill').tap()
    expect(button(page, 'Take the stairs under the waterwheel')).to_have_count(0)
    expect(button(page, 'Listen at the shutters · Spot check')).to_be_visible()
    button(page, 'Leave the mill').tap()
    target = map_open(page)
    expect(target).to_contain_text('take the Old Mill rubbing')
    expect(target.get_by_role('button', name='Follow road to the Old Mill')).to_have_count(0)
    page.locator('#sheet-close').tap()
    follow(page, 'Garrick’s Cottage', [926, 721])
    expect(page.get_by_text('Survey sketch', exact=True)).to_have_count(0)
    button(page, 'Enter beneath the garden').tap()
    button(page, 'Inspect the Old Mill mark').tap()
    expect(button(page, 'Take the rubbing')).to_be_visible()
    before = story_items(page)
    button(page, 'Take the rubbing').tap()
    after = {**before, 'inventory': {**before['inventory'], 'millRootToken': True}}
    assert story_items(page) == after
    button(page, 'Keep exploring').tap()
    page.reload()
    button(page, 'Inspect the Old Mill mark').tap()
    expect(page.locator('#mill-rubbing')).to_be_visible()
    assert story_items(page) == after
    button(page, 'Keep exploring').tap()
    # Drag the real on-screen stick down to the painted exit staircase.
    stick = page.locator('#joystick').bounding_box()
    x, y = stick['x'] + stick['width']/2, stick['y'] + stick['height']/2
    finger = page.context.new_cdp_session(page)
    finger.send('Input.dispatchTouchEvent', {'type':'touchStart', 'touchPoints':[{'x':x,'y':y}]})
    finger.send('Input.dispatchTouchEvent', {'type':'touchMove', 'touchPoints':[{'x':x,'y':y+41}]})
    try:
        expect(button(page, 'Return to Garrick')).to_be_visible(timeout=12000)
    finally:
        finger.send('Input.dispatchTouchEvent', {'type':'touchEnd', 'touchPoints':[]})
        finger.detach()
    button(page, 'Return to Garrick').tap()
    expect(page).to_have_url(base + '/village-2d/')
    at_door(page, [926, 721])
    follow(page, 'Old Mill', [1472, 646])
    button(page, 'Take the stairs under the waterwheel').tap()
    expect(page).to_have_url(base + '/sluice-warden/')


def flowers(page, base):
    seed(page, [201, 429], {'alchemistWorkshopComplete': True, 'alchemistErrand': 1},
         {'gardenSurveySketch': True}, contract=True)
    page.goto(base + '/village-2d/')
    at_door(page, [201, 429])
    page.locator('#interact').tap()
    button(page, 'Ask about Garrick’s flowers').tap()
    button(page, 'I’ll find you a flower').tap()
    button(page, 'I’ll visit Garrick’s garden').tap()
    follow(page, 'Garrick’s Cottage', [926, 721])
    button(page, 'Talk to Garrick').tap()
    button(page, 'Visit the flower bed · Optional').tap()
    button(page, 'Ask Garrick about the stems').tap()
    button(page, 'Back to the flowers').tap()
    button(page, 'Take the loose petal').tap()
    state = story_items(page)
    assert state['inventory']['gardenPetal'] and not state['inventory'].get('villagerFlower')
    assert not state['story'].get('lastMorningStage') and not state['story'].get('villagerMotiveKnown')
    button(page, 'Pick a whole flower for Nell').tap()
    expect(page.get_by_text('Take the whole flower to Nell at West Cottage.')).to_be_visible()
    assert save(page)['inventory']['villagerFlower']
    shot(page, 'flower')
    button(page, 'Leave the garden').tap()
    page.reload()
    at_door(page, [926, 721])
    page.locator('#interact').tap()
    button(page, 'Visit the flower bed · Optional').tap()
    expect(button(page, 'Pick a whole flower for Nell')).to_have_count(0)
    expect(page.locator('.garden-words')).to_have_text('Take Nell’s flower to West Cottage.')
    # Close the garden and check that the map can resume this optional errand.
    button(page, 'Leave the garden').tap()
    objective = map_open(page)
    expect(objective).not_to_contain_text('Nell')
    button(page, 'Take flower to Nell · Optional').tap()
    for _ in range(6):
        if road_arrival(page, [201, 429]) == 'arrived':
            break
        finish_road_encounter(page)
        map_open(page)
        button(page, 'Take flower to Nell · Optional').tap()
    else:
        raise AssertionError('Nell’s road did not reach her cottage')
    before_payment = story_items(page)
    page.locator('#interact').tap()
    button(page, 'Keep the flower').tap()
    assert save(page)['inventory']['villagerFlower']
    page.locator('#interact').tap()
    button(page, 'Give her the flower').tap()
    expect(page.get_by_role('heading', name='Nell · Four gold coins')).to_be_visible()
    earned = story_items(page)
    assert earned['gold'] == before_payment['gold'] + 4 and earned['xp'] == before_payment['xp']
    assert not earned['inventory']['villagerFlower'] and earned['inventory']['gardenPetal']
    assert not earned['story'].get('lastMorningStage') and not earned['inventory'].get('lastMorningLetter')
    button(page, 'Go back into the night').tap()
    map_open(page)
    expect(button(page, 'Take flower to Nell · Optional')).to_have_count(0)
    button(page, 'Back to the village').tap()
    page.locator('#interact').tap()
    expect(button(page, 'Give her the flower')).to_have_count(0)
    button(page, 'Enter West Cottage').tap()
    expect(page).to_have_url(base + '/west-cottage/')
    expect(page.locator('.dawn-story')).to_have_count(0)
    assert story_items(page) == earned


def samples(page, base):
    # Returning heroes can still fulfil both Alchemist errands after the Mill handoff.
    rescued = page.viewport_size['width'] == 393
    seed(page, [926, 721], {'alchemistWorkshopComplete': True, 'gardenRootsComplete': True,
         'alchemistErrand': 1, 'alchemistSearch': {'rescued': rescued}},
         {'gardenSurveySketch': True, 'millRootToken': True}, contract=True)
    page.goto(base+'/village-2d/')
    at_door(page, [926, 721])
    page.locator('#interact').tap()
    requests = 'Ask about samples · Optional' if rescued else 'Read the sample request · Optional'
    for item, take, deliver, stage, xp, gold in (
        ('gardenPetal', 'Take the loose petal', 'petal', 2, 4, 6),
        ('gardenRoot', 'Take the fallen root-thread', 'root', 4, 5, 9)
    ):
        button(page, 'Visit the flower bed · Optional').tap()
        button(page, take).tap()
        assert save(page)['inventory'][item]
        button(page, 'Leave the garden').tap()
        follow(page, 'Alchemist', [1215, 354], 'alchemistWorkshop')
        button(page, requests).tap()
        before = save(page)
        button(page, ('Give him the ' if rescued else 'Leave the ') + deliver).tap()
        expect(page.get_by_role('heading', name='The Alchemist · Reward')).to_be_visible()
        after = save(page)
        assert after['gold'] == before['gold'] + gold and after['xp'] == before['xp'] + xp
        assert after['story']['alchemistErrand'] == stage and not after['inventory'][item]
        assert after['inventory']['millRootToken'] and after['story']['gardenRootsComplete']
        if stage == 2:
            button(page, 'Leave him to his work' if rescued else 'Step away').tap()
            page.locator('#interact').tap()
            button(page, requests).tap()
            button(page, 'I’ll look for the root').tap()
            page.locator('#sheet-close').tap()
            follow(page, 'Garrick’s Cottage', [926, 721], 'gardenRoots')


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        hosted = os.getenv('WM_GARDEN_URL')
        base = hosted or f'http://127.0.0.1:{host.server_port}'
        launch = dict(executable_path=os.getenv('WM_CHROME'))
        if trust := os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
        browser = pw.chromium.launch(**launch)
        for width, height in ((393, 852), (320, 680)):
            for test in ((chapter, sketch_revisit) if hosted else (chapter, completed_mill, sketch_revisit, gate, older, flowers, samples)):
                with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                                         has_touch=True, reduced_motion='reduce' if width == 320 else 'no-preference') as ctx:
                    page = ctx.new_page()
                    errors = []
                    if hosted:
                        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    page.set_default_timeout(18000)
                    try:
                        test(page, base)
                        assert not errors, errors
                    except Exception:
                        print(page.url, page.locator('body').inner_text()[:2500], errors, flush=True)
                        shot(page, f'failure-{test.__name__}')
                        raise
                    print(f'PASS {width}×{height} {test.__name__}', flush=True)
        browser.close()
