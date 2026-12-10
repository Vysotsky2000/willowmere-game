"""Use the Village Map, lose the active walk to a reload, and catch a fish."""
import json
import os
import re
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('WM_FISH_ROAD_URL', 'http://127.0.0.1:8760').rstrip('/')
SAVE = {'started': True, 'level': 4, 'winCount': 12, 'roamWins': 10, 'hp': 9, 'maxHp': 9,
        'horrorQuiet': True, 'story': {'firstNightWarningSeen': True}, 'inventory': {'riverPerch': True},
        'villagePosition': {'x': 438, 'y': 563, 'face': 'up'}}

with sync_playwright() as pw:
    options = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**options)
    for w, h in ((393, 852), (320, 680)):
        if os.getenv('WM_WIDTH') and w != int(os.environ['WM_WIDTH']):
            continue
        with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True,
                                 reduced_motion='reduce') as context:
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.add_init_script(f"""if (!sessionStorage.wmFishingRoadSeeded) {{
              sessionStorage.wmFishingRoadSeeded=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(SAVE))});
            }} Math.random=()=>.51;""")
            page.goto(BASE+'/village-2d/', wait_until='domcontentloaded')
            world = page.locator('#world')
            msg = page.locator('#message')
            resume = page.get_by_role('button', name='Resume to fishing spot')
            fish = page.get_by_role('button', name='Fish from the riverbank', exact=True)

            def ready():
                expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=35000)

            def start_walk():
                page.locator('#village-map').tap()
                page.get_by_role('button', name='Find fishing spot', exact=True).tap()
                expect(msg).to_have_text('Following the road to the fishing spot…')
                expect(world).not_to_have_attribute('data-route', '0')

            def reload():
                page.reload(wait_until='domcontentloaded')
                ready()

            ready()
            start_walk()
            reload()
            expect(resume).to_be_in_viewport()
            expect(msg).to_have_text('Road to fishing spot paused.')
            if w == 320:
                page.touchscreen.tap(w//2+32, h//2-14)
                expect(resume).not_to_be_visible()
                reload()
                expect(resume).not_to_be_visible()
                start_walk()
                reload()

            resume.tap()
            expect(resume).not_to_be_visible()
            expect(fish).to_be_visible(timeout=55000)
            expect(world).to_have_attribute('data-route', '0')
            expect(msg).to_have_text('Riverbank: Fish, Swim or Dive.')
            for label in ('Swim under bridge','Dive at the quiet riverbank'):
                expect(page.get_by_role('button',name=label,exact=True)).to_be_visible()
            reload()
            expect(msg).to_have_text('Riverbank: Fish, Swim or Dive.')
            expect(fish).to_be_visible()
            expect(resume).not_to_be_visible()
            fish.tap()
            scene = page.locator('.fish-scene')
            for table in (4, 6, 7):
                expect(scene.get_by_role('heading')).to_have_text(f'Pop multiples of {table}.')
                values = scene.locator('.fish-bubble').evaluate_all('buttons=>buttons.map(b=>Number(b.value))')
                for value in values:
                    if value % table == 0:
                        scene.locator(f'.fish-bubble[value="{value}"]').tap()
            expect(scene.locator('.fish-detail')).to_have_text('Rolled 11 · Perch in your bag: 2', timeout=15000)
            reload()
            assert page.evaluate('WillowmereInventory.perchCount(WillowmereProfiles.readSlot(1))') == 2
            assert not errors, errors
            print(f'PASS {w}: resumed, fished and kept exactly one new perch', flush=True)
    browser.close()
