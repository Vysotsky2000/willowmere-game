"""Wrong fishing bubbles explain a slip without pausing the round."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
STATE={'started':True,'story':{'firstNightWarningSeen':True},'inventory':{'lockpickTools':False,'riverPerch':True,'riverBoot':True,'riverPearl':True},
       'villagePosition':{'x':1301,'y':574,'face':'up'}}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    base=os.getenv('WM_FISH_SLIP_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    browser=pw.chromium.launch(**launch)
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            page=ctx.new_page()
            page.clock.install()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:os._exit(49) if r.status==429 else None)
            page.add_init_script(f"""if (!sessionStorage.wmFishSlipSeed) {{
                sessionStorage.wmFishSlipSeed=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(STATE))});
            }}""")
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
            fish=page.get_by_role('button',name='Fish from the riverbank',exact=True)
            fish.tap(timeout=25000)
            scene=page.locator('.fish-scene')
            expect(scene).to_have_attribute('data-stage','water')
            cue=scene.locator('.fish-slip')
            heading=scene.get_by_role('heading')
            expect(heading).to_have_text('Pop multiples of 4.')
            def answers(table):
                return [(int(b.get_attribute('value')),b) for b in scene.locator('.fish-bubble').all()]
            n,wrong=next((n,b) for n,b in answers(4) if n%4)
            wrong.tap()
            expect(cue).to_have_text('Not a multiple of 4.')
            expect(scene).to_have_attribute('data-stage','water')
            expect(heading).to_have_text('Pop multiples of 4.')
            expect(wrong).to_be_disabled()
            assert cue.bounding_box()['y']+cue.bounding_box()['height']<min(
                b.bounding_box()['y'] for _,b in answers(4) if b.is_visible())
            if out:=os.getenv('WM_FISH_SLIP_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-slip.png')
            page.clock.run_for(1800)
            expect(cue).to_be_empty()
            for table in (4,6,7):
                expect(heading).to_have_text(f'Pop multiples of {table}.')
                # Identify from visible values, not answer state.
                correct=[n for n,b in answers(table) if n%table==0]
                if table==7:page.evaluate('Math.random=()=>0.5')
                for value in correct:scene.locator(f'.fish-bubble[value="{value}"]').tap()
                expect(cue).to_be_empty()
            expect(scene).to_have_attribute('data-stage','done',timeout=10000)
            expect(scene.locator('.fish-detail')).to_have_text('Rolled 11 · Perch in your bag: 2')
            bag=page.evaluate('WillowmereProfiles.readSlot(1).inventory')
            scene.get_by_role('button',name='Cast again').tap()
            expect(scene).to_have_attribute('data-stage','water')
            expect(cue).to_be_empty()
            for table in (4,6,7):
                expect(heading).to_have_text(f'Pop multiples of {table}.')
                if table==7:page.evaluate('Math.random=()=>'+('0' if w==393 else '0.99'))
                for n,b in answers(table):
                    if n%table==0:b.tap()
            expect(scene).to_have_attribute('data-stage','done',timeout=10000)
            expect(heading).to_have_text('A waterlogged boot!' if w==393 else 'A river pearl!')
            expect(scene.locator('.fish-detail')).to_have_text(
                ('Rolled 1' if w==393 else 'Rolled 20')+' · Already in Pack → Finds')
            assert page.evaluate('WillowmereProfiles.readSlot(1).inventory')==bag
            scene.get_by_role('button',name='Cast again').tap()
            expect(scene).to_have_attribute('data-stage','water')
            page.get_by_role('button',name='Put down the rod').tap()
            expect(scene).to_be_hidden()
            expect(fish).to_be_visible()
            page.reload(wait_until='domcontentloaded')
            expect(fish).to_be_visible(timeout=25000)
            assert page.evaluate('WillowmereProfiles.readSlot(1).inventory')==bag
            assert not errors,errors
            print(f'PASS {w}: wrong-bubble hint clears; waves, catch, recast and put down rod still work.',flush=True)
    browser.close()
