"""Follow four witnesses through normal East Village touch routes, then meet Nera."""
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
        errors=[]; battles=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        hero=bell['old_save']()
        hero['story'].update(compassMemoryTaken=True,eastBakeryLit=True,eastBellHeard=True,
                             eastGrateRaised=True,eastGuardianDefeated=True,eastSunriseFreed=True)
        hero['eastVillagePosition']={'room':'street','x':620,'y':514}
        bell['seed'](page,hero)
        bell['instrument_battles'](page)
        page.goto(base+'/east-village/',wait_until='domcontentloaded')
        bell['wait_room'](page,'street')
        actor=page.locator('[data-place=nera]')
        line=page.locator('#east-line')
        side=page.get_by_label('Optional objective')
        button=lambda name:bell['button'](page,name)
        def walk(place,result):
            if page.locator('#east-speech').is_visible():page.locator('#east-hush').tap()
            bell['go'](page,place,battles,result)
            print(f'{w}: reached {place}',flush=True)
        def rumor():
            button('Ask about the black-haired woman').tap()
        def picture(witness):
            memory=page.locator('#east-memory')
            expect(memory).to_have_attribute('src', f'/east-village/art/homes/rumor-{witness}.svg')
            page.wait_for_function("document.querySelector('#east-memory').naturalWidth>0")
            bell['viewport'](page,page.locator('#east-speech'))
            page.screenshot(path=shots/f'rumor-{witness}-{w}.png')
        def checkpoint(room):
            page.reload(wait_until='domcontentloaded');bell['wait_room'](page,room)
        def matters(s):
            return {k:v for k,v in s['story'].items() if k not in ('eastStreetWins','eastVisited','eastNera','girlTrail')}
        expect(actor).to_be_hidden()
        assert page.evaluate("!performance.getEntriesByName(location.origin+'/east-village/art/nera-standing.svg').length")
        expect(side).to_be_hidden()
        bell['go'].__globals__['APPROACH'][('street','gate')]=[(590,491),(550,443),(524,372),(530,254),(531,187)]
        walk('gate','speech')
        expect(line).to_contain_text('You brought light back')
        # The missing-girl storyline keeps its own action alongside these rumors.
        expect(button('Ask about the girl')).to_be_visible()
        rumor()
        expect(line).to_contain_text('Ask Brina')
        expect(button('I’ll confront her')).to_have_count(0)
        expect(side).to_contain_text('Ask Brina')
        expect(actor).to_be_hidden()

        bell['go'].__globals__['APPROACH'][('street','bakery')]=[(527,316),(513,404),(464,461),(422,465),(387,435)]
        walk('bakery','bakery')
        bell['wait_room'](page,'bakery')
        walk('brina','speech')
        rumor()
        expect(line).to_contain_text('Black hair filled my doorway.')
        picture('brina')
        button('Did she touch the flame?').tap()
        expect(line).to_contain_text('I never saw a hand.')
        assert bell['state'](page)['story']['eastNera']['heard']==1
        checkpoint('bakery')
        expect(side).to_contain_text('Ask Oren')
        walk('brina','speech')
        rumor()
        assert bell['state'](page)['story']['eastNera']['heard']==1
        page.locator('#east-leave').tap()
        bell['wait_room'](page,'street')
        bell['go'].__globals__['APPROACH'][('street','well')]=[(445,474),(520,495),(600,494),(690,465),(764,463)]
        walk('well','orenHome')
        bell['wait_room'](page,'orenHome')
        walk('oren','speech')
        rumor()
        expect(line).to_contain_text('My dog cried.')
        picture('oren')
        assert bell['state'](page)['story']['eastNera']['heard']==3
        page.locator('#east-leave').tap()
        bell['wait_room'](page,'street')
        bell['go'].__globals__['APPROACH'][('street','sella')]=[(705,479),(622,486),(534,494),(445,480),(352,496),(230,500),(151,459),(96,390),(80,320),(122,238)]
        walk('sella','speech')
        rumor()
        expect(line).to_contain_text('I kept it barred.')
        picture('sella')
        assert bell['state'](page)['story']['eastNera']['heard']==7
        expect(actor).to_be_hidden()
        assert page.evaluate("!performance.getEntriesByName(location.origin+'/east-village/art/nera-standing.svg').length")
        expect(side).to_contain_text('Take the warnings to Edra')

        bell['go'].__globals__['APPROACH'][('street','gate')]=[(95,322),(111,402),(167,458),(260,509),(351,486),(446,471),(494,447),(524,372),(530,254),(531,187)]
        walk('gate','speech')
        rumor()
        expect(button('I’ll confront her')).to_be_visible()
        expect(actor).to_be_hidden()
        button('Not now').tap()
        expect(actor).to_be_hidden()
        walk('gate','speech')
        rumor()
        button('I’ll confront her').tap()
        expect(line).to_contain_text('Take my torch.')
        expect(side).to_contain_text('south of Oren’s cottage')
        page.screenshot(path=shots/f'nera-assigned-{w}.png')
        checkpoint('street')
        expect(side).to_contain_text('Confront the woman')
        assert 'met' not in bell['state'](page)['story']['eastNera']
        bell['go'].__globals__['APPROACH'][('street','nera')]=[(526,330),(510,420),(524,475),(580,492),(621,512)]
        walk('nera','speech')
        expect(line).to_contain_text('drive me out, too?')
        expect(page.get_by_alt_text('Nera, with long pitch-black hair')).to_have_count(0)
        page.screenshot(path=shots/f'nera-shadow-{w}.png')
        before=bell['state'](page)
        button('Lift your torch').tap()
        expect(line).to_contain_text('A Shade stole the light from my hair.')
        expect(page.get_by_alt_text('Nera, with long pitch-black hair')).to_be_visible()
        page.wait_for_function("document.querySelector('#east-memory')?.naturalWidth>0")
        expect(side).to_be_hidden()
        page.screenshot(path=shots/f'nera-reveal-{w}.png')
        button('Did you carry a compass?').tap()
        expect(line).to_contain_text('before that girl was born')
        button('Tell me again').tap()
        button('What did it take from others?').tap()
        expect(line).to_contain_text('I was lucky.')
        button('Do you mean Dolin?' if w==393 else 'The singer who lost her voice?').tap()
        expect(line).to_contain_text('people’s compassion')
        button('How?').tap()
        expect(line).to_contain_text('Now I hear the bolts slide shut.')
        s=bell['state'](page)
        assert s['story']['eastNera']['met'] and s['story']['eastNera']['heard']==7
        assert matters(s)==matters(before)
        for key in ('gold','silver','xp','inventory'):assert s.get(key)==before.get(key),(key,s,before)
        checkpoint('street')
        expect(side).to_be_hidden()
        walk('nera','speech')
        expect(line).to_contain_text('A Shade stole the light from my hair.')
        assert not errors, errors
        print(f'PASS {w}: no early actor, three corroborating rumors, Edra, persistent approach, no-combat reveal, dialogue and replay',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options={'executable_path':os.environ.get('WM_CHROME'),'args':['--mute-audio']}
        if os.environ.get('WM_NERA_BASE'):
            options['proxy']={'server':os.environ['HTTPS_PROXY']}
        browser=pw.chromium.launch(**options)
        for w,h in ((393,852),(320,680)):
            if os.environ.get('WM_NERA_SIZE',str(w))==str(w):
                play(browser,os.environ.get('WM_NERA_BASE',f'http://127.0.0.1:{host.server_port}'),w,h)
        browser.close()
