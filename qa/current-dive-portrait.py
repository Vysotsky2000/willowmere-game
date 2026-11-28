"""Native current Dive, ranked entry and real village quest handoffs."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,source,out):
        try:super().copyfile(source,out)
        except (BrokenPipeError,ConnectionResetError):pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=pw.chromium.launch(**opts)
    base=os.getenv('WM_CURRENT_DIVE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        context=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce' if w==320 else 'no-preference')
        page=context.new_page();page.clock.install();errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        seed={'started':True,'hp':4,'maxHp':8,'gold':11,'silver':5,'copper':5,'xp':5,'inventory':{'riverPerch':True},'skills':{'Swim':4},
              'story':{'firstNightWarningSeen':True,'gardenRootsComplete':True,'healerRescued':True,'tavernVisited':True},
              'tavernPosition':{'x':646,'y':515},
              'villagePosition':{'x':1301,'y':574,'face':'up'}}
        page.add_init_script(f"""if(!sessionStorage.diveQaSeed){{sessionStorage.diveQaSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}
          Object.defineProperty(document,'hidden',{{get:()=>window.__diveHidden===true}});
          window.siltPaints=0;const clear=CanvasRenderingContext2D.prototype.clearRect;
          CanvasRenderingContext2D.prototype.clearRect=function(...a){{if(this.canvas.matches('.wm-dive-silt'))window.siltPaints++;return clear.apply(this,a);}};
          window.setDiveHidden=value=>{{window.__diveHidden=value;document.dispatchEvent(new Event('visibilitychange'));}};""")
        panel=page.get_by_role('dialog',name='Under the river')
        key=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        dive_button=page.locator('#dive-button')
        def tap(name,within=None):
            (within or page).get_by_role('button',name=name,exact=True).tap(timeout=10000)
        def phase(value):
            expect(panel).to_have_attribute('data-phase',value,timeout=5000)
        def shot(name):
            if out:=os.getenv('WM_CURRENT_DIVE_SHOTS'):
                page.wait_for_timeout(240);page.screenshot(path=Path(out)/f'{w}-{name}.png')
        def open_dive(skip=True):
            dive_button.tap(timeout=20000)
            cut=page.get_by_role('dialog',name='Tucked river entry')
            expect(cut).to_be_visible()
            if skip:tap('Skip',cut)
            expect(cut).to_be_hidden()
            expect(panel).to_be_visible()
        def answer(correct=True,delay=0):
            if delay:page.clock.fast_forward(delay)
            question=panel.locator('.wm-dive-question').inner_text()
            a,op,c=question.split();a,c=int(a),int(c)
            n={'×':a*c,'+':a+c,'−':a-c}[op]
            if op=='×':assert min(a,c)>=6,question
            for button in panel.locator('[data-dive-answer]').all():
                if (int(button.inner_text())==n)==correct:
                    box=button.bounding_box()
                    assert box['height']>=44 and box['y']+box['height']<=h
                    button.tap();return
            raise AssertionError(question)
        def bed(fast=True):
            for _ in range(4 if fast else 5):answer(delay=0 if fast else 3950)
            phase('bed')
        def rise(fast=True):
            tap('Swim up',panel);phase('ascent')
            for _ in range(2 if fast else 3):answer(delay=0 if fast else 3950)
            phase('surfaced');expect(panel).to_be_hidden(timeout=5000)
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        cave=page.get_by_role('button',name=re.compile('Cave · Follow the lantern glint'))
        expect(cave).to_have_count(0)
        open_dive(skip=False);phase('practice');shot('practice')
        expect(panel).to_have_attribute('data-breath','36')
        page.clock.run_for(100)
        initial=page.evaluate('siltPaints')
        assert initial>0, initial
        page.clock.run_for(600)
        later=page.evaluate('siltPaints')-initial
        if w==320:
            assert later==0, ('reduced motion repainted unchanged silt',later)
            page.set_viewport_size({'width':320,'height':682})
            page.clock.run_for(90)
            assert page.evaluate('siltPaints')>initial
        else:
            assert 9<=later<=22, ('animated particles should advance at about 30fps',later)
        page.clock.fast_forward(40000);expect(panel).to_have_attribute('data-breath','36')
        expect(panel.get_by_text('Deep water · optional',exact=True)).to_have_count(0)
        tap('Ferryman’s marker',panel);tap('Look for the clapper')
        tap('Back to Dive');cut=page.get_by_role('dialog',name='Tucked river entry');tap('Skip',cut)
        phase('practice');answer();phase('descent')
        before=panel.get_attribute('data-breath');prompt=panel.locator('.wm-dive-question').inner_text()
        page.evaluate('setDiveHidden(true)');page.clock.fast_forward(40000)
        assert panel.get_attribute('data-breath')==before
        assert panel.locator('.wm-dive-question').inner_text()==prompt
        page.evaluate('setDiveHidden(false)');page.clock.run_for(90)
        bed(fast=False);rise(fast=False)
        expect(page.get_by_role('heading',name='Dive learned!')).to_be_visible()
        tap('Keep exploring');assert key()['story']['riverDiveLearned']
        expect(cave).to_be_visible()
        cave.tap()
        expect(page.get_by_role('heading',name='Reedglass Reach')).to_be_visible()
        tap('↑ Surface')
        expect(dive_button).to_be_visible()
        expect(page.locator('#world')).to_have_attribute('data-hero','1301,574')
        open_dive();phase('descent')
        answer(False);expect(panel.get_by_text('The current pulls you back.')).to_be_visible()
        page.clock.fast_forward(40000);phase('drowned')
        tap('Try again',panel);phase('descent');bed();tap('Lift the clapper',panel)
        expect(panel.get_by_text('Take a clam, or swim up.',exact=True)).to_be_visible()
        expect(panel.get_by_role('button',name='Gather a river clam')).to_be_focused()
        tap('Swim up',panel);phase('ascent')
        expect(panel.get_by_text('Answer to swim up with your finds.',exact=True)).to_be_visible()
        tap('Quit & lose finds',panel)
        expect(panel).to_be_hidden()
        assert key()['story']['thirdStepRecovery']=='looking'
        assert key()['gold']==11 and key()['hp']==4
        open_dive();answer();answer();expect(panel.get_by_text('Glide!',exact=True)).to_be_visible()
        answer();answer();phase('bed');shot('bed')
        expect(panel.locator('.wm-dive-beat')).to_have_text('Lift the clapper.')
        tap('Lift the clapper',panel);tap('Gather a river clam',panel)
        expect(panel.get_by_text('Swim up with your finds.',exact=True)).to_be_visible()
        expect(panel.get_by_role('button',name='Swim up')).to_be_focused()
        tap('Swim up',panel);phase('ascent');shot('ascent');answer();answer();phase('surfaced');shot('surface')
        expect(panel).to_be_hidden(timeout=5000)
        assert key()['story']['thirdStepRecovery']=='found'
        expect(page.get_by_role('button',name='Hang up the clapper')).to_be_visible()
        tap('Hang up the clapper');assert key()['story']['thirdStepRecovery']=='returned'
        assert key()['gold']==15 and key()['xp']==5 and key()['hp']==4
        tap('Keep exploring')
        page.reload(wait_until='domcontentloaded')
        open_dive();expect(panel.get_by_text('Ferryman’s marker',exact=True)).to_have_count(0)
        tap('Deep water · optional',panel)
        tap('Face the river wraith')
        for expected in ('×','−'):
            a,op,n=page.locator('.wraith-prompt b').inner_text().split()
            a,n=int(a),int(n)
            assert op==expected and (min(a,n)>=6 if op=='×' else a%10<n%10)
            page.locator('.wraith-answers').get_by_role('button',name=str(a*n if op=='×' else a-n),exact=True).tap()
        expect(page.get_by_role('heading',name='The wraith retreats')).to_be_visible()
        tap('Keep exploring')
        assert key()['gold']==15 and key()['inventory']['riverPerch']
        assert key()['inventory']['riverClam']==1
        page.goto(base+'/tavern/',wait_until='domcontentloaded')
        page.locator('#interact').tap(timeout=18000)
        tap('Mara’s counter')
        counter=page.locator('#mara-counter')
        if not counter.is_visible():tap('Mara’s counter')
        def trade(action):counter.locator(f'[data-do="{action}"]').tap()
        trade('tab-Cook');trade('cook-stew')
        for _ in range(4):trade('add-1')
        for _ in range(5):trade('add-0')
        trade('confirm')
        expect(counter.locator('[data-do=eat-stew]')).to_be_visible()
        saved=key()
        assert not saved['inventory'].get('riverClam') and saved['maraCounter']['servings']['stew']==1
        page.reload(wait_until='domcontentloaded')
        saved=key()
        assert not saved['inventory'].get('riverClam') and saved['maraCounter']['servings']['stew']==1
        low={**seed,'skills':{'Swim':0},'story':{'firstNightWarningSeen':True}}
        page.emulate_media(reduced_motion='reduce')
        page.add_init_script(f"""if(location.search==='?dive-low')
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(low))});""")
        page.goto(base+'/village-2d/?dive-low',wait_until='domcontentloaded')
        dive_button.tap(timeout=20000)
        cut=page.get_by_role('dialog',name='Step into the river')
        expect(cut).to_be_visible()
        tap('Skip',cut)
        phase('practice');tap('Surface now',panel);expect(panel).to_be_hidden()
        assert not key()['story'].get('riverDiveLearned')
        assert not errors,errors
        context.close()
        print(f'PASS {w} real Dive entry/skip, hidden air, slow/quick, safe retry, clapper once, cave gate, Wraith, clam to Mara with one stew after reload.',flush=True)
    b.close()
