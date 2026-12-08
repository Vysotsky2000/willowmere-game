"""The completed Bellkeeper room leads to the Workshop without guessing."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def copyfile(self, source, output):
        try: super().copyfile(source,output)
        except (BrokenPipeError,ConnectionResetError): pass

with ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_ILYA_HANDOFF_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        for case in ('returning','finished','reward'):
            completed=case=='finished'
            ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce')
            p=ctx.new_page()
            errors=[]
            p.on('pageerror',lambda exc: errors.append(str(exc)))
            state={'started':True,'gold':20,'xp':10,'horrorQuiet':True,'story':dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterDoorOpen','outfitterQuestComplete','cottageVisited','cottageShadeDefeated','cottageComplete'),True),'inventory':{'libraryRootMap':True}}
            state['story'].update(cottageJournalRead=True,cottageClockSet=True,cottageMirrorHeard=True,cottageBellTuned=True)
            if completed: state['story']['alchemistWorkshopComplete']=True
            if case=='reward':
                state['story']['cottageComplete']=False
                if w==320:state['story']['sisterCompass']=True
                state['cottagePosition']={'x':176,'y':1298,'face':'up'}
            state['villagePosition']={'x':397,'y':970,'face':'down'}
            p.add_init_script(f"""if(!sessionStorage.wmHandoffSeed){{sessionStorage.wmHandoffSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});}}""")
            p.goto(base+'/forest-cottage/',wait_until='domcontentloaded')
            expect(p).to_have_url(base+'/forest-cottage/')
            guide=p.locator('#workshop-guide')
            if completed:
                expect(guide).to_be_hidden()
                p.get_by_role('button',name='↶ Village').tap()
                expect(p).to_have_url(base+'/village-2d/')
                expect(p.get_by_label('Current objective')).to_be_hidden()
            else:
                if case=='reward':
                    p.get_by_role('button',name='Walk there',exact=True).tap()
                    p.get_by_role('button',name='Talk to Ilya Thorn',exact=True).tap()
                    panel=p.get_by_role('dialog')
                    expect(panel).to_contain_text('I’m Ilya Thorn again!')
                    expect(panel).to_contain_text('The alchemist traced roots under a dark lamp.')
                    if w==320:expect(panel.get_by_role('button',name='Ask about the compass')).to_be_visible()
                    expect(panel).to_contain_text('+12 XP')
                    expect(panel).to_contain_text('+8 gold')
                    panel.get_by_role('button',name='Find the Workshop',exact=True).tap()
                else:
                    expect(guide).to_be_visible()
                    p.reload(wait_until='domcontentloaded')
                    expect(guide).to_be_visible()
                    assert guide.bounding_box()['height']>=44
                    guide.tap()
                expect(p).to_have_url(base+'/village-2d/')
                goal=p.get_by_label('Current objective')
                expect(goal).to_contain_text('Alchemist’s Workshop',timeout=15000)
                expect(goal).to_contain_text('Enter the violet glass room on the right.')
                if case=='reward' and w==320:
                    recap=p.locator('details.story-memory p')
                    expect(recap).to_be_hidden()
                    p.get_by_text('Optional memory',exact=True).tap()
                    expect(recap).to_have_text('You remember your sister giving you the brass compass.')
                go=goal.get_by_role('button',name='Follow road to Alchemist’s Workshop',exact=True)
                expect(go).to_be_visible()
                if folder:=os.getenv('WM_ILYA_HANDOFF_SHOTS'):
                    p.screenshot(path=Path(folder)/f'{w}-handoff.png')
                go.tap()
                expect(p.locator('#message')).to_contain_text('Following the road to Alchemist’s Workshop')
                p.wait_for_function("()=>Number(document.querySelector('#world')?.dataset.route)>0")
            after=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            if case=='reward':
                assert after['story']['cottageComplete'] and after['inventory']['bellkeeperCharm']
                assert after['inventory']['libraryRootMap'] and (after['xp'],after['gold'])==(22,28),after
            else:
                assert all(after[k]==state[k] for k in ('story','inventory','gold','xp')),after
            assert not errors,errors
            print(f'PASS {w}px Ilya handoff, {case}')
            ctx.close()
    browser.close()
