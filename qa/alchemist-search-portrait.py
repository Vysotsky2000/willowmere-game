"""Play the post-Ilya chase with normal touch controls and disposable local saves."""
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


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            pass


def handoff_save(already_freed):
    story = dict.fromkeys((
        'healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
        'outfitterDoorOpen', 'outfitterQuestComplete', 'cottageVisited',
        'cottageJournalRead', 'cottageClockSet', 'cottageMirrorHeard',
        'cottageBellTuned', 'cottageShadeDefeated',
    ), True)
    inventory = {'libraryRootMap': True, 'gardenRoot': True}
    if already_freed:
        story['cottageComplete'] = inventory['bellkeeperCharm'] = True
    return {
        'started': True, 'xp': 10, 'gold': 20, 'horrorQuiet': True,
        'hp': 12, 'maxHp': 12, 'weapon': 2, 'className': 'Fighter',
        'story': story, 'inventory': inventory,
        'villagePosition': {'x': 397, 'y': 970, 'face': 'down'},
        'cottagePosition': {'x': 176, 'y': 1298, 'face': 'up'},
    }


def seed(page, state):
    page.add_init_script(f"""if (!sessionStorage.wmChaseFixture) {{
        sessionStorage.wmChaseFixture = '1';
        localStorage.setItem('willowmere-overworld-music-enabled-v1', '0');
        localStorage.setItem('willowmere-battle-music-enabled-v2', '0');
        localStorage.setItem('willowmere-ambient-audio-v1', '0');
        localStorage.setItem('willowmere-selected-character-v1', '1');
        localStorage.setItem('{KEY}', {json.dumps(json.dumps(state))});
    }}""")


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def fight_on_road(page):
    """Solve the displayed equation, including missing factors and mixed operations."""
    question = page.locator('#combat-question .question:visible')
    finish = page.get_by_role('button', name=re.compile('^Continue( the adventure)?$'))
    for _ in range(25):
        status = page.wait_for_function("""() => {
            if (location.pathname === '/village-2d/') return 'home';
            if (document.querySelector('[data-training-choice]')?.offsetWidth) return 'train';
            if (Array.from(document.querySelectorAll('button')).some(
                b => b.offsetWidth && b.textContent.trim().startsWith('Continue'))) return 'won';
            return document.querySelector('#combat-question .question')?.offsetWidth && 'math';
        }""", timeout=30000).json_value()
        if status == 'home':
            return
        if status == 'train':
            page.locator('[data-training-choice]:visible').first.tap()
            continue
        if status == 'won':
            finish.first.tap()
            continue
        expression = question.inner_text()
        numbers = list(map(int, re.findall(r'\d+', expression)))
        a, b = numbers[:2]
        if '?' in expression.split('=')[0] or '÷' in expression:
            answer = b // a if '×' in expression else a // b
        elif '×' in expression:
            answer = a * b
            if len(numbers) == 3:
                answer += (-1 if '−' in expression else 1) * numbers[2]
        else:
            answer = a - b if '−' in expression else a + b
        old = question.element_handle()
        button(page, str(answer)).tap()
        page.wait_for_function("""old => !old.isConnected || Array.from(document.querySelectorAll('button'))
            .some(b => b.offsetWidth && b.textContent.trim().startsWith('Continue'))""", arg=old)
    raise AssertionError('Could not return from the road fight')


def reach_workshop(page, base, already_freed):
    page.goto(base + '/forest-cottage/', wait_until='domcontentloaded')
    if already_freed:
        button(page, 'Find the Workshop').tap()
    else:
        button(page, 'Walk there').tap()
        button(page, 'Talk to Ilya Thorn').tap()
        dialog = page.get_by_role('dialog')
        expect(dialog).to_contain_text('I’m Ilya Thorn again!')
        go = dialog.get_by_role('button', name='Find the Workshop', exact=True)
        go.tap()
        if go.is_visible():  # the first tap can finish Ilya's typewritten line
            go.tap()
    button(page, 'Follow road to Alchemist’s Workshop').tap()
    for _ in range(16):
        reached = page.wait_for_function("""() => {
            if (location.pathname === '/combat/') return 'battle';
            const scene = document.querySelector('#world')?.dataset;
            const p = scene?.hero?.split(',').map(Number);
            return scene?.route === '0' && p && Math.hypot(p[0]-1215,p[1]-354)<22 && 'door';
        }""", timeout=100000).json_value()
        if reached == 'door':
            page.locator('#interact').tap()
            button(page, 'Enter the workshop').tap()
            return
        fight_on_road(page)
        page.get_by_role('button', name=re.compile('Resume to .*Workshop')).tap()
    raise AssertionError('The Workshop door was never reached')


