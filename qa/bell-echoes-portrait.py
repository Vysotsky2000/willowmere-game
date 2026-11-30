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
            expect(p.get_by_role('heading',name='Bell Echo Duel')).to_be_visible()
            expect(face).to_be_hidden()
            p.locator('.be-figure img').evaluate('image=>image.decode()')
            def pair(expected, right=True):
                expr=p.locator('.be-equation').inner_text()
                sign,target=re.search(r'([+−×]) □ = (\d+)',expr).groups()
                assert sign==expected,expr
                target=int(target); keys=p.locator('.be-key').all()
                values=[int(k.inner_text()) for k in keys]
                assert len(values)==4 and all(k.bounding_box()['height']>=44 for k in keys)
                for i,a in enumerate(values):
                    for j,b in enumerate(values):
                        calc={'+':a+b,'−':a-b,'×':a*b}[sign]
                        if i!=j and (calc==target)==right:return keys[i],keys[j]
                raise AssertionError(expr)
            def play(op, right=True):
                first,second=pair(op,right)
                first.tap()
                expect(first).to_have_attribute('aria-pressed','true')
                expect(p.locator('.be-status')).to_have_text('Ring a second bell.')
                second.tap()
            if folder:=os.getenv('WM_BELL_ECHO_SHOTS'):
                p.screenshot(path=Path(folder)/f'{w}.png')
            first,_=pair('+')
            first.tap();first.tap()
            expect(p.locator('.be-equation')).to_contain_text('□ + □')
            play('+',False)
            expect(p.locator('.be-status')).to_contain_text(re.compile(r'Need \d+\.'))
            expect(p.locator('.be-equation')).to_contain_text('□ + □')
            for j,op in enumerate(('+','−','×')):
                play(op)
                if j<2: expect(p.locator('.be-arena')).to_have_attribute('data-phase',str(j+1))
            expect(p.locator('.be-order')).to_have_text('The echo breaks')
            expect(p.locator('.vr-rewards')).to_have_count(0)
            assert save()['xp']==saved['xp'] and save()['gold']==saved['gold']
            button('Face another echo').tap()
            for j in range(3):
                play('+',False)
                if j<2:expect(p.locator('.be-equation')).to_contain_text('□ + □')
            expect(p.locator('.be-order')).to_have_text('The echo wins')
            button('Try again').tap()
            expect(p.locator('.be-guard')).to_have_attribute('aria-label','Your guard: 3 of 3')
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
            print(f'PASS {w}: real bell pairs, undo, wards and guard, loss/retry, unchanged save and journal',flush=True)
    browser.close()
