"""Play repeatable Bellkeeper echo encounters on a disposable mobile save."""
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

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_BELL_ECHO_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
            p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
            s=dict(started=True,gold=18,xp=23,hp=4,story=dict(outfitterQuestComplete=True,cottageVisited=True))
            p.add_init_script(f"""if(!sessionStorage.wmEchoSeed){{
                sessionStorage.wmEchoSeed=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});
            }}""")
            p.goto(base+'/forest-cottage/',wait_until='domcontentloaded',timeout=50000)
            def button(name): return p.get_by_role('button',name=name,exact=True)
            def save(): return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
            face=button('Face a bell echo')
            expect(face).to_be_visible(timeout=45000)
            expect(p.locator('#hint')).to_have_text('Read the journal on the workbench.')
            assert face.bounding_box()['height']>=44
            saved=save()
            face.tap()
            expect(p.get_by_role('heading',name='A bell echo')).to_be_visible()
            expect(face).to_be_hidden()
            p.locator('#portrait').evaluate('image=>image.decode()')
            for j,op in enumerate(('+','−','×','+')):
                text=p.locator('#dialog-text').inner_text()
                a,sign,b=re.search(r'(\d+)\s*([+−×])\s*(\d+)',text).groups()
                assert sign==op,text
                a,b=int(a),int(b)
                answer={'+':a+b,'−':a-b,'×':a*b}[sign]
                correct=button(str(answer))
                if not j:
                    wrong=p.locator('#dialog-actions button').all()
                    next(el for el in wrong[:3] if el.inner_text()!=str(answer)).tap()
                    expect(p.get_by_role('status').filter(has_text='The echo holds. Try again.')).to_be_visible()
                    expect(p.locator('#dialog-text')).to_contain_text(text)
                    if folder:=os.getenv('WM_BELL_ECHO_SHOTS'):
                        p.screenshot(path=Path(folder)/f'{w}.png')
                assert correct.bounding_box()['height']>=44
                correct.tap()
                expect(p.get_by_role('heading',name='The echo fades')).to_be_visible()
                if j<3: button('Face another echo').tap()
            button('Back to the cottage').tap()
            expect(face).to_be_visible()
            assert save()==saved
            # Original quest is still reachable without solving an echo.
            button('Walk there').tap()
            expect(button('Read workbench journal')).to_be_visible(timeout=35000)
            button('Read workbench journal').tap()
            expect(p.get_by_role('heading',name='Ilya’s journal · The last night')).to_be_visible()
            assert save()['story']['cottageJournalRead']
            assert not errors,errors
            print(f'PASS {w}: recurring three math types, wrong retry, no saved changes, real journal path',flush=True)
    browser.close()
