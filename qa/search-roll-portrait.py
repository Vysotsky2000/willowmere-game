"""Search context and one-time reward, through normal phone input."""
import json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,s,o):
        try:super().copyfile(s,o)
        except (BrokenPipeError,ConnectionResetError):pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as p:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=p.chromium.launch(**launch)
    base=os.getenv('WM_SEARCH_VISUAL_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        seed={'started':True,'hp':4,'maxHp':4,'gold':11,'xp':7,'horrorQuiet':True,'skills':{'Spot':1},
              'story':{'firstNightWarningSeen':True},'villagePosition':{'x':141,'y':513,'face':'up'}}
        page.add_init_script(f"""if(!sessionStorage.wmSearchSeed){{sessionStorage.wmSearchSeed=1;
          localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        find=page.get_by_role('button',name=re.compile('Search Stable lane'))
        dialog=page.get_by_role('dialog',name='Search · Stable lane')
        read=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        def shot(name):
            if out:=os.getenv('WM_SEARCH_VISUAL_SHOTS'):page.screenshot(path=Path(out)/f'{w}-{name}.png')
        def controls(name):
            btn=dialog.get_by_role('button',name=name,exact=True)
            expect(btn).to_be_visible();expect(btn).to_be_in_viewport()
            assert btn.bounding_box()['height']>=44
            return btn
        def start():
            find.tap(timeout=35000);expect(dialog).to_be_visible()
            expect(dialog.locator('.wm-search-clue img')).to_be_visible()
            page.wait_for_function("document.querySelector('.wm-search-clue img').naturalWidth>0")
            expect(dialog.get_by_text('1 · Solve')).to_have_attribute('aria-current','step')
            expect(dialog.get_by_text('Tiny hoofprints stop at a hollow in the straw.')).to_be_visible()
            expect(dialog.locator('.wm-speed-hint')).to_be_hidden()
        def roll(high):
            a,c=map(int,re.findall(r'\d+',dialog.locator('.wm-quick-equation').inner_text()));assert min(a,c)>=6
            page.evaluate('(p)=>{window.qaRandom=Math.random;Math.random=()=>p;}', .98 if high else .001)
            controls(str(a*c)).tap()
            page.evaluate('()=>{Math.random=window.qaRandom;delete window.qaRandom;}')
            expect(dialog.get_by_text('2 · Roll')).to_have_attribute('aria-current','step')
            expect(dialog.get_by_text('You spot something.' if high else 'Nothing found this time.')).to_be_visible()
            assert not read().get('inventory',{}).get('clayPonyWhistle')
            expect(dialog.locator('details p')).not_to_be_visible()
        start();shot('clue');controls('Cancel check').tap();expect(find).to_be_visible()
        start();roll(False);shot('miss');controls('Back to the trail').tap();expect(find).to_be_visible()
        start();roll(True);shot('result');dialog.locator('summary').tap()
        expect(dialog.locator('details p')).to_contain_text('DC 7')
        dialog.locator('summary').tap()
        controls('Check the hiding spot').tap()
        expect(page.get_by_text('Collectible found',exact=True)).to_be_visible()
        assert read()['inventory']['clayPonyWhistle'] and read()['gold']==11 and read()['xp']==7
        shot('found')
        page.get_by_role('button',name='Keep exploring',exact=True).tap()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#world')).to_have_attribute('data-hero','141,513',timeout=20000)
        expect(find).to_have_count(0);assert read()['inventory']['clayPonyWhistle']
        assert not errors,errors;c.close()
        print(f'PASS {w}: illustrated stable clue, larger facts, low/high rolls, details, once-only find, cancel and reload.')
    b.close()
