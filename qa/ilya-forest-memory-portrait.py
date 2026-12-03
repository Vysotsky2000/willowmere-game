"""Exercise Ilya's optional illustrated memory after a real keeper approach."""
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
    def log_message(self,*_):
        pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_MEMORY_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True) as ctx:
            p=ctx.new_page()
            errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            s=dict(started=True,hp=4,gold=17,xp=23,story=dict(outfitterQuestComplete=True,cottageVisited=True,
                   cottageJournalRead=True,cottageClockSet=True,cottageShadeDefeated=True),cottagePosition=dict(x=176,y=1298))
            p.add_init_script(f"""if(!sessionStorage.wmMemorySeed){{
                sessionStorage.wmMemorySeed='1';
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});
            }}""")
            p.goto(base+'/forest-cottage/',wait_until='domcontentloaded',timeout=50000)
            def btn(name): return p.get_by_role('button',name=name,exact=True)
            def save(): return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
            btn('Walk there').tap()
            talk=btn('Talk to Ilya Thorn')
            expect(talk).to_be_visible(timeout=22000)
            talk.tap()
            expect(p.get_by_role('heading',name='Ilya Thorn · The Bell That Stole a Name')).to_be_visible()
            rewarded=save()
            assert rewarded['story']['cottageComplete'] and rewarded['gold']==25 and rewarded['xp']==35
            btn('Ask about the forest').tap()
            expect(p.get_by_role('heading',name='Ilya · The southern woods')).to_be_visible()
            for beat,art,line in (
              (1,'forest-battle-clearing-v1.svg','southern woods'),
              (2,'forest-listening-stones-v1.svg','Silver moths'),
              (3,'bellmaker-portrait-v2.svg','buried a bell')):
                frame=p.locator(f'.forest-memory-view[data-beat="{beat}"]')
                expect(frame).to_be_in_viewport()
                picture=frame.locator('img').first
                assert picture.get_attribute('src').endswith(art)
                assert picture.evaluate('(i)=>i.decode().then(()=>i.naturalWidth)')>0
                expect(p.locator('#dialog-text')).to_contain_text(line)
                assert p.locator('.dialog').evaluate('(el)=>el.clientHeight===el.scrollHeight')
                assert p.locator('#dialog-title').bounding_box()['y'] < frame.bounding_box()['y']
                assert frame.bounding_box()['y'] < p.locator('#dialog-text').bounding_box()['y']
                assert p.locator('#dialog-text').bounding_box()['y'] < p.locator('#dialog-actions button.primary').bounding_box()['y']
                if folder:=os.getenv('WM_MEMORY_SHOTS'):
                    p.wait_for_timeout(500)
                    p.screenshot(path=Path(folder)/f'{w}-{beat}.png')
                if beat==1:
                    btn('Читать по-русски').tap()
                    expect(p.locator('#dialog-text')).to_contain_text('южный лес')
                    btn('Read in English').tap()
                if beat<3: btn('Next memory').tap()
            expect(p.get_by_role('dialog').get_by_role('button',name='Find the Workshop',exact=True)).to_be_in_viewport()
            btn('Thank you').tap()
            expect(p.locator('#dialog-shade')).to_be_hidden()
            talk.tap()
            btn('Tell me about the old forest').tap()
            expect(p.locator('.forest-memory-view[data-beat="1"]')).to_be_in_viewport()
            btn('Step away').tap()
            expect(p.locator('#dialog-shade')).to_be_hidden()
            after=save();assert after['gold']==rewarded['gold'] and after['xp']==rewarded['xp']
            # Reopen the cottage from an existing save after finishing the Workshop.
            p.evaluate('''key=>{
                const save=JSON.parse(localStorage.getItem(key));
                save.story.alchemistWorkshopComplete=true;
                localStorage.setItem(key,JSON.stringify(save));
            }''',KEY)
            p.reload(wait_until='domcontentloaded')
            talk.tap()
            btn('Tell me about the old forest').tap()
            btn('Next memory').tap()
            btn('Next memory').tap()
            expect(p.locator('.forest-memory-view[data-beat="3"]')).to_be_in_viewport()
            expect(p.get_by_role('dialog').get_by_role('button',name='Find the Workshop',exact=True)).to_have_count(0)
            btn('Thank you').tap()
            expect(p.locator('#dialog-shade')).to_be_hidden()
            assert save()['story']['alchemistWorkshopComplete']
            assert not errors,errors
            print(f'PASS {w}: reward, three visible memories, Russian, workshop link only before completion, repeat and exit',flush=True)
    browser.close()
