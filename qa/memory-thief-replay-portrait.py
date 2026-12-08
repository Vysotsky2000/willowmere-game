"""Replay a previously completed Memory Thief without touching real hero progress."""
import json
import os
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

def play(browser, base, w, h):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,has_touch=True,
                             user_agent=bell['AGENT'],reduced_motion='reduce') as context:
        page=context.new_page();errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        old=suite['fresh']()
        old['story'].update(compassMemoryTaken=True,girlTrail={'alden':True,'torren':True})
        if w==320:
            old['story']['girlTrail']['workshop']='denial'
        old.update(xp=43,gold=21,hp=9,maxHp=13)
        old['villagePosition']={'x':303,'y':578,'face':'down'}
        if w==320:
            old['shopOwned']={'wooden-shield':True}
            old['shopEquip']={'shield':'wooden-shield'}
        suite['seed'](page,old)
        bell['instrument_battles'](page)
        village=base+'/village-2d/'
        combat=base+'/combat/?villageEncounter=memory-thief&memoryReplay=1'
        page.goto(village, wait_until='domcontentloaded')
        pack=page.get_by_role('button',name='View character level and skills',exact=False)
        def replay():
            pack.tap()
            page.locator('.story-memory summary').tap()
            page.get_by_role('button',name='Replay the Memory Thief',exact=True).tap()
            expect(page).to_have_url(combat)
            expect(page.locator('#battle')).to_have_attribute('data-memory-replay','true')
        replay()
        raw=lambda:page.evaluate('key=>localStorage.getItem(key)',KEY)
        prior=raw()
        assert prior and json.loads(prior)['story']['compassMemoryTaken']
        page.get_by_role('button',name='Leave replay',exact=True).tap()
        expect(page).to_have_url(village)
        assert raw()==prior
        replay()
        def during(p,beat):
            assert raw()==prior,beat
            if beat=='guard':
                expect(p.locator('.legacy-shield')).to_have_attribute('data-defense','dodge' if w==393 else 'block')
        suite['finish_thief'](page,replay=True,miss_final_guard=w==320,on_beat=during)
        expect(page).to_have_url(village)
        assert raw()==prior and not errors,errors
        # A fresh character must not see the spoiler even from a pasted link.
        page.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));
          delete s.story.compassMemoryTaken;delete s.story.girlTrail;
          localStorage.setItem(k,JSON.stringify(s));}""",KEY)
        page.goto(combat,wait_until='domcontentloaded')
        expect(page).to_have_url(village)
        assert not json.loads(raw())['story'].get('compassMemoryTaken')
        print(f'PASS {w}: replay entered through the character sheet and left quest/health/coins/XP unchanged; fresh save gate survived direct link',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        if trust:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**opts)
        base=os.getenv('WM_REPLAY_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):play(browser,base,w,h)
        browser.close()
