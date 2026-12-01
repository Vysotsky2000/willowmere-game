"""Native Android-sized taps on the Bellkeeper's optional approach guide."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
STATES=[
    ({}, (508,1370), 'Read workbench journal', 'Ilya’s journal · The last night'),
    ({'cottageJournalRead':True}, (292,548), 'Examine the stopped clock', None),
    ({'cottageJournalRead':True,'cottageClockSet':True}, (493,498), 'Lift the mirror cloth', 'A face in the dark glass'),
    ({'cottageClockSet':True,'cottageMirrorHeard':True}, (666,489), 'Examine the blue handbell', 'The missing twelfth note'),
    ({'cottageMirrorHeard':True,'cottageBellTuned':True}, (666,489), 'Examine the blue handbell', 'The bell is awake'),
    ({'cottageShadeDefeated':True}, (176,1298), 'Talk to Ilya Thorn', 'Ilya Thorn · The Bell That Stole a Name'),
]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--no-sandbox'])
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_BELL_GUIDE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    url=base+'/forest-cottage/'
    failures=[]
    for w,h in ((320,680),(393,852)):
        for index,(flags,pos,label,heading) in enumerate(STATES):
            ctx=browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce')
            p=ctx.new_page()
            p.on('response',lambda r:os._exit(49) if r.status==429 else None)
            p.on('pageerror',lambda e: failures.append(str(e)))
            story=dict(cottageVisited=index!=0,outfitterQuestComplete=True,**flags)
            s=dict(started=True,story=story,cottagePosition=dict(x=pos[0],y=pos[1]))
            p.add_init_script(f"if(!localStorage.getItem('{KEY}')) localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});")
            p.goto(url,wait_until='domcontentloaded')
            guide=p.get_by_role('button',name='Walk there')
            if index==0:
                p.get_by_role('button',name='Search the workshop').tap()
            expect(guide).to_be_visible()
            clue=p.locator('#hint').bounding_box()
            btn=guide.bounding_box()
            assert clue['x']+clue['width']<=btn['x'] and btn['height']>=44
            snapshot=p.evaluate(f"Object.entries(JSON.parse(localStorage.getItem('{KEY}')).story).filter(([,v])=>v).sort()")
            if os.getenv('WM_BELL_GUIDE_EVIDENCE') and index==0:
                p.screenshot(path=f"{os.environ['WM_BELL_GUIDE_EVIDENCE']}/{w}-start.png")
            guide.tap()
            target=p.get_by_role('button',name=label,exact=True)
            expect(target).to_be_visible(timeout=22000)
            expect(guide).to_be_hidden()
            expect(p.locator('#dialog-shade')).to_be_hidden()
            assert p.evaluate(f"Object.entries(JSON.parse(localStorage.getItem('{KEY}')).story).filter(([,v])=>v).sort()")==snapshot
            if os.getenv('WM_BELL_GUIDE_EVIDENCE') and index==0:
                p.screenshot(path=f"{os.environ['WM_BELL_GUIDE_EVIDENCE']}/{w}-arrived.png")
            target.tap()
            if heading:
                expect(p.get_by_role('heading',name=heading)).to_be_visible()
            else:
                expect(p.get_by_role('slider',name='Clock hand')).to_be_visible()
            if index == 0:
                go_clock = p.get_by_role('button', name='Go to the clock', exact=True)
                watch = p.get_by_role('button', name='Watch the shadow', exact=True)
                expect(go_clock).to_be_in_viewport()
                expect(watch).to_be_in_viewport()
                assert min(go_clock.bounding_box()['width'],go_clock.bounding_box()['height'])>=44
                if folder := os.getenv('WM_BELL_GUIDE_EVIDENCE'):
                    p.screenshot(path=f'{folder}/{w}-journal.png')
                assert p.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).xp") == 2
                go_clock.tap()
                clock = p.get_by_role('button', name='Examine the stopped clock', exact=True)
                expect(clock).to_be_visible(timeout=22000)
                expect(p.locator('#dialog-shade')).to_be_hidden()
                assert not p.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).story.cottageClockSet")
                clock.tap()
                expect(p.get_by_role('slider', name='Clock hand')).to_be_visible()
            ctx.close()
        print(w,'passed six guided approaches plus journal-to-clock without skipping arithmetic',flush=True)
    assert not failures,failures
    browser.close()
