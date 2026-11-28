"""Use the real shop with an existing rescued or repaired hero and follow the sister lead."""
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
            page.add_init_script(f"""if(!sessionStorage.sisterQa){{sessionStorage.sisterQa=1;
             localStorage.setItem('willowmere-selected-character-v1','1');
             localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
            page.goto(base+'/shop/',wait_until='domcontentloaded',timeout=65000)
            def button(name):return page.get_by_role('button',name=name,exact=True)
            def saved():return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            def shot(name):
                if d:=os.getenv('WM_SISTER_SHOTS'):
                    page.screenshot(path=Path(d)/f'{w}-{name}.png')
            def talk():
                button('Torren found something').tap(timeout=24000)
                expect(button('Turn over the compass')).to_be_visible(timeout=24000)
            expect(button('Torren found something')).to_be_visible()
            assert saved()==seed
            talk(); expect(page.locator('#speech')).to_have_text('She said her brother would come.')
            picture=page.locator('.sister-picture img')
            page.wait_for_function("document.querySelector('.sister-picture img')?.naturalWidth>0")
            shot('compass')
            button('Turn over the compass').tap()
            expect(page.locator('.sister-picture figcaption')).to_have_text('To my sister')
            page.wait_for_function("document.querySelector('.sister-picture img')?.naturalWidth>0")
            shot('engraving')
            button('Close').tap()
            assert 'sisterCompass' not in saved()['story']
            talk();button('Turn over the compass').tap();button('Remember the compass').tap()
            expect(page.locator('#speech')).to_contain_text('her face is gone')
            page.wait_for_function("document.querySelector('.sister-picture img')?.naturalWidth>0")
            expect(picture).to_be_in_viewport()
            shot('memory')
            result=saved()
            assert result['story']=={**earned,'sisterCompass':True},result['story']
            assert result['inventory']=={**seed['inventory'],'sisterCompass':True}
            for key in ('gold','xp','hp'):
                assert result[key]==seed[key]
            page.reload(wait_until='domcontentloaded')
            expect(button('Torren found something')).to_be_hidden()
            if repaired:
                button('Find your sister. Ask Ilya where she went.').tap()
                page.wait_for_url('**/village-2d/')
                goal=page.get_by_label('Current objective')
                expect(goal.locator('[data-sister-objective]')).to_have_text('Find your sister. Ask Ilya where she went.',timeout=17000)
                expect(goal.get_by_role('button',name='Follow road to Bellkeeper’s Cottage',exact=True)).to_be_visible()
                shot('map')
            else:
                expect(page.locator('#repair-guide')).to_have_text('Talk to Torren.')
                button('Talk to Torren.').tap()
                skip=button('Skip')
                expect(skip.or_(button('Can I help repair something?')).first).to_be_visible(timeout=20000)
                if skip.is_visible():skip.tap()
                expect(button('Can I help repair something?')).to_be_visible(timeout=20000)
                expect(button('Look at the broken compass')).to_be_visible()
            assert saved()['story']['sisterCompass']
            assert not errors,errors
            print(f'PASS {w}: existing hero, compass/cancel/reopen, engraved clue, memory/reload, next action; repair complete={repaired}',flush=True)
    browser.close()
