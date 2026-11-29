"""Touch the actual surface Swim flow; preserve underwater and fishing entries."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def copyfile(self,source,out):
        try: super().copyfile(source,out)
        except (BrokenPipeError,ConnectionResetError): pass

def tap_answer(panel,correct=True):
    a,b,*c=map(int,re.findall(r'\d+',panel.locator('[data-swim-prompt]').inner_text()))
    assert a>=6 and b>=6, (a,b,c)
    answer=a*b-(c[0] if c else 0)
    buttons=panel.locator('[data-swim-answer]')
    for button in buttons.all():
        if (int(button.inner_text())==answer)==correct:
            assert button.bounding_box()['height']>=44
            button.tap()
            return
    raise AssertionError('Missing answer')

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as http,sync_playwright() as pw:
    Thread(target=http.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_SURFACE_SWIM_URL',f'http://127.0.0.1:{http.server_port}').rstrip('/')
    for width,height in ((393,852),(320,680)):
        ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
        page=ctx.new_page()
        page.clock.install()
        # Headless Chromium leaves both tabs visible. Inject the browser API’s
        # visibility state so the production listener and timer run normally.
        page.add_init_script("""Object.defineProperty(document,'hidden',{get:()=>window.__swimHidden===true});
          window.setSwimHidden=value=>{window.__swimHidden=value;document.dispatchEvent(new Event('visibilitychange'));};""")
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:os._exit(49) if r.status==429 else None)
        seed={'started':True,'story':{'riverDiveLearned':True,'firstNightWarningSeen':True},'inventory':{'riverPerch':True},'hp':4,'maxHp':4,
              'gold':11,'xp':6,'horrorQuiet':True,'villagePosition':{'x':1270,'y':591,'face':'up'}}
        page.add_init_script(f"""if(!sessionStorage.wmSwimSeed){{sessionStorage.wmSwimSeed=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        swim=page.get_by_role('button',name='Swim under bridge',exact=True)
        fish=page.get_by_role('button',name='Fish from the riverbank',exact=True)
        panel=page.get_by_role('dialog',name='Swim downstream')
        def shot(phase):
            if folder:=os.getenv('WM_SURFACE_SWIM_SHOTS'):
                page.wait_for_timeout(250)
                page.screenshot(path=Path(folder)/f'{width}-{phase}.png')
        def save(): return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        def load_bank(tag,save_data):
            page.add_init_script(f"""if(location.search===
              '?swim-qa={tag}') localStorage.setItem('{KEY}',{json.dumps(json.dumps(save_data))});""")
            page.goto(base+'/village-2d/?swim-qa='+tag,wait_until='domcontentloaded')
        swim.tap(timeout=30000)
        expect(panel).to_have_attribute('data-phase','practice')
        expect(panel.get_by_text('Try one stroke.')).to_be_visible()
        expect(panel.locator('[data-swim-prompt]')).to_have_text('6 × 7')
        shot('start')
        panel.get_by_role('button',name='Untimed: Off').tap()
        expect(panel.get_by_role('button',name='Untimed: On')).to_have_attribute('aria-pressed','true')
        tap_answer(panel)
        assert panel.locator('[data-swim-clock]').inner_text()=='Untimed'
        for _ in range(3):tap_answer(panel,False)
        expect(panel).to_have_attribute('data-phase','returned')
        assert save()['gold']==11 and save()['xp']==6
        panel.get_by_role('button',name='Try again').tap()
        expect(panel.locator('.wm-swim-feedback')).to_be_empty()
        tap_answer(panel);shot('stroke')
        panel.get_by_role('button',name='Back to bank').tap()
        expect(panel).to_be_hidden()
        expect(swim).to_be_visible()
        assert save()['inventory']==seed['inventory'] and save()['hp']==4 and save()['story']==seed['story']
        # Timing is a browser preference, not a change to the hero save.
        page.reload(wait_until='domcontentloaded')
        swim.tap(timeout=30000)
        timing=panel.get_by_role('button',name='Untimed: On',exact=True)
        expect(timing).to_have_attribute('aria-pressed','true')
        timing.tap()
        expect(panel.get_by_role('button',name='Untimed: Off',exact=True)).to_have_attribute('aria-pressed','false')
        panel.get_by_role('button',name='Back to bank').tap()
        swim.tap()
        expect(panel.get_by_role('button',name='Untimed: Off',exact=True)).to_have_attribute('aria-pressed','false')
        tap_answer(panel)
        clock=panel.locator('[data-swim-clock]')
        before=clock.inner_text()
        page.evaluate('setSwimHidden(true)')
        page.clock.fast_forward(18000)
        assert clock.inner_text()==before, (before,clock.inner_text())
        page.evaluate('setSwimHidden(false)')
        page.clock.run_for(90)
        page.clock.fast_forward(2400)
        assert int(clock.inner_text().split()[0]) < int(before.split()[0])
        panel.locator('[data-swim-answer]').first.focus()
        page.keyboard.press('Tab')
        expect(panel.locator('[data-swim-answer]').nth(1)).to_be_focused()
        for _ in range(2):
            page.clock.fast_forward(16000)
            expect(panel.locator('[data-swim-answer]').nth(1)).to_be_focused()
        page.clock.fast_forward(16000)
        expect(panel).to_have_attribute('data-phase','returned')
        expect(panel.get_by_role('button',name='Try again')).to_be_focused()
        expect(panel.locator('.wm-swim-feedback')).to_be_empty()
        shot('keyboard-retry')
        assert save()['gold']==11 and save()['xp']==6 and save()['hp']==4
        page.keyboard.press('Enter')
        expect(panel).to_have_attribute('data-phase','cross')
        expect(panel.locator('[data-swim-answer]').first).to_be_focused()
        for i in range(5):
            question=panel.locator('[data-swim-prompt]').inner_text()
            if i==3: assert '−' in question
            page.clock.fast_forward(7500 if '−' in question else 5600)
            tap_answer(panel)
            if i<4:
                expect(panel.get_by_text('Keep going',exact=True)).to_be_visible()
                assert abs(float(panel.evaluate("p=>p.style.getPropertyValue('--swim-progress')"))-(i+1)*.2)<.005
        expect(panel).to_have_attribute('data-phase','landed')
        expect(panel).to_be_hidden(timeout=12000)
        expect(page.locator('#note')).to_contain_text('downstream bank',timeout=30000)
        assert save()['gold']==15 and save()['xp']==10
        load_bank("surface",seed)
        expect(swim).to_be_visible(timeout=30000)
        page.locator('#village-map').tap()
        page.get_by_role('button',name='Find fishing spot',exact=True).tap()
        fish.tap(timeout=20000)
        expect(page.locator('.fish-scene')).to_be_visible()
        page.locator('#sheet-close').tap()
        swim.tap();tap_answer(panel)
        for _ in range(4):tap_answer(panel)
        expect(panel).to_have_attribute('data-phase','landed')
        shot('landing')
        expect(panel).to_be_hidden()
        expect(page.locator('#note')).to_contain_text('downstream bank',timeout=30000)
        new=save()
        assert new['gold']==15 and new['xp']==10 and new['hp']==4,new
        assert {k:v for k,v in new['inventory'].items() if v}==seed['inventory'],new
        assert all(new['story'].get(k)==v for k,v in seed['story'].items()),new
        new['villagePosition']={'x':1301,'y':574,'face':'up'}
        load_bank("dive",new)
        page.locator('#dive-button').tap(timeout=20000)
        expect(page.get_by_role('dialog',name='Under the river')).to_be_visible()
        page.get_by_role('button',name='Surface now').tap()
        assert save()['story']['riverDiveLearned']
        assert not errors,errors
        ctx.close()
        print(f'PASS {width}: practice, hidden clock, timeout keyboard focus, timing, slower and faster crossings, safe retries, one reward, actual Fish and Dive.')
    browser.close()
