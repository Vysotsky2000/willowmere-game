"""Native fullscreen round trip on actual villages and interiors, no fake API."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FIREFOX = os.getenv('WM_ENGINE') == 'firefox'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def unoverlapped(page, selector, width):
    toggle = page.locator(selector)
    expect(toggle).to_be_visible(timeout=18000)
    mark = toggle.bounding_box()
    assert mark['width'] >= 44 and mark['height'] >= 44 and mark['x'] >= 0 and mark['x']+mark['width'] <= width+1
    for other in ('#leave','#battle-music-button','#music-toggle','#leave-duel','.heading .wmi-open'):
        a = page.locator(other)
        if not a.is_visible():
            continue
        box = a.bounding_box()
        i = min(mark['x']+mark['width'],box['x']+box['width'])-max(mark['x'],box['x'])
        j = min(mark['y']+mark['height'],box['y']+box['height'])-max(mark['y'],box['y'])
        assert not (i>1 and j>1), (page.url,other,mark,box)
    return toggle


def press(control):
    control.click() if FIREFOX else control.tap()


def switch(page, toggle, active):
    press(toggle)
    expect(toggle).to_have_attribute('aria-pressed','true' if active else 'false')
    page.wait_for_function('a=>!!document.fullscreenElement===a', arg=active)


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch={} if FIREFOX else dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=(pw.firefox if FIREFOX else pw.chromium).launch(**launch)
    base=os.getenv('WM_ROOM_FULLSCREEN_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=not FIREFOX,reduced_motion='reduce') as ctx:
            p=ctx.new_page()
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            story=dict.fromkeys(('healerRescued','tavernQuestComplete','tavernVisited','libraryQuestComplete','libraryVisited',
                                 'shopDoorOpen','outfitterQuestComplete','cottageVisited','cottageComplete','alchemistWorkshopComplete',
                                 'gardenRootsComplete','foresterVisited'),True)
            state=dict(started=True,horrorQuiet=True,hp=5,maxHp=5,gold=20,xp=21,story=story,
                       inventory={'libraryRootMap':True,'gardenSurveySketch':True,'millRootToken':True},
                       villagePosition=dict(x=602,y=803,face='up'))
            p.add_init_script(f"""if(!sessionStorage.fsSeed){{
              sessionStorage.fsSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
            p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=30000)
            expect(p.locator('#world')).to_have_attribute('data-hero','602,803',timeout=30000)
            switch(p,p.locator('#village-fullscreen'),True)
            press(p.locator('#interact'))
            expect(p).to_have_url(base+'/shop/',timeout=30000)
            assert not p.evaluate('!!document.fullscreenElement')
            toggle=unoverlapped(p,'.wm-room-fullscreen',w)
            switch(p,toggle,True)
            switch(p,toggle,False)
            press(p.locator('#leave'))
            expect(p).to_have_url(base+'/village-2d/',timeout=30000)
            expect(p.locator('#village-fullscreen')).to_be_visible()
            print(f'PASS {w}: real village fullscreen, normal shop doorway, one-tap re-entry and exit',flush=True)
            roomlist=os.getenv('WM_FS_LIMIT','forest-cottage,healer,tavern,west-forest,house-books,alchemist-workshop,garden-roots,west-cottage,sluice-warden')
            for room in roomlist.split(','):
                if not room: continue
                p.goto(base+'/'+room+'/',wait_until='domcontentloaded',timeout=30000)
                expect(p).to_have_url(base+'/'+room+'/',timeout=15000)
                if room=='alchemist-workshop':
                    expect(p.locator('.heading .wmi-open')).to_be_visible(timeout=18000)
                toggle=unoverlapped(p,'.wm-room-fullscreen',w)
                if room=='alchemist-workshop':
                    if shots:=os.getenv('WM_ROOM_FULLSCREEN_SHOTS'):
                        p.screenshot(path=f'{shots}-{w}.png')
                    switch(p,toggle,True)
                    switch(p,toggle,False)
                    print(f'PASS {w}: Workshop fullscreen toggles with Pack still visible',flush=True)
            assert not errors,errors
            print(f'PASS {w}: room controls do not cover Return or Music',flush=True)
    browser.close()
