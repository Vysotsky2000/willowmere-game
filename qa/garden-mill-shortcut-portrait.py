"""Optional Old Mill handoff with saved garden flags, no real player data."""
import os
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
FLAGS = ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete',
         'cottageComplete','alchemistWorkshopComplete')

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_MILL_SHORTCUT_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393,852),(320,680)):
        for result in ('unsolved','legacy-without-rubbing','solved','defeated'):
            with browser.new_context(viewport=dict(width=width,height=height),has_touch=True,
                                     is_mobile=True,reduced_motion='reduce') as ctx:
                p = ctx.new_page()
                story = dict.fromkeys(FLAGS,True)
                if result != 'unsolved': story['gardenRootsComplete'] = True
                if result == 'defeated': story['sluiceWardenDefeated'] = True
                if width==320:story['sisterCompass']=True
                state = dict(started=True, gold=17, xp=14, story=story,
                             inventory={'gardenSurveySketch':True, **({'millRootToken':True} if result in ('solved','defeated') else {})})
                p.add_init_script(f"""if(!sessionStorage.millSeed) {{
                    sessionStorage.millSeed=1;
                    localStorage.setItem('willowmere-selected-character-v1','1');
                    localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
                }}""")
                p.goto(base+'/garden-roots/',wait_until='domcontentloaded',timeout=45000)
                expect(p.locator('#scene')).to_have_attribute('data-quest', str(result!='unsolved').lower(),timeout=30000)
                shortcut = p.locator('#find-mill')
                if result != 'solved':
                    expect(shortcut).to_be_hidden()
                    continue
                p.reload(wait_until='domcontentloaded',timeout=45000)
                expect(shortcut).to_be_visible(timeout=30000)
                expect(p.locator('#hint')).to_have_text('Follow her trail to the Old Mill.' if width==320 else 'Optional: Explore the Old Mill.')
                a = shortcut.bounding_box()
                assert a['height']>=44 and a['x']+a['width']<=width
                for target in (p.locator('#joystick'),p.locator('#interact')):
                    if target.is_visible():
                        b = target.bounding_box()
                        assert a['x']>=b['x']+b['width'] or a['y']+a['height']<=b['y'], (a,b)
                if prefix := os.getenv('WM_MILL_SHORTCUT_SHOT'):
                    p.screenshot(path=f'{prefix}-{width}.png')
                shortcut.tap()
                expect(p).to_have_url(base+'/village-2d/',timeout=40000)
                target = p.get_by_label('Current objective')
                expect(target).to_contain_text('Take the stairs under the waterwheel.',timeout=30000)
                expect(target.get_by_role('button',name='Follow road to the Old Mill' if width==320 else 'Follow road to the Old Mill · Optional',exact=True)).to_be_visible()
                if width==320:expect(target.locator('[data-sister-objective]')).to_have_text('Look for her trail under the Old Mill.')
                actual=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
                assert all(actual[k]==v for k,v in state.items() if k in ('story','inventory','gold','xp'))
        print(f'PASS {width}: earned optional shortcut, reload, selected road, unchanged rewards and all gates',flush=True)
    browser.close()
