"""Beat the Old Mill duel through its real doorway; retry a rejected save."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FLAGS = ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete',
         'cottageComplete','alchemistWorkshopComplete','gardenRootsComplete')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, base, size):
    width, height = size
    with browser.new_context(viewport=dict(width=width,height=height), is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        save = dict(started=True,hp=4,maxHp=4,gold=11,xp=17,story=dict.fromkeys(FLAGS,True),
                    inventory={'millRootToken':True,'gardenSurveySketch':True},
                    villagePosition=dict(x=1472,y=646,face='up'))
        page.add_init_script(f"""if(!sessionStorage.millRetryFixture){{
          sessionStorage.millRetryFixture=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
        }}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
        button = lambda name: page.get_by_role('button',name=name,exact=True)
        button('Inspect the Old Mill').tap(timeout=45000)
        button('Take the stairs under the waterwheel').tap()
        expect(page).to_have_url(base+'/sluice-warden/')
        read = lambda: page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
        before = read()
        button('Begin the duel').tap()
        for phase in (1,2):
            for hit in range(4):
                if phase==2 and hit==3:
                    page.evaluate("""key=>{const set=Storage.prototype.setItem;
                      window.restoreMillWrite=()=>Storage.prototype.setItem=set;
                      Storage.prototype.setItem=function(k,v){
                        if(this===localStorage&&k===key)throw new DOMException('Test quota','QuotaExceededError');
                        return set.call(this,k,v);
                      };}""",KEY)
                prompt = page.locator('#equations button').first
                a,b = map(int,prompt.inner_text().split('×'))
                prompt.tap()
                button(str(a*b)).tap()
            if phase==1:
                button('Begin phase two').tap()
        status=page.locator('#duel-status')
        expect(status).to_have_text('Duel complete · Rewards not saved.')
        expect(page.get_by_role('list',name='New rewards')).to_have_count(0)
        expect(page.locator('#mill-payoff')).to_be_hidden()
        assert read()==before
        if os.getenv('WM_MILL_SHOW_OLD_BUG'):
            assert not button('Retry save').count()
            expect(button('Return to the Old Mill')).to_be_in_viewport()
            print(f'REPRO {width}: all eight matches won, no path to retry a rejected win save.',flush=True)
            return
        retry=button('Retry save')
        expect(retry).to_be_focused()
        expect(retry).to_be_in_viewport()
        assert retry.bounding_box()['height']>=44
        retry.tap()
        expect(status).to_have_text('Duel complete · Rewards not saved.')
        assert read()==before
        page.evaluate('()=>window.restoreMillWrite()')
        retry.tap()
        expect(status).to_have_text('Chapter complete · The watergate opens')
        expect(page.get_by_role('list',name='New rewards')).to_contain_text('Sluice seal')
        done=read()
        assert done['story']=={**before['story'],'sluiceWardenDefeated':True}
        assert done['inventory']=={**before['inventory'],'sluiceSeal':True}
        assert done['sixWinStreak']['victories']==1
        assert all(done[k]==before[k] for k in ('gold','xp','hp'))
        page.reload(wait_until='domcontentloaded')
        expect(button('Begin practice duel')).to_be_visible(timeout=30000)
        assert not retry.count() and read()==done
        assert not errors,errors
    print(f'PASS {width}×{height}: real mill entrance, repeated rejected save, one win and seal after retry.',flush=True)


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    options={'executable_path':os.getenv('WM_CHROME')}
    if trust:=os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**options)
    base=os.getenv('WM_MILL_RETRY_ORIGIN',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for size in ((393,852),(320,680)):
        check(browser,base,size)
    browser.close()