def play(browser, base, width, height, replay=False):
    with browser.new_context(viewport={'width': width, 'height': height},
                             is_mobile=True, has_touch=True) as ctx:
        page = ctx.new_page()
        page.set_default_timeout(22000)
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        already_freed = width == 320
        fixture = handoff_save(already_freed or replay)
        # Each viewport sees both defenses across the first play and the replay.
        equipped = already_freed != replay
        fixture['shopOwned'] = {'wooden-shield': True}
        fixture['shopEquip'] = {'shield': 'wooden-shield'} if equipped else {}
        replay_key = KEY + ':alchemist-chase-replay'
        real_bytes = lambda: page.evaluate('key => localStorage.getItem(key)', KEY)
        if replay:
            fixture['story'].update(alchemistWorkshopComplete=True, alchemistBenchMeasured=True,
                                    gardenRootsComplete=True)
            fixture['inventory'].update(gardenSurveySketch=True, millRootToken=True)
            if already_freed:
                fixture['story']['alchemistSearch'] = dict(started=True, rescued=True, clues=1023)
                fixture['story']['alchemistChase'] = dict(beat='done', step=0)
            else:
                fixture['story']['alchemistSearch'] = dict(started=True, rescued=True, clues=1023)
            seed(page, fixture)
            page.goto(base + '/alchemist-workshop/', wait_until='domcontentloaded')
            start = button(page, 'Replay the chase')
            expect(start).to_be_in_viewport()
            original = real_bytes()
            start.tap()
            expect(page.locator('#scene')).to_have_attribute('data-beat', 'glass')
            expect(page.locator('#room-name')).to_contain_text('Replay')
            button(page, 'Exit replay').tap()
            expect(start).to_be_visible()
            assert real_bytes() == original
            assert page.evaluate('key => sessionStorage.getItem(key)', replay_key) is None
            start.tap()
        else:
            seed(page, fixture)
            reach_workshop(page, base, already_freed)
        canvas = page.locator('#scene')
        puzzle = page.locator('#ac-combat')
        feedback = puzzle.locator('.ac-feedback')
        cdp = ctx.new_cdp_session(page)

        def save():
            if replay:
                return page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', replay_key)
            return page.evaluate('key => JSON.parse(localStorage.getItem(key))', KEY)

        def room(name):
            expect(canvas).to_have_attribute('data-room', name, timeout=22000)

        def beat(name):
            expect(canvas).to_have_attribute('data-beat', name, timeout=30000)

        def cue(name):
            target = page.locator(f'button[data-place="{name}"]:visible').first
            expect(target).to_be_in_viewport(timeout=22000)
            target.tap()

        def visit(name):
            cue(name)
            room(name)

        def fight(name, automatic=False):
            if not automatic:
                # Closing distance can start the fight while its moving marker is under the finger.
                target = page.wait_for_function('''beat => {
                    if (document.querySelector(`#ac-combat[data-beat="${beat}"]`)) return 'started';
                    const mark = [...document.querySelectorAll(`button[data-place="${beat}"]`)]
                        .find(b => b.offsetWidth && !b.hidden);
                    if (!mark) return false;
                    const r = mark.getBoundingClientRect();
                    return [r.x + r.width/2, r.y + r.height/2];
                }''', arg=name).json_value()
                if target != 'started':
                    page.touchscreen.tap(*target)
            expect(puzzle).to_have_attribute('data-beat', name, timeout=20000)
            expect(puzzle).to_have_attribute('data-defense', 'shield' if equipped else 'resist')
            expect(puzzle).to_have_attribute('data-phase', 'incoming')
            assert puzzle.locator('.ac-attacker,.ac-player').count() == 0
            if shots := os.getenv('WM_ALCHEMIST_FIGHT_SHOTS'):
                path = Path(shots)
                path.mkdir(parents=True, exist_ok=True)
                if name in ('attic','cellar'):
                    expect(puzzle.locator('[data-value]').first).to_be_in_viewport()
                    page.wait_for_timeout(2400 if name == 'attic' else 500)
                page.screenshot(path=path / f'{width}-{name}.png')

        def choose(n):
            target = puzzle.locator(f'button[data-value="{n}"]')
            expect(target).to_be_in_viewport()
            expect(target).to_be_enabled()
            box = target.bounding_box()
            page.touchscreen.tap(box['x'] + box['width']/2, box['y'] + box['height']/2)

        def retry(*numbers):
            before = save()['story']
            for n in numbers:
                choose(n)
            expect(feedback).to_have_attribute('data-ok', 'false')
            expect(puzzle).to_have_attribute('data-phase', 'hit')
            assert save()['story'] == before
            expect(puzzle).to_have_attribute('data-phase', 'incoming')

        def solve(next_beat, *numbers):
            for n in numbers:
                choose(n)
            expect(puzzle).to_have_attribute('data-phase', 'blocked')
            expect(feedback).to_have_attribute('data-ok', 'true')
            beat(next_beat)
            expect(puzzle).to_be_hidden()

        def walk(dx, dy, seconds):
            box = page.locator('#joystick').bounding_box()
            x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
            points = [('touchStart', x, y), ('touchMove', x+dx*box['width']*.45, y+dy*box['height']*.45)]
            for kind, tx, ty in points:
                cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': tx, 'y': ty, 'id': 1}]})
            page.wait_for_timeout(seconds*1000)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

        room('workshop')
        beat('glass')
        purse = save()['xp'], save()['gold']
        expect(button(page, 'Help the alchemist')).to_have_count(0)
        go_glass = button(page, 'Go to the glass room →')
        expect(go_glass).to_be_in_viewport()
        go_glass.tap()
        room('glass')
        for dx, dy, seconds in [(1,-.2,1.3),(.7,-.85,1.7),(-.8,.1,.7),(.6,-.3,1)]:
            walk(dx, dy, seconds)
        expect(page.get_by_text('A monster! Get away!', exact=True)).to_be_visible(timeout=25000)
        beat('catch1')
        fight('catch1', automatic=True)
        room('glass')
        page.wait_for_timeout(1450)  # let the first throw fly before trying a defense
        retry(34)
        page.wait_for_timeout(900)
        if already_freed and not replay:
            page.locator('#leave').tap()
            room('workshop')
            beat('catch1')
            go_glass.tap()
            room('glass')
            fight('catch1', automatic=True)
        solve('catch2', 44)
        page.wait_for_timeout(3900)  # lose sight of him; the visible exit cue remains
        visit('workshop')
        if already_freed and not replay:
            page.locator('#leave').tap()
            expect(page).to_have_url(re.compile('/village-2d/'))
            page.locator('#interact').tap()
            button(page, 'Enter the workshop').tap()
            beat('catch2')
        room('workshop')
        fight('catch2')
        retry(50, 4)
        solve('attic', 60, 4)
        visit('attic')
        fight('attic')
        retry(54)
        solve('cellar', 56)
        visit('workshop')
        visit('cellar')
        fight('cellar')
        page.wait_for_timeout(1400)  # watch all three paths before choosing a lane
        retry(12)
        page.wait_for_timeout(900)
        solve('refuge', 14)
        visit('refuge')
        fight('refuge')
        retry(28, 37)
        choose(37)
        choose(48)
        expect(puzzle).to_have_attribute('data-step', '1')
        if already_freed:
            page.reload(wait_until='domcontentloaded')
            room('refuge')
            fight('refuge')
            expect(puzzle).to_have_attribute('data-step', '1')
        retry(10)
        choose(12)
        expect(puzzle).to_have_attribute('data-step', '2')
        for digit in ['3', '5']:
            puzzle.locator(f'[data-digit="{digit}"]').tap()
        expect(puzzle).to_have_attribute('data-phase', 'hit')
        expect(puzzle).to_have_attribute('data-phase', 'incoming')
        for digit in ['4', '5']:
            puzzle.locator(f'[data-digit="{digit}"]').tap()
        beat('bell')
        before = save()
        assert (before['xp'], before['gold']) == purse
        reveal = page.locator('#chase-reveal')
        def ring_and_roll(success):
            cue('bell')
            button(page, 'Move your torch').tap()
            expect(reveal).to_contain_text('It was your torch.')
            button(page, 'Offer your hand').tap()
            check=page.get_by_role('dialog',name='Charisma · Earn his trust')
            expect(check).to_be_in_viewport()
            a,b=map(int,re.findall(r'\d+',check.locator('.wm-quick-equation').inner_text()))
            page.evaluate("passRoll=>{window.qaBellRandom=Math.random;Math.random=()=>passRoll?.999:.001}",success)
            check.get_by_role('button',name=str(a*b),exact=True).tap()
            page.evaluate('Math.random=window.qaBellRandom')
            expect(check).to_be_hidden()
        ring_and_roll(False)
        beat('cellar')
        assert save()['story']['alchemistBellRetries']==1
        assert not save().get('inventory',{}).get('gardenSurveySketch') or replay
        assert (save()['xp'],save()['gold'])==purse
        streak_before=save().get('sixWinStreak')
        if width==320:
            page.reload(wait_until='domcontentloaded')
            room('refuge')
            beat('cellar')
        visit('cellar')
        fight('cellar')
        solve('refuge',14)
        visit('refuge')
        fight('refuge')
        expect(puzzle).to_have_attribute('data-step','2')
        for n in ('4','5'):
            puzzle.locator(f'[data-digit="{n}"]').tap()
        beat('bell')
        assert save().get('sixWinStreak')==streak_before
        assert (save()['xp'],save()['gold'])==purse
        ring_and_roll(True)
        expect(reveal).to_contain_text('Thank you.')
        button(page, 'Take the sketch').tap()
        expect(reveal).to_contain_text('Garrick’s Cottage')
        after = save()
        assert (after['xp']-before['xp'], after['gold']-before['gold']) == ((0,0) if replay else (12,8))
        assert after['story']['alchemistSearch']['rescued']
        assert after['inventory']['gardenSurveySketch'] and after['story']['alchemistWorkshopComplete']
        if replay:
            button(page, 'Finish replay').tap()
            expect(button(page, 'Replay the chase')).to_be_visible()
            expect(button(page, 'View survey sketch')).to_be_visible()
            expect(button(page, 'Help the alchemist')).to_be_visible()
            button(page, 'Help the alchemist').tap()
            expect(button(page, 'Brace the attic rack')).to_be_visible()
            expect(button(page, 'Fix the refuge winch')).to_be_visible()
            button(page, 'Drain the cellar valve').tap()
            repair = page.locator('.ac-action[open]')
            expect(repair).to_have_attribute('data-kind', 'drain')
            expect(repair.get_by_role('heading', name='Drain the pressure')).to_be_visible()
            repair.locator('[data-value="57"]').tap()
            expect(repair).to_have_count(0)
            assert real_bytes() == original
            assert page.evaluate('key => sessionStorage.getItem(key)', replay_key) is None
            assert not errors, errors
            print(f'PASS {width}×{height} completed-save replay with no rewards or changes.')
            return
        if already_freed:
            go = button(page, 'Go to Garrick’s Cottage')
            # A failed profile write must leave the sketch and its retry action open.
            page.evaluate('''key => {
                window.restoreChaseStorage = Storage.prototype.setItem;
                Storage.prototype.setItem = function(k, v) {
                    if (this === localStorage && k === key) throw new DOMException('Full', 'QuotaExceededError');
                    return window.restoreChaseStorage.call(this, k, v);
                };
            }''', KEY)
            try:
                go.tap()
                expect(reveal).to_be_visible()
                expect(reveal).to_contain_text('Couldn’t save. Try again.')
                room('refuge')
            finally:
                page.evaluate('''() => {
                    Storage.prototype.setItem = window.restoreChaseStorage;
                    delete window.restoreChaseStorage;
                }''')
            go.tap()
            expect(page.locator('#message')).to_contain_text('Following the road to Garrick’s Cottage', timeout=15000)
        else:
            button(page, 'Keep exploring').tap()
            beat('done')
            page.reload(wait_until='domcontentloaded')
            beat('done')
        assert (save()['xp'], save()['gold']) == (after['xp'], after['gold'])
        assert not errors, errors
        print(f'PASS {width}×{height} touch journey from Ilya through the workshop chase, rescue and sketch.')


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        base = os.getenv('WM_ALCHEMIST_SEARCH_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        for size in [(393,852),(320,680)]:
            play(browser, base, *size, replay=os.getenv('WM_CHASE_REPLAY') == '1')
        browser.close()
