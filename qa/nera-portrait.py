"""Use the on-map people and both dialogue branches in a disposable East Village save."""
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
bell=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))
shots=Path(os.environ.get('WM_NERA_SHOTS','/tmp'))
shots.mkdir(parents=True,exist_ok=True)

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        hero=bell['old_save']()
        hero['story'].update(compassMemoryTaken=True,eastBakeryLit=True,eastBellHeard=True,
                             eastGrateRaised=True,eastGuardianDefeated=True,eastSunriseFreed=True)
        for start, target in [({'room':'street','x':500,'y':205},'gate'),({'room':'street','x':490,'y':505},'nera')]:
            hero['eastVillagePosition']=start
            bell['seed'](page,hero)
            page.goto(base+'/east-village/',wait_until='domcontentloaded')
            bell['wait_room'](page,'street')
            if target=='nera':
                page.wait_for_function("performance.getEntriesByName(location.origin+'/east-village/art/nera-standing.svg').length>0")
            page.locator(f'[data-place="{target}"]').tap()
            line=page.locator('#east-line')
            if target=='gate':
                expect(line).to_contain_text('You brought light back')
                bell['button'](page,'Ask about the woman').tap()
                expect(line).to_contain_text('People are afraid')
                continue
            expect(line).to_contain_text('A Shade stole the light from my hair.')
            expect(page.get_by_alt_text('Nera, with long pitch-black hair')).to_be_visible()
            page.wait_for_function("document.querySelector('#east-memory')?.naturalWidth>0")
            page.screenshot(path=shots/f'nera-intro-{w}.png')
            bell['button'](page,'What did it take from others?').tap()
            expect(line).to_contain_text('I was lucky.')
            expect(bell['button'](page,'Do you mean Dolin?')).to_be_visible()
            expect(bell['button'](page,'The singer who lost her voice?')).to_be_visible()
            bell['button'](page,'Do you mean Dolin?' if w==393 else 'The singer who lost her voice?').tap()
            expect(line).to_contain_text('people’s compassion')
            bell['button'](page,'How?').tap()
            expect(line).to_contain_text('You don’t need magic')
            expect(line).to_contain_text('what fear can do')
            page.screenshot(path=shots/f'nera-story-{w}.png')
            current=bell['state'](page)
            assert current['story']['eastSunriseFreed'] and current['story']['compassMemoryTaken']
            assert current['inventory']==hero['inventory']
            assert current['xp']==hero['xp']
            assert current['gold']==hero['gold']
            page.reload(wait_until='domcontentloaded')
            bell['wait_room'](page,'street')
            expect(page.locator('[data-place="nera"]')).to_be_visible()
            page.locator('[data-place="nera"]').tap()
            expect(line).to_contain_text('A Shade stole the light from my hair.')
        assert not errors, errors
        print(f'PASS {w}: Edra’s rumor, actual woman, a dialogue branch and clean replay',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)): play(browser,f'http://127.0.0.1:{host.server_port}',w,h)
        browser.close()
