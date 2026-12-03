"""Talk to real villagers in an older save, without changing its progress."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            pass

def check(browser, base, width, height, level, before_library=False, pack_seen=False):
    with browser.new_context(viewport=dict(width=width, height=height), is_mobile=True, has_touch=True,
                             reduced_motion='reduce') as context:
        page=context.new_page()
        page.on('response', lambda r: os._exit(49) if r.status==429 else None)
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        flags=('healerRescued','tavernDoorOpen','tavernVisited','tavernQuestComplete',
               'libraryQuestComplete','shopDoorOpen','torrenNightSeen','outfitterQuestComplete',
               'cottageVisited','cottageShadeDefeated','cottageComplete')
        story=dict.fromkeys(flags, True)
        story.update(forgeRescue='free', libraryQuestComplete=not before_library, alchemistRoadPackSeen=pack_seen)
        state=dict(started=True,className='Fighter',level=level,xp=13,gold=22,hp=5,maxHp=5,
                   story=story,inventory=dict(bellkeeperCharm=True),
                   tavernPosition=dict(x=646,y=515),cottagePosition=dict(x=717,y=751))
        page.add_init_script(f"""if(!sessionStorage.villagerWarningsFixture){{
          sessionStorage.villagerWarningsFixture=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }}""")
        def button(name):
            return page.get_by_role('button',name=name,exact=True)
        def dialog(path, trigger, copy, required_action):
            page.goto(base+path,wait_until='domcontentloaded',timeout=45000)
            button(trigger).tap(timeout=35000)
            dialog=page.get_by_role('dialog').filter(visible=True)
            expect(dialog.get_by_text(copy,exact=True)).to_be_visible(timeout=12000)
            expect(dialog.get_by_role('button',name=required_action,exact=True)).to_be_in_viewport()
            if folder:=os.getenv('WM_RUMOR_SHOTS'):
                page.screenshot(path=Path(folder)/f'{width}-{path.strip("/")}-{level}.png')
        mara=('The candle is safe. Read the open book at the House of Books. Look for the silver trail.' if before_library
              else 'Come in. We can see our supper by candlelight again.' if level<3
              else 'I heard claws at the shutters. The rats are bigger now.' if level>=5
              else 'The rats used to run alone. Now I hear whole packs outside.')
        torren=('Something bigger has come out of the woods. Look how deep those claw marks are.' if level>=5
                else 'The rats are hunting in packs. Watch the one that hangs back.' if level>=3
                else 'I can pull that seam with both hands now. Good work.')
        ilya=('Take my bell to the Workshop. Watch the road. The rats are bigger now.' if level>=5 and not pack_seen
              else 'Take my bell to the Workshop.')
        dialog('/tavern/','Speak to Mara',mara,'Mara’s counter')
        dialog('/shop/','Talk to Torren',torren,'Show me what you have salvaged')
        dialog('/forest-cottage/','Talk to Ilya Thorn',ilya,'Find the Workshop')
        page.get_by_role('dialog',name='Story conversation').get_by_role('button',name='Find the Workshop',exact=True).tap()
        page.wait_for_url('**/village-2d/?route=alchemist-workshop')
        if before_library:
            expect(page.locator('#message')).to_contain_text('Next: House of Books.',timeout=35000)
        else:
            expect(button('Follow road to Alchemist’s Workshop')).to_be_visible(timeout=35000)
        result=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        for k in ('level','xp','gold','hp'):
            assert result[k]==state[k],(k,result[k],state[k])
        for table in ('story','inventory'):
            assert all(result[table].get(k)==v for k,v in state[table].items()),result[table]
            assert not any(v for k,v in result[table].items() if k not in state[table]),result[table]
        assert not errors,errors
    print(f'PASS {width}×{height}: Mara, Torren, Ilya, Workshop handoff at level {level} (seen={pack_seen})',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        launch=dict(executable_path=os.getenv('WM_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage'])
        if trust:=os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**launch)
        base=os.getenv('WM_RUMOR_URL',f'http://127.0.0.1:{host.server_port}')
        for w,h,level,earlier,seen in [(393,852,6,False,False),(320,680,6,False,False),
                                     (393,852,3,False,False),(320,680,6,True,True)]:
            check(browser,base,w,h,level,earlier,seen)
        browser.close()
