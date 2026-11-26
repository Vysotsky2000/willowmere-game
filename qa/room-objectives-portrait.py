"""Play the early-cottage and Worn Shield handoffs in disposable portraits."""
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


def seed(page, state):
    page.add_init_script(f"""if(!sessionStorage.wmObjectiveSeed){{
        sessionStorage.wmObjectiveSeed=1;
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
    }}""")


def state(page):
    return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)


def button(page, label):
    return page.get_by_role('button', name=label, exact=True)


def objective(page, selector, text):
    clue = page.locator(selector)
    expect(clue).to_have_text(text)
    expect(clue).to_be_in_viewport()
    a, b = clue.bounding_box(), page.locator('#leave').bounding_box()
    assert a['y'] >= b['y'] + b['height']
    assert a['width'] > 100 and a['height'] > 23


def tap_shop_floor(page, x, y):
    sx, sy = page.locator('#world').evaluate('''(canvas,[x,y])=>{
        const p=canvas.getContext('2d').getTransform().transformPoint({x,y});
        return [p.x*canvas.clientWidth/canvas.width,p.y*canvas.clientHeight/canvas.height];
    }''', [x, y])
    assert 0 < sx < page.viewport_size['width'] and 145 < sy < page.viewport_size['height'] - 150
    page.touchscreen.tap(sx, sy)
    # Wait for the floor tap and camera to settle before the next one.
    page.wait_for_timeout(1600)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{host.server_port}'
    browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
    for width, height in ((393, 852), (320, 680)):
        def context():
            return browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                                       has_touch=True, reduced_motion='reduce')

        with context() as ctx:
            page = ctx.new_page()
            seed(page, {'started': True, 'story': {'healerDoorOpen': True, 'healerShades': 6}})
            page.goto(base + '/healer/', wait_until='domcontentloaded')
            objective(page, '#hint', 'Search the sickbed on the left.')
            page.reload()
            objective(page, '#hint', 'Search the sickbed on the left.')
            if shots := os.getenv('WM_OBJECTIVE_SHOTS'):
                page.screenshot(path=f'{shots}-{width}-healer.png')

        with context() as ctx:
            page = ctx.new_page()
            seed(page, {'started': True, 'gold': 20, 'xp': 8,
                        'story': {'healerRescued': True, 'tavernQuestComplete': True, 'libraryQuestComplete': True},
                        'inventory': {'lockpickTools': True, 'libraryRootMap': True},
                        'villagePosition': {'x': 923, 'y': 296, 'face': 'down'}})
            page.goto(base + '/village-2d/', wait_until='domcontentloaded')
            village_map = page.locator('#village-map')
            expect(village_map).to_be_enabled(timeout=45000)
            village_map.tap()
            goal = page.get_by_label('Current objective')
            expect(goal).to_contain_text('Worn Shield')
            button(goal, 'Follow road to Worn Shield').tap()
            page.wait_for_function('''()=>{const world=document.querySelector('#world')?.dataset;
                                       const p=world?.hero?.split(',').map(Number);
                                       return p&&world.route==='0'&&Math.hypot(p[0]-602,p[1]-803)<17}''', timeout=43000)
            page.locator('#interact').tap()
            button(page, 'Pick the iron lock · Open Lock').tap()
            check = page.locator('.wm-check-overlay')
            expect(check.locator('[data-q]')).to_have_count(3)
            for q in check.locator('[data-q]').all():
                a, b = map(int, re.findall(r'\d+', q.inner_text()))
                q.tap()
                button(check, f'Answer {a*b}').tap()
            page.evaluate('window.wmRandom=Math.random;Math.random=()=>.999')
            check.locator('.wm-roll-btn').tap()
            page.evaluate('Math.random=window.wmRandom;delete window.wmRandom')
            check.locator('.wm-continue').tap()
            button(page, 'Enter the outfitter').tap()
            expect(page).to_have_url(base + '/shop/')
            objective(page, '#objective', 'Talk to Torren.')
            music = page.locator('#battle-music-button')
            expect(music).to_be_visible()
            a, b = page.locator('.plaque').bounding_box(), music.bounding_box()
            assert a['x'] + a['width'] <= b['x'], (width, a, b)
            button(page, 'Talk to Torren').tap()
            button(page, 'Can I help repair something?').tap()
            button(page, 'I will count them').tap()
            objective(page, '#objective', 'Inspect the chipped swords on the left.')
            page.reload()
            objective(page, '#objective', 'Inspect the chipped swords on the left.')
            if shots := os.getenv('WM_OBJECTIVE_SHOTS'):
                page.screenshot(path=f'{shots}-{width}-swords.png')
            tap_shop_floor(page, 410, 550)
            tap_shop_floor(page, 282, 525)
            button(page, 'Inspect the chipped swords').tap()
            bench = page.locator('.repair-bench')

            def fit_group():
                target = bench.locator('.repair-socket.target').first
                expect(target).to_be_visible()
                box = target.bounding_box()
                page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)

            fit_group()  # Torren puts the first pair in your hand.
            bench.locator('[data-size="1"]').tap()
            fit_group()
            expect(bench.locator('.repair-instruction')).to_contain_text('One hole')
            expect(bench.locator('.repair-equation')).to_have_text('1 × 2 = 2')
            bench.locator('[data-size="2"]').tap()
            fit_group()
            fit_group()
            expect(bench.locator('.repair-equation')).to_have_text('3 × 2 = 6')
            button(bench, 'Return the buckles').tap()
            button(page, 'Got it').tap()
            objective(page, '#objective', 'Inspect the old armour on the right.')
            for x, y in [(455, 545), (640, 545), (798, 526)]:
                tap_shop_floor(page, x, y)
            button(page, 'Inspect the old armour').tap()
            group_size = 4 if width == 393 else 3
            bench.locator(f'[data-size="{group_size}"]').tap()
            for _ in range(12 // group_size):
                fit_group()
            expect(bench.locator('.repair-equation')).to_have_text(f'{12 // group_size} × {group_size} = 12')
            button(bench, 'Lift the mended mail').tap()
            expect(button(page, 'Back to village')).to_be_visible()
            expect(button(page, 'Browse repaired gear')).to_be_visible()
            button(page, 'Close dialogue').tap()
            objective(page, '#objective', 'Find the Bellkeeper’s Cottage on Village Map.')
            reward = state(page)
            assert (reward['gold'], reward['xp']) == (40, 20)
            assert reward['story']['outfitterQuestComplete'] and not reward.get('testKit')
            page.reload()
            objective(page, '#objective', 'Find the Bellkeeper’s Cottage on Village Map.')
            assert state(page)['gold'] == reward['gold'] and state(page)['xp'] == reward['xp']
            page.locator('#leave').tap()
            expect(village_map).to_be_enabled(timeout=45000)
            village_map.tap()
            expect(goal).to_contain_text('Bellkeeper’s Cottage')
        with context() as ctx:
            page = ctx.new_page()
            seed(page, {'started': True, 'gold': 20, 'xp': 8, 'cottagePosition': {'x': 717, 'y': 695},
                        'story': {name: True for name in ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
                                                         'outfitterQuestComplete', 'cottageVisited', 'cottageShadeDefeated')}})
            page.goto(base + '/forest-cottage/', wait_until='domcontentloaded')
            button(page, 'Talk to Ilya Thorn').tap()
            expect(button(page, 'Ask about the forest')).to_be_visible()
            button(page, 'Back to village').tap()
            expect(page).to_have_url(base + '/village-2d/')
            village_map = page.locator('#village-map')
            expect(village_map).to_be_enabled(timeout=45000)
            village_map.tap()
            expect(page.get_by_label('Current objective')).to_contain_text('Alchemist’s Workshop')
            reward = state(page)
            assert (reward['gold'], reward['xp']) == (28, 20) and reward['inventory']['bellkeeperCharm']
        print(f'PASS {width}×{height}: resumed healer clue, Worn Shield entry, retry and rewards, and direct Bellkeeper exit.')
    browser.close()
