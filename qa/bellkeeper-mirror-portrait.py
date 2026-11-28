"""Verify the actual Bellkeeper reveal and later room route on disposable saves."""
import json
import os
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
    base=os.getenv('WM_MIRROR_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True) as ctx:
            p=ctx.new_page()
            errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
            s=dict(started=True,hp=4,gold=17,xp=23,story=dict(outfitterQuestComplete=True,cottageVisited=True,
                   cottageJournalRead=True,cottageClockSet=True),cottagePosition=dict(x=666,y=489))
            p.add_init_script(f"""if(!sessionStorage.wmMirrorSeed){{
                sessionStorage.wmMirrorSeed='1';
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});
            }}""")
            p.goto(base+'/forest-cottage/',wait_until='domcontentloaded',timeout=50000)
            def btn(name): return p.get_by_role('button',name=name,exact=True)
            def save(): return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
            p.get_by_role('button',name='Lift the mirror cloth',exact=True).tap()
            expect(p.get_by_role('heading',name='A face in the dark glass')).to_be_visible()
            expect(p.locator('.mirror-view')).to_be_in_viewport()
            expect(p.locator('#portrait')).to_be_hidden()
            expect(p.locator('.mirror-name-gap')).to_have_text('…')
            expect(p.locator('.mirror-name-gap')).to_be_visible()
            expect(p.locator('#dialog-text')).to_have_text('The shadow in the blue bell took my name.')
            assert p.locator('.mirror-glass').evaluate("el=>getComputedStyle(el).backgroundImage.includes('bellmaker-portrait-v1.svg')")
            dialog=p.locator('.dialog')
            assert dialog.evaluate('(el)=>el.scrollHeight===el.clientHeight')
            p.wait_for_timeout(1000)
            if folder:=os.getenv('WM_MIRROR_SHOTS'):
                p.screenshot(path=Path(folder)/f'{w}-mirror.png')
            assert save()['story']['cottageMirrorHeard']
            assert save()['gold']==17 and save()['hp']==4 and save()['xp']==23
            btn('Читать по-русски').tap()
            expect(p.locator('#dialog-text')).to_contain_text('Тень в синем колокольчике')
            btn('Read in English').tap()
            btn('What is the missing note?').tap()
            expect(p.get_by_role('heading',name='Ilya · The lost note')).to_be_visible()
            expect(p.locator('.mirror-view')).to_be_visible()
            btn('Step away').tap()
            expect(p.locator('#dialog-shade')).to_be_hidden()
            btn('Lift the mirror cloth').tap()
            btn('Go to the blue handbell').tap()
            expect(btn('Examine the blue handbell')).to_be_visible(timeout=22000)
            expect(p.locator('#dialog-shade')).to_be_hidden()
            btn('Examine the blue handbell').tap()
            expect(p.get_by_role('heading',name='The missing twelfth note')).to_be_visible()
            expect(p.locator('.mirror-view')).to_be_hidden()
            assert not errors,errors
            print(f'PASS {w}: photographed reflection in frame, Russian, step away, saved reveal, real blue handbell route',flush=True)
    browser.close()
