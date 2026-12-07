"""Build all three Oren plans by touch and verify the saved room and old story."""
from functools import partial
from http.server import ThreadingHTTPServer
import os,runpy
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
kit=runpy.run_path(str(ROOT/'qa/east-house-stories-portrait.py'))
walk=kit['walk']; HouseWalk=kit['HouseWalk']

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
        user_agent=walk['AGENT'],reduced_motion='reduce' if w==320 else 'no-preference') as c:
        page=c.new_page(); page.set_default_timeout(12000)
        t=HouseWalk(page,w)
        hero=walk['old_save']()
        hero['story'].update(eastBakeryLit=True,eastGrateRaised=True,eastSunriseFreed=True,eastHouses={'dog':'home','bread':'fed'})
        hero['inventory']['eastRootwood']=9
        hero['eastVillagePosition']={'room':'well'}
        walk['seed'](page,hero)
        page.goto(base+'/east-village/',wait_until='domcontentloaded')
        walk['wait_room'](page,'well')
        expect(page.locator('[data-place=woodShelf]')).to_be_hidden()
        expect(page.locator('[data-place=woodBench]')).to_be_hidden()
        t.go('exit','orenHome')
        for idx,(key,answer,wrong,left) in enumerate([('platform','28','24',7),('shelf','24','21',4),('bench','56','48',0)]):
            t.go('oren')
            t.say('Build with rootwood')
            t.illustrated()
            expect(t.speech).to_contain_text(str([9,7,4][idx])+' pieces carried')
            t.say('Lay out the pieces')
            diagram=t.speech.locator(f'.rootwood-plan svg[data-plan="{key}"]')
            expect(diagram).to_be_visible()
            words=diagram.text_content()
            for word in {'platform':['Beam','Pin (peg)','7 beams','4 pins each'],
                         'shelf':['9 lb','8 lb','7 lb'],
                         'bench':['8 units','7 units','1 square']}[key]:
                assert word in words,(key,words)
            assert not page.locator('#east-memory').is_visible()
            assert diagram.bounding_box()['width']>=250
            assert t.speech.evaluate('(s)=>s.scrollHeight <= s.clientHeight+1')
            t.shot('rootwood-plan-'+key)
            t.say(wrong)
            expect(t.speech.locator('.house-puzzle-hint')).to_contain_text('won’t fit')
            assert t.state()['inventory']['eastRootwood']==[9,7,4][idx]
            if idx==0:
                t.reload('orenHome')
                t.go('oren')
                t.say('Build with rootwood')
                t.say('Lay out the pieces')
            t.say(answer)
            expect(t.speech.get_by_role('button',name='See it in the room')).to_be_visible()
            assert t.state()['inventory']['eastRootwood']==left
            assert t.houses()['woodwork'][key] is True
            t.say('See it in the room')
            expect(t.speech).to_be_hidden()
            destination='orenHome' if key=='platform' else 'well'
            walk['wait_room'](page,destination)
            page.wait_for_timeout(1500)
            t.shot('rootwood-'+key)
            t.reload(destination)
            if key=='shelf':t.go('exit','orenHome')
            assert t.state()['inventory']['eastRootwood']==left and t.houses()['woodwork'][key]
        t.go('woodBench')
        expect(t.speech).to_contain_text('seat to take off wet boots')
        t.go('woodShelf')
        expect(t.speech).to_contain_text('rope is drying')
        assert t.houses()['bread']=='fed' and t.houses()['dog']=='home'
        assert not t.errors,t.errors
        print(f'PASS {w}: three furniture plans, wrong answers free, reload and existing favors preserved',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        base=os.getenv('WM_ROOTWOOD_BASE',f'http://127.0.0.1:{host.server_port}')
        for w,h in [(393,852),(320,680)]:
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,base,w,h)
        browser.close()
