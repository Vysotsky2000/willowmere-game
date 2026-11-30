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
        seed['alchemistWorkshopPosition']={'x':518,'y':615,'face':'up'}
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
        # Place a disposable hero beside the real workbench. All puzzle input is touch.
        expect(page.locator('#scene')).to_have_attribute('data-room','workshop',timeout=20000)
        bench=page.get_by_role('button',name='Measure the extract',exact=True)
        expect(bench).to_be_visible(timeout=15000)
        expect(page.locator('#find-garden')).to_be_hidden()
        bench.tap()
        chart=page.locator('#vial-chart')
        expect(chart).to_be_visible()
        expect(chart.locator('.vial-unit')).to_have_count(3)
        for vial in chart.locator('.vial-unit').all():
            expect(vial.locator('.vial-tick')).to_have_count(4)
        expect(page.get_by_text('How many mL in all?')).to_be_visible()
        before=read()
        def progress():
            state=read()
            return {k:state.get(k) for k in ('story','inventory','gold','xp')}
        progress_before=progress()
        for label in ('7 mL','12 mL','16 mL','24 mL'):
            assert button(label).bounding_box()['height'] >= 44
        if prefix:=os.getenv('WM_WORKSHOP_SHOT'):
            page.screenshot(path=f'{prefix}-{width}.png')
        button('7 mL').tap()
        expect(page.locator('#description')).to_have_text('Try again. Add the three vials.')
        assert progress()==progress_before
        button('Close').tap()
        expect(page.locator('#discovery')).to_be_hidden()
        bench.tap()
        button('12 mL').tap()
        expect(chart).to_be_hidden()
        after=progress()
        assert after=={**progress_before,'story':{**before['story'],'alchemistBenchMeasured':True}},after
        expect(page.locator('#find-garden')).to_be_hidden()
        page.reload()
        expect(page.locator('#scene')).to_have_attribute('data-room','workshop',timeout=15000)
        assert progress()==after
        button('Inspect the bench').tap()
        picture=page.locator('#discovery #detail')
        expect(picture).to_be_visible()
        assert picture.evaluate('(img)=>img.decode().then(()=>img.naturalWidth)')>0
        expect(page.locator('#description')).to_have_text('Twelve millilitres of blue extract.')
        assert progress()==after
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
            expect(page.locator('#scene')).to_have_attribute('data-room','workshop',timeout=15000)
            expect(page.locator('#find-garden')).to_be_visible(timeout=15000)
        page.goto(f'{base}/village-2d/?route=garden-roots')
        expect(page).to_have_url(f'{base}/village-2d/')
        expect(page.get_by_label('Current objective')).not_to_be_visible()
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).story',KEY)==state['story']
        ctx.close()
    assert not errors, errors
    browser.close()
    print('PASS: at 393 and 320 portrait, actual bench, marked vials, wrong/retry/exit, independent completion, reload and preserved garden route gates.')
