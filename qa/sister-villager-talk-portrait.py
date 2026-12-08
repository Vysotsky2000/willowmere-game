"""Ask multiple residents after the Memory Thief via their ordinary dialogue."""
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
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        page.locator('#interact').tap()
        expect(page).to_have_url(re.compile('/tavern/'))
        if btn('Speak to the tavernkeeper').is_visible():btn('Speak to the tavernkeeper').tap()
        else:btn('Speak to Mara').tap()
        ask()
        expect(spoken).to_contain_text('A lot of girls sat at these tables')
        suite['sister_charisma'](page,1)
        expect(btn('Try Charisma again')).to_be_in_viewport()
        assert state()['gold']==24 and not state()['story'].get('girlTrail')
        btn('Try Charisma again').tap()
        suite['check_diplomacy'](page,20)
        expect(spoken).to_contain_text('Alden kept track')
        btn('Ask about her guests').tap()
        expect(spoken).to_contain_text('Most travelers never gave me their names')
        btn('Back').tap()
        expect(btn('Mara’s counter')).to_be_visible()
        assert state()['gold']==24 and not state()['story'].get('girlTrail')
        page.goto(base+'/forest-cottage/',wait_until='domcontentloaded')
        btn('Talk to Ilya Thorn').tap()
        ask()
        expect(spoken).to_contain_text('I know how that feels')
        # Cancel an opened check, then return to the same named villager.
        spoken.get_by_role('button',name=re.compile('Charisma$')).tap()
        page.get_by_role('button',name='Cancel check',exact=True).tap()
        expect(spoken).to_contain_text('What do you still remember?')
        btn('Back').tap()
        expect(btn('Tell me about the old forest')).to_be_visible()
        ask()
        suite['sister_charisma'](page,20)
        expect(spoken).to_contain_text('Try Alden')
        btn('Ask how he remembered').tap()
        expect(spoken).to_contain_text('Hold on to that compass')
        btn('Back').tap()
        assert not state()['story'].get('girlTrail') and state()['gold']==24
        # The bedside conversation also owns a real lead and saves it only
        # after a successful check.
        page.evaluate("()=>sessionStorage.setItem('willowmere-healer-wake','1')")
        page.goto(base+'/healer/',wait_until='domcontentloaded')
        btn('Talk to Alden').tap()
        ask()
        expect(spoken).to_contain_text('Which girl?')
        suite['sister_charisma'](page,20)
        expect(page.locator('.alden-speech')).to_contain_text('bitterleaf oil')
        assert state()['story']['girlTrail']['alden'] is True
        assert state()['gold']==24 and not errors,errors
        print(f'PASS {w}: Mara, Ilya, and Alden respond differently; check failure/cancel retry and Alden’s evidence persist correctly.',flush=True)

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
