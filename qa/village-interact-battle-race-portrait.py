"""Keep West Cottage interaction and a committed road battle mutually exclusive."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
STATE = dict(started=True, level=5, xp=17, gold=19, hp=7, maxHp=7, horrorQuiet=True,
             story=dict(healerRescued=True,firstNightWarningSeen=True,villagerFlowerAsked=True),
             inventory=dict(villagerFlower=True), villagePosition=dict(x=201,y=429,face='down'))

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass

    def translate_path(self,path):
        if path.split("?",1)[0]=="/village-2d/" and (baseline:=os.getenv("WM_RACE_BASELINE")):
            return baseline
        return super().translate_path(path)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_RACE_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width,height in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True) as ctx:
            p=ctx.new_page()
            p.set_default_timeout(20000)
            p.route('**/combat/**',lambda route:route.fulfill(status=204))
            p.add_init_script(f"""localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(STATE))});
              localStorage.setItem('willowmere-selected-character-v1','1');
              let pace; Object.defineProperty(window,'WillowmereEncounterPacing',{{configurable:true,
                get:()=>pace,set:value=>{{pace=value;pace.nextDistance=()=>14;}}}});
              // At the first transition frame, simulate a click already queued
              // against the old Inspect button. Do not fast-forward the battle.
              const o=new MutationObserver(()=>{{
                if(!document.body?.classList.contains('encountering'))return;
                const b=document.querySelector('#interact');
                window.interactCapture={{near:!b.hidden,css:getComputedStyle(b).visibility}};
                b.click();
                window.interactCapture.open=!document.querySelector('#sheet-shade').hidden;
                o.disconnect();
              }});
              o.observe(document,{{subtree:true,attributes:true,attributeFilter:['class']}});
            """)
            p.goto(base+'/village-2d/',wait_until='domcontentloaded')
            inspect=p.locator('#interact')
            expect(inspect).to_be_visible()
            p.keyboard.down('ArrowDown')
            p.wait_for_function('window.interactCapture')
            p.keyboard.up('ArrowDown')
            capture=p.evaluate('window.interactCapture')
            print(width,capture,flush=True)
            assert capture==dict(near=True,css='hidden',open=False),capture
            expect(p.get_by_text('The battle didn’t open. You can keep walking.',exact=True)).to_be_visible(timeout=11000)
            expect(inspect).to_be_visible()
            inspect.tap()
            expect(p.get_by_role('button',name='Keep the flower',exact=True)).to_be_visible()
            saved=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            assert saved['inventory']['villagerFlower'] and saved['gold']==19 and saved['xp']==17
            print(f'PASS {width}: no dialogue during the fade; same flower and working Inspect after recovery',flush=True)
    browser.close()
