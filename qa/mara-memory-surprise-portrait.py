"""Keep Mara’s optional hint from spoiling an armed road Memory Thief."""
import json
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
suite=runpy.run_path(str(ROOT/'qa/memory-trail-portrait.py'))
bell=suite['bell']
KEY='math-quest-willowmere-v3'

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,
                             user_agent=bell['AGENT'],reduced_motion='reduce') as context:
        page=context.new_page(); errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        base_save=suite['fresh']()
        base_save['story'].update(compassMemoryTaken=True,cottageShadeDefeated=True,cottageVisited=True,tavernVisited=True)
        base_save['villagePosition']={'x':557,'y':308,'face':'up'}
        base_save['tavernPosition']={'x':646,'y':515,'face':'up'}
        base_save['cottagePosition']={'x':717,'y':751}
        base_save['gold']=24
        page.add_init_script(f"""if (!sessionStorage.sisterFixture) {{
          sessionStorage.sisterFixture=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(base_save))});
        }}""")
        state=lambda: page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
        btn=lambda name: page.get_by_role('button',name=name,exact=True)
        spoken=page.locator('.sister-talk')
        def ask():
            btn('Have you seen my sister?').tap()
            expect(spoken).to_be_in_viewport()
            expect(spoken.locator('img')).to_be_visible(timeout=12000)
            spoken.locator('img').evaluate('img=>img.decode()')
            size=spoken.get_by_role('button',name=re.compile('Charisma$')).bounding_box()
            assert size['height']>=44 and size['x']>=0 and size['x']+size['width']<=w
        page.goto(base+'/save-tools/memory-thief/',wait_until='domcontentloaded')
        page.get_by_label('Choose a saved hero').select_option('1')
        btn('Arm the road surprise').tap()
        expect(page.get_by_role('status')).to_contain_text('Ready.')
        pending='willowmere-memory-surprise-v1:'+KEY
        get_pending=lambda:page.evaluate('key=>localStorage.getItem(key)',pending)
        before=get_pending()
        assert before
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        page.locator('#interact').tap()
        expect(page).to_have_url(re.compile('/tavern/'))
        def speak():
            if btn('Speak to the tavernkeeper').is_visible():btn('Speak to the tavernkeeper').tap()
            else:btn('Speak to Mara').tap()
        speak()
        expect(btn('Mara’s counter')).to_be_visible(timeout=12000)
        expect(btn('Have you seen my sister?')).to_have_count(0)
        assert get_pending()==before
        original=state()['story']
        assert original['compassMemoryTaken'] and not original.get('girlTrail')
        # Simulate the pending marker already consumed by a won battle. The real
        # road fight and marker consumption have their own integration check.
        armed=json.loads(before)
        page.evaluate("""([key, armed])=>{
            const surprise=window.WillowmereMemorySurprise;
            surprise.walk(localStorage,key,armed.left);
            surprise.road(localStorage,sessionStorage,key);
            if(!surprise.complete(localStorage,sessionStorage,key,armed.nonce))throw Error('not consumed');
        }""",[KEY,armed])
        page.reload(wait_until='domcontentloaded')
        speak()
        before_dialogue=state()['story']
        ask()
        expect(spoken).to_contain_text('A lot of girls sat at these tables')
        assert get_pending() is None
        assert state()['story']==before_dialogue
        assert before_dialogue.get('girlTrail')==original.get('girlTrail') and before_dialogue['compassMemoryTaken']
        assert not errors,errors
        print(f'PASS {w}: real tavern entry; Mara’s optional compass hint waits while armed, returns after the marker is consumed; other dialogue and original progress intact.',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        if trust:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**opts)
        base=os.getenv('WM_SISTER_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):play(browser,base,w,h)
        browser.close()
