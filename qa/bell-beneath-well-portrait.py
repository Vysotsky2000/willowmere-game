"""Walk from an old completed-story save through the East Village chapter on a phone.

Set WM_CHROME to a Chromium executable. WM_COMPLETED_SAVE can point to an exported
disposable save following the original Sluice Warden victory. Set WM_BELL_SHOTS
to save the screenshots and route records outside the working tree.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import itertools
import json
import math
import os
from pathlib import Path
import re
import runpy
from threading import Thread
import time

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
EARLIER = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
           'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete',
           'gardenRootsComplete', 'sluiceWardenDefeated')
AGENT = ('Mozilla/5.0 (Linux; Android 14; Pixel 6) AppleWebKit/537.36 '
         '(KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (BrokenPipeError, ConnectionResetError):
            pass


def old_save():
    if path := os.getenv('WM_COMPLETED_SAVE'):
        return json.loads(Path(path).read_text())
    return dict(started=True, className='Fighter', level=8, hp=20, maxHp=20,
                xp=17, gold=9, horrorQuiet=True, story=dict.fromkeys(EARLIER, True),
                inventory=dict(gardenSurveySketch=True, millRootToken=True, sluiceSeal=True))


def seed(page, state):
    page.add_init_script(f"""if (!localStorage.getItem('{KEY}')) {{
        localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        localStorage.setItem('willowmere-selected-character-v1','1');
    }}""")


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def state(page):
    return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)


def viewport(page, locator):
    expect(locator).to_be_in_viewport()
    box = locator.bounding_box()
    size = page.viewport_size
    assert (box and box['x'] >= -1 and box['y'] >= -1 and
            box['x'] + box['width'] <= size['width'] + 1 and
            box['y'] + box['height'] <= size['height'] + 1), (box, size)


def shot(page, name):
    if path := os.getenv('WM_BELL_SHOTS'):
        folder = Path(path)
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=folder / f'{name}-{page.viewport_size["width"]}.png')


def enter_district(page, base, investigating):
    page.goto(base + '/village-2d/', wait_until='domcontentloaded')
    viewport(page, page.locator('#village-map'))
    page.locator('#village-map').tap()
    objective = page.get_by_label('Current objective')
    if investigating:
        expect(objective).to_contain_text('Ask Alden or Torren')
    else:
        expect(objective).to_contain_text('The roots are carrying daylight into East Village.')
    road = page.locator('[data-sheet-action="village-map-follow-eastVillage"]')
    def select_road():
        if investigating:
            page.locator('[data-map-row="eastVillage"]').tap()
            road.scroll_into_view_if_needed()
        viewport(page, road)
    select_road()
    shot(page, 'map-destination')
    bridge = []
    ordinary_fights = 0
    for _ in range(8):
        road.tap()
        started = time.monotonic()
        while time.monotonic() - started < 65:
            if '/combat/' in page.url:
                ordinary_fights += 1
                runpy.run_path(str(ROOT / 'qa/garden-roots-portrait.py'))['finish_road_encounter'](page)
                page.locator('#village-map').tap()
                select_road()
                break
            world = page.locator('#world')
            hero = world.get_attribute('data-hero')
            if hero:
                x, y = map(float, hero.split(','))
                if 1120 <= x <= 1390:
                    bridge.append((x, y))
                if (world.get_attribute('data-route') == '0' and
                        button(page, 'Enter East Village').is_visible()):
                    assert bridge and min(x for x, _ in bridge) < 1210 and max(x for x, _ in bridge) > 1300, bridge
                    button(page, 'Enter East Village').tap()
                    page.wait_for_url('**/east-village/**')
                    return bridge, ordinary_fights
            page.wait_for_timeout(120)
        else:
            raise AssertionError(('Road stopped before the east lane', page.locator('body').inner_text()[:1000]))
    raise AssertionError('Road encounters prevented arrival')


def hang(page, mass, keyboard=False):
    weight = page.locator(f'.ww-weight[data-weight="{mass}"]')
    pan = page.locator('.ww-pan')
    if keyboard:
        weight.focus()
        page.keyboard.press('Space')
        pan.focus()
        page.keyboard.press('Enter')
    else:
        weight.tap()
        pan.tap()


def lift_first(page):
    grate = page.locator('dialog.well-weights')
    viewport(page, grate)
    assert page.locator('.ww-equation').inner_text() == '7 × 8'
    choices = list(map(int, page.locator('.ww-weight strong').all_text_contents()))
    a, b = map(int, re.findall(r'\d+', page.locator('.ww-equation').inner_text()))
    wrong = next(n for n in choices if n < a * b)
    hang(page, wrong)
    page.locator('.ww-winch').tap()
    expect(page.locator('.ww-status')).to_contain_text('Too light')
    page.locator(f'[data-weight="{wrong}"]').tap()
    hang(page, a * b)
    page.locator('.ww-winch').tap()
    expect(grate).to_have_attribute('data-lifted', '1')
    page.reload()


def lift_second(page, keyboard):
    grate = page.locator('dialog.well-weights')
    expect(grate).to_have_attribute('data-lifted', '1')
    a, b = map(int, re.findall(r'\d+', page.locator('.ww-equation').inner_text()))
    weights = list(map(int, page.locator('.ww-weight strong').all_text_contents()))
    pair = next(pair for pair in itertools.combinations(weights, 2) if sum(pair) == a - b)
    for weight in pair:
        hang(page, weight, keyboard)
    viewport(page, page.locator('.ww-winch'))
    page.locator('.ww-winch').tap()
    expect(grate).to_have_attribute('data-lifted', '2')
    page.locator('.ww-close').tap()


def earlier_save(browser, base):
    with browser.new_context(viewport=dict(width=320, height=680), has_touch=True, is_mobile=True) as ctx:
        page = ctx.new_page()
        before = old_save()
        before['story'].pop('sluiceWardenDefeated')
        before['story']['candlegrinDefeated'] = True
        seed(page, before)
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        page.locator('#village-map').tap()
        objective = page.get_by_label('Current objective')
        expect(objective).to_contain_text('Old Mill')
        expect(objective).not_to_contain_text('East Village')
        page.goto(base + '/east-village/', wait_until='domcontentloaded')
        page.wait_for_url('**/village-2d/**')
        expect(page.locator('[data-place="bakery"]')).to_have_count(0)
        after = state(page)
        assert not after['story'].get('sluiceWardenDefeated') and not after['story'].get('eastSunriseFreed')
        assert after['gold'] == before['gold'] and after['xp'] == before['xp']


def instrument_battles(page):
    # Observe the actual UI. Opening the stats panel or timing the tap-to-walk
    # distance would not measure the time between starting combat and playing it.
    page.add_init_script("""if(location.pathname.startsWith('/east-village')) {
      window.bellPaints=[];
      let active=null;
      new MutationObserver(() => {
        const d=document.getElementById('east-combat');
        if(!d || !d.open) {active=null;return;}
        if(!active) {active={opened:performance.now()};window.bellPaints.push(active);}
      }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
      function frame(t) {
        const d=document.getElementById('east-combat');
        if(!d || !d.open || d.hidden) active=null;
        else {
          if(!active) {requestAnimationFrame(frame);return;}
          const prompt=d.querySelector('.east-equation, .legacy-shield-frame p');
          const choice=d.querySelector('[data-east-value]:enabled, [data-shield-value]:enabled');
          if(active.inputMs==null && prompt?.offsetWidth && choice?.offsetWidth)
            active.inputMs=Math.max(0,Math.round(performance.now()-active.opened));
          const images=[...d.querySelectorAll('img')].filter(el=>el.offsetWidth);
          if(active.artMs==null && images.length && images.every(i=>i.complete && i.naturalWidth))
            active.artMs=Math.max(0,Math.round(performance.now()-active.opened));
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }""")


def numeric(prompt):
    match = re.search(r'(\d+)\s*([×−+÷-])\s*(\d+)', prompt)
    assert match, prompt
    a, op, b = match.groups()
    a, b = int(a), int(b)
    if op == '×':
        return a * b
    if op in ('−', '-'):
        return a - b
    return a + b if op == '+' else a // b


def battle(page, name, records):
    dialog = page.locator('#east-combat')
    viewport(page, dialog)
    phase_two = False
    prompts = []
    for _ in range(35):
        win = dialog.locator('[data-east-continue]:visible')
        shield = dialog.locator('.legacy-shield-frame p:visible')
        attack = dialog.locator('.east-equation:visible')
        active = win.or_(shield).or_(attack).first
        active.wait_for(timeout=10000)
        if win.is_visible():
            viewport(page, win)
            record = page.evaluate('window.bellPaints.at(-1)')
            records.append(dict(name=name, questions=prompts, paint=record))
            win.tap()
            if name == 'guardian':
                assert phase_two and len(prompts) >= 4
            return
        if not phase_two and dialog.get_attribute('data-phase') == '2':
            phase_two = True
            if name == 'guardian':
                shot(page, 'underground-encounter')
        if shield.is_visible():
            equation = shield.inner_text()
            numbers = re.fullmatch(r'([1-9]\d) − ([1-9]) = \?', equation)
            assert numbers, equation
            total, removed = map(int, numbers.groups())
            assert total % 10 >= removed
            cue = dialog.locator('.east-fight-tell').inner_text()
            if name == 'guardian':
                assert f'{total} links, {removed} pulled tight' in cue, cue
            else:
                assert f'{removed} of {total} stones' in cue, cue
            # The untimed option is also available on the narrow phone.
            free = dialog.locator('[data-shield-untimed]:visible')
            if page.viewport_size['width'] == 320 and free.is_visible():
                free.tap()
                expect(shield).to_have_text(equation)
            value = total - removed
            choice = dialog.locator(f'[data-shield-value="{value}"]:visible')
            prompts.append(shield.inner_text())
        else:
            value = numeric(attack.inner_text())
            choice = dialog.locator(f'[data-east-value="{value}"]:visible')
            prompts.append(attack.inner_text())
        viewport(page, choice)
        old = choice.element_handle()
        choice.tap()
        page.wait_for_function('el=>!el.isConnected||el.disabled||!el.offsetWidth', arg=old, timeout=8000)
    raise AssertionError(('Fight did not end', name, prompts))


def read_hero(page):
    canvas = page.locator('#east-scene')
    return tuple(map(float, canvas.get_attribute('data-hero').split(',')))


def keep_speech_clear(page):
    bubble = page.locator('#east-speech')
    if bubble.is_visible():
        viewport(page, bubble)
        viewport(page, page.locator('#east-line'))
        rect = bubble.bounding_box()
        header = page.locator('.east-heading').bounding_box()
        footer = page.locator('.east-hands').bounding_box()
        assert rect['y'] >= header['y'] + header['height'] - 1
        assert rect['y'] + rect['height'] <= footer['y'] + 1
        line = page.locator('#east-line').inner_text()
        assert 0 < len(line) < 150, line
        page.locator('#east-hush').tap()
        expect(bubble).to_be_hidden()


def wait_room(page, name):
    canvas = page.locator('#east-scene')
    expect(canvas).to_have_attribute('data-room', name, timeout=15000)
    expect(canvas).to_have_attribute('data-hero', re.compile(r'.+,.+'))
    viewport(page, page.locator('#east-objective'))


# Surveyed walkable pavement between the physical doors. Each waypoint is
# tapped on the live canvas and the walking sprite covers the full distance.
# These intermediate stones let the camera follow without placing the hero.
APPROACH = {
    ('street', 'bakery'): [(210,505),(275,492),(340,468),(387,435)],
    ('street', 'well'): [(445,475),(520,495),(600,494),(690,465),(764,463)],
    ('street', 'gate'): [(490,460),(525,365),(530,260),(531,187)],
    ('street', 'sella'): [(230,500),(151,459),(96,390),(80,320),(122,238)],
    ('bakery', 'oven'): [(385,368),(288,340)],
    ('bakery', 'brina'): [(440,419),(470,361)],
    ('bakery', 'exit'): [(390,460),(470,580)],
    ('well','oren'): [(385,500),(320,448),(275,375)],
    ('well','bucket'): [(360,403),(439,425),(499,445),(590,424)],
    ('well','weights'): [(660,431),(725,410),(808,385)],
    ('well','down'): [(750,434),(680,447),(635,429)],
    ('depth','echo'): [(852,321),(857,411)],
    ('depth','guardian'): [(230,428),(344,430),(460,398),(570,355),(687,332),(770,305),(848,271)],
}


def advance(page, points, index):
    scene = page.locator('#east-scene')
    x,y=read_hero(page)
    while index < len(points) and math.dist((x,y),points[index]) < 22:
        index += 1
    if index == len(points):
        return index
    left,top,scale = map(float,scene.get_attribute('data-camera').split(','))
    box = scene.bounding_box()
    tx,ty = points[index]
    # Keep the tap on pavement visible in this camera. If the destination is
    # further along, walk a shorter stretch and let the view catch up.
    dx,dy=tx-x,ty-y
    fraction=min(1.,90/max(1.,math.hypot(dx,dy)))
    sx,sy=(x+dx*fraction-left)*scale,(y+dy*fraction-top)*scale
    px=box['x']+min(box['width']-8,max(8,sx))
    py=box['y']+min(box['height']-8,max(8,sy))
    page.touchscreen.tap(px,py)
    page.wait_for_timeout(440)
    return index


def go(page, place, records, result):
    """Pan along the road if necessary, then tap a visible world landmark."""
    marker = page.locator(f'[data-place="{place}"]')
    scene = page.locator('#east-scene')
    limit = time.monotonic() + 55
    tapped = index = 0
    origin = scene.get_attribute('data-room')
    while time.monotonic() < limit:
        fight = page.locator('#east-combat:visible')
        if fight.is_visible():
            if result == 'fight':
                return
            battle(page, 'street', records)
            if tapped:
                tapped = time.monotonic()
        if result == 'speech' and page.locator('#east-speech').is_visible():
            return
        if result == 'weights' and page.locator('dialog.well-weights').is_visible():
            return
        if result in ('street', 'bakery', 'well', 'depth') and scene.get_attribute('data-room') == result:
            return
        if not tapped and marker.is_visible():
            box = marker.bounding_box()
            if not box:
                continue
            page.touchscreen.tap(box['x'] + box['width']/2, box['y'] + box['height']/2)
            tapped = time.monotonic()
        elif not tapped:
            route = APPROACH.get((origin,place), [])
            assert route, ('Hidden landmark with no surveyed approach', origin,place)
            index=advance(page,route,index)
        elif time.monotonic() - tapped > 8:
            print('waiting for', place, result, read_hero(page), page.locator('#east-interact').inner_text(), flush=True)
            tapped = 0
        page.wait_for_timeout(140)
    raise AssertionError((place, result, read_hero(page), page.locator('body').inner_text()))


def play(browser, base, width, height):
    with browser.new_context(viewport=dict(width=width, height=height), device_scale_factor=1,
                             user_agent=AGENT, is_mobile=True, has_touch=True,
                             reduced_motion='reduce' if width == 320 else 'no-preference') as ctx:
        page = ctx.new_page()
        page.set_default_timeout(12000)
        crashes = []
        page.on('pageerror', lambda e: crashes.append(str(e)))
        completed = old_save()
        completed['villagePosition'] = dict(x=926 if width == 393 else 787,
                                            y=721 if width == 393 else 544, face='up')
        if width == 320:
            completed['story']['compassMemoryTaken'] = True
        else:
            # Walk this independent dawn route before the Shade is due. Its
            # outdoor distance still advances at the normal rate.
            completed['story']['memoryRoadPace'] = dict(walked=24000, after=96000)
        seed(page, completed)
        instrument_battles(page)
        battles = []
        try:
            bridge, road_count = enter_district(page, base, width == 320)
            wait_room(page, 'street')
            arrival = state(page)
            shot(page, 'district')
            expect(page.locator('#east-purpose')).to_have_text('Bring back the dawn. Find the girl.' if width == 320 else 'Find where the roots took the dawn.')
            if os.getenv('WM_EAST_POLISH_GATE') == '1':
                before_gate = state(page)
                go(page, 'gate', battles, 'speech')
                expect(page.locator('#east-line')).to_contain_text('I shut the gate when the lights died.')
                shot(page, 'gate-dusk')
                keep_speech_clear(page)
                after_gate = state(page)
                assert all(after_gate['story'].get(k) == before_gate['story'].get(k)
                           for k in ('eastBrinaHeard','eastBakeryLit','eastBellHeard','eastGrateRaised'))
                expect(page.locator('#east-objective')).to_contain_text('bakery')
            expect(page.locator('#east-objective')).to_contain_text('bakery')
            bakery=page.locator('[data-place="bakery"]')
            expect(bakery).to_be_in_viewport()
            expect(bakery).to_have_attribute('data-current','')
            assert bakery.bounding_box()['height']>=44
            if width==393:
                expect(bakery).to_have_attribute('data-edge','right')
                assert bakery.locator('span').evaluate("e=>getComputedStyle(e,'::after').content.includes('→')")
            go(page, 'bakery', battles, 'bakery')
            wait_room(page, 'bakery')
            go(page, 'brina', battles, 'speech')
            expect(page.locator('#east-line')).to_contain_text('flame')
            viewport(page, page.locator('#east-memory'))
            shot(page,'brina-at-oven')
            keep_speech_clear(page)
            page.reload()
            wait_room(page, 'bakery')
            expect(page.locator('#east-objective')).to_contain_text('Oven Briar')
            go(page, 'oven', battles, 'fight')
            battle(page, 'oven', battles)
            expect(page.locator('#east-line')).to_contain_text('Oren')
            keep_speech_clear(page)
            assert state(page)['story']['eastBakeryLit']
            page.reload()
            wait_room(page, 'bakery')
            expect(page.locator('#east-objective')).to_contain_text('well house')
            shot(page, 'restored-bakery')
            go(page, 'exit', battles, 'street')
            wait_room(page, 'street')
            # Stop in the middle of the junction to inspect the two physical
            # thresholds and the gate at the far end of the ruined lane.
            junction = [(448,468),(515,485),(576,479)]
            cursor=0
            started=time.monotonic()
            while cursor < len(junction):
                if page.locator('#east-combat:visible').is_visible():
                    battle(page, 'street', battles)
                cursor=advance(page,junction,cursor)
                assert time.monotonic()-started < 45, read_hero(page)
            shot(page,'district-square')
            go(page, 'well', battles, 'well')
            wait_room(page, 'well')
            go(page, 'oren', battles, 'speech')
            keep_speech_clear(page)
            go(page, 'bucket', battles, 'speech')
            expect(page.locator('#east-line')).to_contain_text('bell')
            keep_speech_clear(page)
            page.wait_for_timeout(720)
            shot(page, 'well-entrance')
            page.reload()
            wait_room(page, 'well')
            expect(page.locator('#east-objective')).to_contain_text('counterweights')
            go(page, 'weights', battles, 'weights')
            lift_first(page)
            wait_room(page, 'well')
            go(page, 'weights', battles, 'weights')
            lift_second(page, keyboard=(width == 320))
            keep_speech_clear(page)
            page.reload()
            wait_room(page, 'well')
            assert state(page)['story']['eastGrateRaised']
            go(page, 'down', battles, 'depth')
            wait_room(page, 'depth')
            go(page, 'guardian', battles, 'fight')
            battle(page, 'guardian', battles)
            keep_speech_clear(page)
            page.reload()
            wait_room(page, 'depth')
            expect(page.locator('#east-objective')).to_contain_text('sunrise')
            assert state(page)['story']['eastGuardianDefeated']
            go(page, 'sunrise', battles, 'speech')
            keep_speech_clear(page)
            expect(page.locator('#east-objective')).to_contain_text('west bridge' if width == 320 else 'Third Arch')
            expect(page.locator('#east-purpose')).to_contain_text('Find the girl from your memory' if width == 320 else 'Dawn is back here')
            shot(page, 'dawn-freed')
            finished = state(page)
            assert finished['story']['eastSunriseFreed'] and finished['inventory']['eastSoundingPlate']
            page.reload()
            wait_room(page, 'depth')
            go(page, 'sunrise', battles, 'speech')
            expect(page.locator('#east-line')).to_contain_text('Third Arch')
            keep_speech_clear(page)
            again = state(page)
            assert all(again.get(k) == finished.get(k) for k in ('inventory','silver','xp','gold','sixWinStreak')), (finished,again)
            if width == 393:
                arrival_pace = arrival['story']['memoryRoadPace']
                end_pace = again['story']['memoryRoadPace']
                assert arrival_pace['walked'] < end_pace['walked'] < arrival_pace['after']
                assert end_pace['after'] == arrival_pace['after']
            assert all(again['story'].get(k) == v for k,v in arrival['story'].items()
                       if not k.startswith('east') and k != 'memoryRoadPace'), (arrival['story'],again['story'])
            assert all(again['inventory'].get(k) == v for k,v in arrival['inventory'].items()), (arrival['inventory'],again['inventory'])
            reflection = page.locator('[data-place="echo"]')
            if width == 320:
                go(page, 'echo', battles, 'speech')
                expect(page.locator('#east-line')).to_contain_text('girl')
                expect(page.locator('#east-line')).not_to_contain_text('sister')
                keep_speech_clear(page)
            else:
                expect(reflection).to_be_hidden()
            assert not crashes, crashes
            print(f'PASS {width}×{height}, {len(bridge)} bridge samples, {road_count} road fights', flush=True)
            print(json.dumps(battles,ensure_ascii=False),flush=True)
            if path := os.getenv('WM_BELL_SHOTS'):
                (Path(path) / f'route-{width}.json').write_text(json.dumps(
                    dict(bridge=bridge, road_fights=road_count, battles=battles), indent=2))
        except Exception:
            shot(page, 'failure')
            print(page.url, page.locator('body').inner_text()[:2500], crashes, flush=True)
            raise


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--width',type=int,choices=(320,393),help='Run just one phone size')
    choice = args.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{host.server_port}'
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        earlier_save(browser, base)
        for w,h in ((393,852),(320,680)):
            if not choice.width or choice.width == w:
                play(browser, base, w, h)
        browser.close()
