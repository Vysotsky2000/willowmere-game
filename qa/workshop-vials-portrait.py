"""Touch smoke of the workshop's visual grouping and map handoff with disposable saves."""
import json
import os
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

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_WORKSHOP_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    errors = []
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width':width, 'height':height}, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        seed = {'started':True, 'story':{k:True for k in ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete')}, 'inventory':{'gardenRoot':True}, 'gold':17, 'xp':14}
        if width==320:seed["story"]["sisterCompass"]=True
        page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
          sessionStorage.wmSeeded=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}', {json.dumps(json.dumps(seed))});
        }}""")
        page.goto(f'{base}/alchemist-workshop/')
        def button(label):
            return page.get_by_role('button', name=label, exact=True)
        def read():
            return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        def approach():
            panel = button('Measure the extract').or_(button('Read survey sketch'))
            if not panel.is_visible():
                page.keyboard.down('ArrowUp')
                try:
                    panel.wait_for(timeout=7000)
                finally:
                    page.keyboard.up('ArrowUp')
        expect(page.locator('#hint')).to_have_text('Measure the extract at the bench.', timeout=15000)
        expect(button('Find the garden')).to_be_hidden()
        approach()
        button('Measure the extract').tap()
        chart = page.get_by_role('img', name='3 vials, 4 mL in each.')
        expect(chart.locator('.vial-unit')).to_have_count(3)
        for vial in chart.locator('.vial-unit').all():
            expect(vial.locator('.vial-tick')).to_have_count(4)
        expect(page.get_by_text('How many mL in all?')).to_be_visible()
        before = read()
        for label in ('7 mL', '12 mL', '16 mL', '24 mL', 'Step back'):
            assert button(label).bounding_box()['height'] >= 44
        if os.getenv('WM_WORKSHOP_SHOT'):
            page.screenshot(path=f'{os.environ["WM_WORKSHOP_SHOT"]}-{width}.png')
        button('7 mL').tap()
        expect(chart).to_be_visible()
        expect(page.get_by_text('Add the amount in each vial.')).to_be_visible()
        assert read() == before
        button('Try again').tap()
        button('Step back').tap()
        assert read() == before
        button('Measure the extract').tap()
        button('12 mL').tap()
        clue = 'Her sketch shows a hidden door under Garrick’s garden wall.' if width==320 else 'Find the opening under Garrick’s garden wall.'
        expect(page.get_by_role('heading', name='The garden survey sketch')).to_be_visible()
        expect(page.get_by_text(clue)).to_be_visible()
        expect(chart).not_to_be_visible()
        state = read()
        assert state['inventory'] == {**before['inventory'],'gardenSurveySketch':True}, state
        assert state['story'] == {**before['story'],'alchemistWorkshopComplete':True}, state
        assert state['gold'] == before['gold'] and state['xp'] == before['xp']
        expect(button('Find the garden')).to_be_hidden()
        button('Keep exploring').tap()
        shortcut = button('Find the garden')
        expect(shortcut).to_be_visible()
        if os.getenv('WM_WORKSHOP_SHOT'):
            page.screenshot(path=f'{os.environ["WM_WORKSHOP_SHOT"]}-shortcut-{width}.png')
        a, b = shortcut.bounding_box(), button('Read survey sketch').bounding_box()
        assert a['height'] >= 44 and a['y']+a['height'] <= b['y'] and a['x']+a['width'] <= width
        expect(page.locator('#hint')).to_have_text('Tap “Find the garden”.')
        hud = page.locator('#hint').bounding_box()
        for control in (button('↶ Village'), page.locator('.wm-room-fullscreen'), button('♫ Music on')):
            if control.is_visible():
                top = control.bounding_box()
                assert hud['y'] >= top['y'] + top['height'] + 3, (hud,top)
        page.reload()
        expect(shortcut).to_be_visible()
        expect(page.locator('#hint')).to_have_text('Tap “Find the garden”.')
        approach()
        button('Read survey sketch').tap()
        expect(page.get_by_text(clue)).to_be_visible()
        assert read()['inventory'] == state['inventory']
        if width == 393:
            button('Keep exploring').tap()
            shortcut.tap()
        else:
            button('Find Garrick’s garden').tap()
        expect(page).to_have_url(f'{base}/village-2d/')
        expect(page.locator('[data-map-marker="gardenRoots"]')).to_have_attribute('aria-pressed','true')
        expect(page.get_by_label('Current objective')).to_contain_text('Beneath Garrick’s Garden')
        if width==320:expect(page.locator('[data-sister-objective]')).to_have_text('Follow her sketch to Garrick’s garden.')
        expect(page.get_by_label('Current objective')).to_contain_text('Enter beneath the garden')
        expect(page.get_by_role('button',name='Follow road to Beneath Garrick’s Garden')).to_be_visible()
        if os.getenv('WM_GARDEN_MAP_SHOT'):
            page.screenshot(path=f'{os.environ["WM_GARDEN_MAP_SHOT"]}-{width}.png')
        ctx.close()

    # Bookmarked route links cannot reveal a locked target or hijack a revisit.
    for lock in ('before workshop','after garden'):
        ctx=browser.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True)
        page=ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        state={**seed,'story':dict(seed['story']),'inventory':dict(seed['inventory'])}
        if lock=='after garden':
            state['story'].update(alchemistWorkshopComplete=True,gardenRootsComplete=True)
            state['inventory']['gardenSurveySketch']=True
        page.add_init_script(f'''if(!localStorage.getItem('{KEY}')){{
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }}''')
        if lock=='after garden':
            page.goto(f'{base}/alchemist-workshop/')
            expect(page.locator('#hint')).to_have_text('Read the survey sketch at the bench.',timeout=20000)
            expect(page.get_by_role('button',name='Find the garden',exact=True)).to_be_hidden()
        page.goto(f'{base}/village-2d/?route=garden-roots')
        expect(page).to_have_url(f'{base}/village-2d/')
        expect(page.get_by_label('Current objective')).not_to_be_visible()
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).story',KEY)==state['story']
        ctx.close()
    assert not errors, errors
    browser.close()
    print('PASS: at 393 and 320 portrait, actual bench, marked vials, wrong/retry/exit, one prize, survey reload, and Village Map points beneath the garden.')
