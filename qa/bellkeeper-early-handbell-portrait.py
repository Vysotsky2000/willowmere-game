"""Open the blue handbell too early and follow its actual next-step button."""
import json, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
CASES=(
    ({}, 'Read the journal on the workbench.', 'Go to the journal', 'Read workbench journal'),
    ({'cottageJournalRead':True}, 'Examine the stopped clock.', 'Go to the clock', 'Examine the stopped clock'),
    ({'cottageJournalRead':True,'cottageClockSet':True}, 'Lift the mirror cloth.', 'Go to the mirror', 'Lift the mirror cloth'),
)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_EARLY_BELL_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        for flags,clue,label,near in CASES:
            with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
                page=ctx.new_page()
                errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('response',lambda r:os._exit(49) if r.status==429 else None)
                story=dict(cottageVisited=True,outfitterQuestComplete=True,**flags)
                s=dict(started=True,story=story,cottagePosition=dict(x=176,y=1298))
                page.add_init_script(f"if(!localStorage.getItem('{KEY}')) localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});")
                page.goto(base+'/forest-cottage/',wait_until='domcontentloaded')
                page.get_by_role('button',name='Examine the blue handbell',exact=True).tap(timeout=25000)
                expect(page.get_by_role('heading',name='A bell with no sound')).to_be_visible()
                expect(page.get_by_text(clue,exact=True).filter(visible=True).last).to_be_visible()
                go=page.get_by_role('button',name=label,exact=True)
                expect(go).to_be_in_viewport()
                if folder:=os.getenv('WM_EARLY_BELL_SHOTS'):
                    page.screenshot(path=f'{folder}/{w}-{label.split()[-1]}.jpg',type='jpeg')
                go.tap()
                expect(page.get_by_role('button',name=near,exact=True)).to_be_visible(timeout=22000)
                expect(page.locator('#dialog-shade')).to_be_hidden()
                state=page.evaluate('k=>JSON.parse(localStorage.getItem(k)).story',KEY)
                assert all(state.get(k)==v for k,v in story.items())
                assert all(not state.get(k) for k in ('cottageJournalRead','cottageClockSet','cottageMirrorHeard','cottageBellTuned') if k not in flags)
                assert not errors,errors
                print(f'PASS {w}: {label} leads to {near}, with no quest flags advanced',flush=True)
    browser.close()
