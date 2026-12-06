"""Play the story encounter and dated clues in disposable mobile-browser saves."""
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
bell=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))
fresh=bell['old_save']
seed,state,button=bell['seed'],bell['state'],bell['button']
shots=Path(os.environ.get('WM_BELL_SHOTS','/tmp'))
shots.mkdir(parents=True,exist_ok=True)

def walk(page):
    page.wait_for_function("document.querySelector('#world')?.dataset.hero")
    # Use actual movement, outside the healer's safe yard. No quest state or
    # encounter counter is injected. Real road geography can stop a direction.
    for _ in range(4):
        for key in ('ArrowDown','ArrowUp','ArrowLeft','ArrowRight'):
            page.keyboard.down(key)
            page.wait_for_timeout(1700)
            page.keyboard.up(key)
            if 'memoryRoad=' in page.url:
                return
            if '/combat/' in page.url:
                finish_fight(page)
    raise AssertionError(('No road fight',page.url,page.locator('#world').get_attribute('data-hero')))

def finish_fight(page):
    end=button(page,'Continue the adventure')
    for _ in range(12):
        if end.is_visible():
            end.tap()
            expect(page).to_have_url(re.compile(r'/village-2d/'))
            return
        q=page.locator('#combat-question .question')
        q.or_(end).first.wait_for()
        if end.is_visible():continue
        text=q.inner_text()
        if '?' in text and '=' in text and (m:=re.search(r'(?:\?\s*×\s*(\d+)|(\d+)\s*×\s*\?)\s*=\s*(\d+)',text)):
            answer=int(m[3])//int(m[1] or m[2])
        else:
            a,op,b=re.search(r'(\d+)\s*([×+−-])\s*(\d+)',text).groups()
            answer=int(a)*int(b) if op=='×' else int(a)+int(b) if op=='+' else int(a)-int(b)
        old=q.element_handle()
        button(page,str(answer)).tap()
        page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')",arg=old)
    raise AssertionError('Road fight did not finish')

def never_exactly_name(page,locator):
    assert not re.search(r'\bsister\b',locator.inner_text(),re.I)

def adventure(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e: (errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
        s=fresh()
        s['story']['memoryRoadPace']={'walked':95900,'after':96000}
        s['story']['alchemistSearch']={'started':True,'clues':1023,'rescued':True}
        s['story']['alchemistErrand']=2 if w==320 else 0
        s['skills']={'Diplomacy':20}
        s['weapon']=2
        s['villagePosition']={'x':303,'y':578,'face':'down'}
        seed(page,s)
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        walk(page)
        expect(page).to_have_url(re.compile(r'villageEncounter=moonshade&memoryRoad='))
        memory=page.get_by_label('The stolen memory',exact=True)
        expect(memory).to_contain_text('stole her face')
        expect(memory.locator('img')).to_be_visible()
        never_exactly_name(page,memory)
        page.screenshot(path=shots/f'memory-spell-{w}.png')
        once=state(page)['story']['girlTrail']['roadSpell']
        page.reload(wait_until='domcontentloaded')
        expect(memory).to_be_visible()
        assert state(page)['story']['girlTrail']['roadSpell']==once
        button(page,'Fight the shade').tap()
        finish_fight(page)
        expect(page).to_have_url(re.compile(r'/village-2d/'))
        page.locator('#village-map').tap()
        expect(page.locator('.story-memory')).to_contain_text('Ask Alden or Torren')
        assert state(page)['story']['compassMemoryTaken'] and 'roadSpell' not in state(page)['story']['girlTrail']
        settled=state(page)
        page.goto(base+'/combat/?villageEncounter=moonshade&memoryRoad='+once,wait_until='domcontentloaded')
        expect(page).to_have_url(re.compile(r'/village-2d/'))
        assert state(page)['xp']==settled['xp'] and state(page)['gold']==settled['gold']
        page.goto(base+'/alchemist-workshop/',wait_until='domcontentloaded')
        action=button(page,'Ask about the girl')
        expect(action).to_be_visible()
        action.tap()
        if w==393:
            button(page,'Please. I need to find her · Diplomacy').tap()
            equation=page.locator('.wm-quick-equation')
            expect(equation).to_be_visible()
            left,op,right=re.search(r'(\d+)\s*([×+−-])\s*(\d+)',equation.inner_text()).groups()
            n=int(left)*int(right) if op=='×' else int(left)+int(right) if op=='+' else int(left)-int(right)
            page.locator(f'.wm-quick-answers [data-answer="{n}"]').tap()
            expect(page.locator('.wm-check-overlay')).to_have_count(0)
        expect(page.locator('#description')).to_contain_text('I turned her away.')
        never_exactly_name(page,page.locator('#description'))
        button(page,'Where did she go?').tap()
        expect(page.locator('#description')).to_contain_text('East Gate')
        page.reload(wait_until='domcontentloaded')
        expect(action).to_be_visible()
        action.tap()
        expect(page.locator('#description')).to_contain_text('I turned her away.')
        assert state(page)['story']['girlTrail']['alchemist']
        # A returning player who already freed the dawn can ask Edra straight
        # away. This separate disposable checkpoint models that older save.
        checkpoint=state(page)
        checkpoint['story'].update(eastBakeryLit=True,eastBellHeard=True,eastGrateRaised=True,
                                   eastGuardianDefeated=True,eastSunriseFreed=True)
        checkpoint['eastVillagePosition']={'room':'street','x':490,'y':460}
        page.evaluate("([key,value])=>localStorage.setItem(key,JSON.stringify(value))",[bell['KEY'],checkpoint])
        page.goto(base+'/east-village/',wait_until='domcontentloaded')
        bell['wait_room'](page,'street')
        expect(page.locator('#east-objective')).to_contain_text('Ask Edra')
        bell['go'](page,'gate',[],'speech')
        button(page,'Ask about the girl').tap()
        expect(page.locator('#east-line')).to_contain_text('past this gate')
        never_exactly_name(page,page.locator('#east-line'))
        assert state(page)['story']['girlTrail']['edra']
        page.reload(wait_until='domcontentloaded')
        bell['wait_room'](page,'street')
        expect(page.locator('#east-objective')).to_contain_text('Third Arch')
        assert not errors,errors
        print(f'PASS {w}: natural road fight, faceless memory, reload, no replay payout, re-opened confession',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)):
            adventure(browser,f'http://127.0.0.1:{host.server_port}',w,h)
        browser.close()
