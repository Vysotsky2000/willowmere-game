"""Actual outdoor movement through the guaranteed or randomly earlier memory threshold."""
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
suite=runpy.run_path(str(ROOT/'qa/memory-trail-portrait.py'))
bell=suite['bell']
key=bell['KEY']
seed,state,fight=suite['seed'],suite['state'],suite['finish_fight']

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        if w==320:
            hero=suite['fresh']()
            hero['story'].update(memoryRoadPace={'walked':23900,'after':24000},eastBakeryLit=True)
            hero['eastVillagePosition']={'room':'street','x':490,'y':460}
            hero['weapon']=2
            start='/east-village/'
            world='#east-scene'
        else:
            hero=suite['fresh']()
            hero['story']={'memoryRoadPace':{'walked':95900,'after':96000}}
            hero['inventory']={}
            hero['level']=1
            hero['weapon']=1
            hero['roamWins']=0
            hero['xp']=0
            hero['maxHp']=8
            hero['hp']=8
            hero['villagePosition']={'x':303,'y':578,'face':'down'}
            start='/village-2d/'
            world='#world'
        seed(page,hero)
        page.goto(base+start,wait_until='domcontentloaded')
        page.wait_for_function("(sel)=>document.querySelector(sel)?.dataset.hero",arg=world)
        before=state(page)['story']['memoryRoadPace']
        page.wait_for_timeout(2250)
        assert state(page)['story']['memoryRoadPace']==before
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("(sel)=>document.querySelector(sel)?.dataset.hero",arg=world)
        assert state(page)['story']['memoryRoadPace']==before
        for direction in ('ArrowDown','ArrowUp','ArrowLeft','ArrowRight')*4:
            page.keyboard.down(direction)
            page.wait_for_timeout(1700)
            page.keyboard.up(direction)
            if 'memoryRoad=' in page.url:break
            if '/combat/' in page.url: fight(page)
            if page.locator('dialog[open]').count():
                page.keyboard.press('Escape')
        stolen=page.get_by_label('The stolen memory',exact=True)
        expect(stolen).to_be_visible()
        assert state(page)['story']['compassMemoryTaken']
        assert 'memoryRoadPace' not in state(page)['story']
        if w==393: assert not state(page)['story'].get('outfitterQuestComplete')
        else: assert state(page)['story']['eastBakeryLit']
        stolen_url=page.url
        page.reload(wait_until='domcontentloaded')
        expect(stolen).to_be_visible()
        suite['button'](page,'Fight the shade').tap()
        if w==393:
            fight(page)
        else:
            end=suite['button'](page,'Continue the adventure')
            for _ in range(12):
                q=page.locator('#combat-question .question')
                q.or_(end).first.wait_for()
                if end.is_visible():end.tap();break
                text=q.inner_text()
                m=re.search(r'(?:\?\s*×\s*(\d+)|(\d+)\s*×\s*\?)\s*=\s*(\d+)',text)
                if m: answer=int(m[3])//int(m[1] or m[2])
                else:
                    a,op,b=re.search(r'(\d+)\s*([×+−-])\s*(\d+)',text).groups()
                    answer=int(a)*int(b) if op=='×' else int(a)+int(b) if op=='+' else int(a)-int(b)
                old=q.element_handle()
                suite['button'](page,str(answer)).tap()
                page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')",arg=old)
        expect(page).to_have_url(re.compile(re.escape(start)))
        page.goto(stolen_url,wait_until='domcontentloaded')
        expect(page).to_have_url(re.compile(r'/village-2d/'))
        assert state(page)['story']['compassMemoryTaken']
        assert not errors,errors
        print(f'PASS {w}: idle and reload preserved the checkpoint; real movement, one spell, reward/return, no repeat',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)): play(browser,f'http://127.0.0.1:{host.server_port}',w,h)
        browser.close()
