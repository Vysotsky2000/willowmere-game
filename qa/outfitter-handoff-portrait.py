"""The completed Worn Shield guide should lead to Ilya without guessing."""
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
    def log_message(self,*_): pass
    def copyfile(self, source, output):
        try: super().copyfile(source,output)
        except (BrokenPipeError,ConnectionResetError): pass

with ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_OUTFITTER_HANDOFF_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        for completed in (False,True):
            ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce')
            p=ctx.new_page()
            errors=[]
            p.on('pageerror',lambda exc: errors.append(str(exc)))
            state={'started':True,'gold':20,'xp':10,'horrorQuiet':True,'story':dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterDoorOpen','outfitterQuestComplete'),True),'inventory':{'libraryRootMap':True}}
            if completed: state['story']['cottageComplete']=True
            p.add_init_script(f"""if(!sessionStorage.wmHandoffSeed){{sessionStorage.wmHandoffSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});}}""")
            p.goto(base+'/shop/',wait_until='domcontentloaded')
            expect(p).to_have_url(base+'/shop/')
            guide=p.locator('#repair-guide')
            if completed:
                expect(guide).to_be_hidden()
                p.get_by_role('button',name='↶ Village').tap()
                expect(p).to_have_url(base+'/village-2d/')
                expect(p.get_by_label('Current objective')).to_be_hidden()
            else:
                expect(guide).to_be_visible()
                p.reload(wait_until='domcontentloaded')
                expect(guide).to_be_visible()
                assert guide.bounding_box()['height']>=44
                guide.tap()
                expect(p).to_have_url(base+'/village-2d/')
                goal=p.get_by_label('Current objective')
                expect(goal).to_contain_text('Bellkeeper’s Cottage',timeout=15000)
                go=goal.get_by_role('button',name='Follow road to Bellkeeper’s Cottage',exact=True)
                expect(go).to_be_visible()
                if folder:=os.getenv('WM_OUTFITTER_HANDOFF_SHOTS'):
                    p.screenshot(path=Path(folder)/f'{w}-handoff.png')
                go.tap()
                expect(p.locator('#message')).to_contain_text('Following the road to Bellkeeper’s Cottage')
                p.wait_for_function("()=>Number(document.querySelector('#world')?.dataset.route)>0")
            after=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            assert all(after[k]==state[k] for k in ('story','inventory','gold','xp')),after
            assert not errors,errors
            print(f'PASS {w}px legacy Torren handoff, cottage complete={completed}')
            ctx.close()
    browser.close()
