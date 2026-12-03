"""Follow the optional compass memory in the shop with new and legacy discovery flags."""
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
    def copyfile(self,source,out):
        try: super().copyfile(source,out)
        except (ConnectionResetError,BrokenPipeError): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_SISTER_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h,repaired in ((393,852,False),(320,680,True)):
        with browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce') as context:
            page=context.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            earned=dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete','shopDoorOpen'),True)
            if repaired:
                earned.update(outfitterQuest='done',outfitterStage=2,outfitterQuestComplete=True)
            else:
                earned.update(forgeRescue='free')
            seed={'started':True,'gold':31,'xp':16,'hp':5,'horrorQuiet':True,'className':'Fighter','story':earned,
                  'inventory':{'riverPerch':True,'libraryRootMap':True},'villagePosition':{'x':602,'y':803,'face':'down'}}
            if repaired:
                earned['sisterCompass']=True
                seed['inventory']['sisterCompass']=True
            page.add_init_script(f"""if(!sessionStorage.sisterQa){{sessionStorage.sisterQa=1;
             localStorage.setItem('willowmere-selected-character-v1','1');
             localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
            page.goto(base+'/shop/',wait_until='domcontentloaded',timeout=65000)
            def button(name):return page.get_by_role('button',name=name,exact=True)
            def saved():return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            def shot(name):
                if d:=os.getenv('WM_SISTER_SHOTS'):
                    page.screenshot(path=Path(d)/f'{w}-{name}.png')
            compass=button('Broken compass · Optional')
            expect(compass).to_be_visible()
            assert saved()==seed
            compass.tap()
            if not repaired:
                expect(button('Hold the compass')).to_be_visible(timeout=24000)
                expect(page.locator('#speech')).to_contain_text('I found this under my bench.')
                button('Close').tap()
                assert 'sisterCompass' not in saved()['story']
                compass.tap()
                button('Hold the compass').tap()
            expect(page.locator('#speech')).to_contain_text('You gave this compass to a girl')
            picture=page.locator('.sister-picture img').first
            expect(picture).to_have_attribute('alt','You place a brass compass in a girl’s hand. Sunlight hides her face.')
            page.wait_for_function("document.querySelector('.sister-picture img')?.naturalWidth>0")
            expect(picture).to_be_in_viewport()
            shot('memory')
            button('Listen to the whisper').tap()
            expect(page.locator('#speech')).to_have_text('“May I hold one thing you love?”')
            button('Close').tap()
            assert 'compassMemoryTaken' not in saved()['story']
            page.reload(wait_until='domcontentloaded')
            compass.tap()
            button('Listen to the whisper').tap()
            button('Stay with the memory').tap()
            expect(page.locator('#speech')).to_contain_text('I’ll keep that.')
            page.wait_for_function("document.querySelector('.sister-picture img')?.naturalWidth>0")
            shot('spirit')
            assert saved()['story']=={**earned,'sisterCompass':True,'compassMemoryTaken':True}
            assert saved()['inventory']=={**seed['inventory'],'sisterCompass':True}
            for key in ('gold','xp','hp'):
                assert saved()[key]==seed[key]
            button('Back to Torren').tap()
            button('Look at the broken compass · Optional').tap()
            expect(page.locator('#speech')).to_have_text('The compass is here. The memory is gone.')
            expect(button('Listen to the whisper')).to_have_count(0)
            page.reload(wait_until='domcontentloaded')
            expect(compass).to_be_hidden()
            assert saved()['story']['compassMemoryTaken']
            assert not errors,errors
            print(f'PASS {w}: optional memory, cancel/reload, legacy={repaired}, one-time loss, unchanged rewards',flush=True)
    browser.close()
