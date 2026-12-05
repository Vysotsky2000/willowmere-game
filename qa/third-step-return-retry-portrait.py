"""Reject one clapper return write; verify retry and the one real reward."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
STATE={'started':True,'hp':4,'maxHp':8,'gold':11,'silver':5,'xp':5,
       'inventory':{'riverPerch':True,'searchAldenNote':True,'searchFerrymanNote':True},
       'searchFinds':{'library-lane':True},'skills':{'Swim':4},
       'story':{'firstNightWarningSeen':True,'gardenRootsComplete':True,'riverDiveLearned':True,'thirdStepRecovery':'found','healerRescued':True},
       'villagePosition':{'x':1301,'y':574,'face':'up'}}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    base=os.getenv('WM_THIRD_STEP_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    browser=pw.chromium.launch(**launch)
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            page=ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:(print('HTTP429',r.url,flush=True),os._exit(49)) if r.status==429 else None)
            page.add_init_script(f"""if (!sessionStorage.wmThirdStepSeed) {{
                sessionStorage.wmThirdStepSeed=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(STATE))});
            }}""")
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
            def btn(name): return page.get_by_role('button',name=name,exact=True)
            def save(): return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            page.locator('#character').tap(timeout=25000)
            btn('Willowmere Letters').tap()
            sheet=page.locator('#sheet-content')
            expect(sheet).to_contain_text('3 / 3 filed.')
            expect(sheet).to_contain_text('Field copy')
            btn('The ferryman’s boat').tap()
            expect(sheet).to_contain_text('Look at the margins again.')
            btn('The third river step').tap()
            expect(sheet).to_contain_text('A bell rang below it before the water rose.')
            assert save()['gold']==11
            btn('Keep exploring').tap()
            page.locator('#return-clapper').tap()
            hang=btn('Hang up the clapper')
            expect(hang).to_be_in_viewport()
            assert hang.bounding_box()['height']>=44
            page.evaluate("""k=>{const write=Storage.prototype.setItem;
                Storage.prototype.setItem=function(key,value){
                    if(key===k&&JSON.parse(value).story?.thirdStepRecovery==='returned'){
                        window.qaWriteBlocked=(window.qaWriteBlocked||0)+1;
                        throw new DOMException('Test could not save','QuotaExceededError');
                    }
                    return write.apply(this,arguments);
                };window.qaRestoreWrite=()=>{Storage.prototype.setItem=write;};
            }""",KEY)
            hang.tap()
            assert page.evaluate('window.qaWriteBlocked')==1
            assert save()['story']['thirdStepRecovery']=='found' and save()['gold']==11
            receipt=page.get_by_role('heading',name='The Third Step · Complete',exact=True)
            expect(receipt).not_to_be_visible()
            expect(sheet.get_by_role('status')).to_contain_text('Could not save.')
            expect(hang).to_be_focused()
            page.evaluate('qaRestoreWrite()')
            hang.tap()
            expect(receipt).to_be_visible()
            assert save()['story']['thirdStepRecovery']=='returned' and save()['gold']==15
            btn('Keep exploring').tap()
            page.reload(wait_until='domcontentloaded',timeout=55000)
            expect(page.locator('#dive-button')).to_be_visible(timeout=25000)
            expect(page.locator('#return-clapper')).not_to_be_visible()
            assert save()['gold']==15 and save()['xp']==5 and save()['silver']==5 and save()['inventory']['riverPerch'] and not errors
            print(f'PASS {w}: letter mystery, failed clapper save retry and exactly one reward',flush=True)
    browser.close()
