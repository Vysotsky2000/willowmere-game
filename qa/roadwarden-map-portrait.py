"""Open the real badge, use its map connection, and start a normal fight."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    base=os.getenv('WM_ROADWARDEN_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    for w,h,case in ((393,852,'fresh'),(320,680,'old'),(320,680,'qa')):
        c=browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=c.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:os._exit(49) if r.status==429 else None)
        seed=dict(started=True,className='Fighter',horrorQuiet=True,level=1,hp=7,maxHp=7,xp=1,gold=22,
                  story=dict(firstNightWarningSeen=True),inventory=dict(riverPerch=True),
                  villagePosition=dict(x=787,y=544,face='left'))
        if case=='old':
            seed.update(roamWins=4,badgeBook={'foes':['slime','rat']})
            seed['story'].update(healerRescued=True,firstBattleLootClaimed=True)
        page.add_init_script(f'''
         if(!sessionStorage.wmRoadwarden){{sessionStorage.wmRoadwarden=1;
           localStorage.setItem('willowmere-selected-character-v1','1');
           localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
         }}
        ''')
        page.goto(base+'/village-2d/'+('?qa=1' if case=='qa' else ''),wait_until='domcontentloaded')
        page.locator('#character').tap(timeout=35000)
        page.locator('[data-sheet-action="show-badge-book"]').tap()
        card=page.get_by_role('region',name='Suggested next badge')
        expect(card.get_by_text('Roadwarden',exact=True)).to_be_visible()
        link=card.get_by_role('button',name='Open Village Map',exact=True)
        expect(page.get_by_role('heading',name='Badge Book',exact=True)).to_be_in_viewport()
        if case=='qa':
            expect(link).to_have_count(0)
        else:
            expect(link).to_be_in_viewport()
            if shots:=os.getenv('WM_ROADWARDEN_SHOTS'):
                page.screenshot(path=f'{shots}-{w}.png')
            link.tap()
            expect(page.get_by_role('heading',name='Village Map')).to_be_visible()
            play=page.get_by_role('button',name='Battle now',exact=True)
            expect(play).to_be_in_viewport()
            state=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            assert state['xp']==1 and state['gold']==22 and state['hp']==7 and state['inventory']['riverPerch']
            assert set(state['badgeBook']['foes'])==({'slime','rat'} if case=='old' else set())
            play.tap()
            page.wait_for_url('**/combat/**',timeout=18000)
            expect(page.locator('[data-combat-answer]').first).to_be_in_viewport(timeout=20000)
        assert not errors, errors
        c.close()
        print(f'PASS {w}x{h} {case}: Roadwarden action, normal Village Map and battle; save unchanged.')
