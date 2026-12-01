"""Inspect the mirror or handbell too early and follow the real next-step button."""
import json, os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
HAND_BELL = ('Examine the blue handbell', 'A bell with no sound', 176, 1298)
MIRROR = ('Lift the mirror cloth', 'The covered mirror', 666, 489)
JOURNAL = ('Read the journal on the workbench.', 'Go to the journal', 'Read workbench journal')
CLOCK = ('Examine the stopped clock.', 'Go to the clock', 'Examine the stopped clock')
CASES=(
    (MIRROR, {}, JOURNAL),
    (MIRROR, {'cottageJournalRead':True}, CLOCK),
    (HAND_BELL, {}, JOURNAL),
    (HAND_BELL, {'cottageJournalRead':True}, CLOCK),
    (HAND_BELL, {'cottageJournalRead':True,'cottageClockSet':True},
     ('Lift the mirror cloth.', 'Go to the mirror', 'Lift the mirror cloth')),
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
        for (interact,heading,x,y),flags,(clue,label,near) in CASES:
            with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
                page=ctx.new_page()
                errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('response',lambda r:os._exit(49) if r.status==429 else None)
                story=dict(cottageVisited=True,outfitterQuestComplete=True,**flags)
                s=dict(started=True,story=story,cottagePosition=dict(x=x,y=y))
                page.add_init_script(f"if(!localStorage.getItem('{KEY}')) localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});")
                page.goto(base+'/forest-cottage/',wait_until='domcontentloaded')
                page.get_by_role('button',name=interact,exact=True).tap(timeout=25000)
                expect(page.get_by_role('heading',name=heading)).to_be_visible()
                expect(page.locator('#dialog-text')).to_have_text(clue)
                go=page.get_by_role('button',name=label,exact=True)
                expect(go).to_be_in_viewport()
                if folder:=os.getenv('WM_EARLY_BELL_SHOTS'):
                    shot = f"{w}-{heading.replace(' ', '-')}-{label.split()[-1]}.jpg"
                    page.screenshot(path=str(Path(folder)/shot),type='jpeg')
                go.tap()
                expect(page.get_by_role('button',name=near,exact=True)).to_be_visible(timeout=22000)
                expect(page.locator('#dialog-shade')).to_be_hidden()
                state=page.evaluate('k=>JSON.parse(localStorage.getItem(k)).story',KEY)
                assert all(state.get(k)==v for k,v in story.items())
                assert all(not state.get(k) for k in ('cottageJournalRead','cottageClockSet','cottageMirrorHeard','cottageBellTuned') if k not in flags)
                assert not errors,errors
                print(f'PASS {w}, {heading}: {label} leads to {near}, with no quest flags advanced',flush=True)
    browser.close()
