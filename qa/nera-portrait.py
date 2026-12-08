"""Follow three accusations to Edra and Nera, then revisit the quest on older saves."""
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
kit=runpy.run_path(str(ROOT/'qa/east-house-stories-portrait.py'))
bell=kit['walk']
shots=Path(os.environ.get('WM_NERA_SHOTS','/tmp'))
shots.mkdir(parents=True,exist_ok=True)

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(12000)
        t=kit['HouseWalk'](page,w)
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
            t.go(place,None if result=='speech' else result)
            print(f'{w}: reached {place}',flush=True)
        def rumor():
            button('Ask about the black-haired woman').tap()
        def picture(witness):
            memory=page.locator('#east-memory')
            assert memory.evaluate('img => new URL(img.src).pathname') == f'/east-village/art/homes/rumor-{witness}.svg'
            memory.evaluate('img => img.decode()')
            t.illustrated()
            page.screenshot(path=shots/f'rumor-{witness}-{w}.png')
        def checkpoint(room):
            page.reload(wait_until='domcontentloaded');bell['wait_room'](page,room)
        def matters(s):
            return {k:v for k,v in s['story'].items() if k not in ('eastStreetWins','eastVisited','eastNera')}
        expect(actor).to_be_hidden()
        assert page.evaluate("!performance.getEntriesByName(location.origin+'/east-village/art/nera-standing.svg').length")
        expect(side).to_be_hidden()
        walk('gate','speech')
        expect(line).to_contain_text('You brought light back')
        # The missing-girl storyline keeps its own action alongside these rumors.
        expect(button('Have you seen my sister?')).to_be_visible()
        rumor()
        expect(line).to_contain_text('Ask Brina')
        expect(button('I’ll confront her')).to_have_count(0)
        expect(side).to_contain_text('Ask Brina')
        expect(actor).to_be_hidden()

        order=('brina','oren','sella') if w==393 else ('sella','oren','brina')
        bits={'brina':1,'oren':2,'sella':4}
        heard=0
        for witness in order:
            if witness=='brina': walk('bakery','bakery')
            if witness=='oren': walk('well','orenHome')
            walk(witness,'speech')
            rumor()
            picture(witness)
            if witness=='oren':
                screen=page.get_by_role('dialog',name='Speaking with Oren')
                expect(screen).to_be_visible()
                expect(line).to_have_text('She took Pip. His pawprints go toward the drains.')
                button('Did you see her take Pip?').tap()
                expect(line).to_have_text('No. I saw her by the well. Then Pip was gone.')
                page.screenshot(path=shots/f'oren-question-{w}.png')
                button('Go on').tap()
                expect(line).to_have_text('You didn’t see her. The creatures changed her. Who else could it have been?')
                page.screenshot(path=shots/f'oren-lowered-voice-{w}.png')
                page.keyboard.press('Escape')
                expect(screen).not_to_be_visible()
                expect(page.locator('#east-track')).to_contain_text('pawprints')
            elif witness=='brina':
                expect(line).to_contain_text('She put my oven out.')
                button('What happened to the fire?').tap()
                expect(line).to_contain_text('It came out cold.')
            else:
                expect(line).to_contain_text('She tried to break into my workshop.')
                button('What did you hear?').tap()
                expect(line).to_contain_text('the bar bent against my hands.')
            heard |= bits[witness]
            assert t.state()['story']['eastNera']['heard']==heard
            expect(actor).to_be_hidden()
            room={'brina':'bakery','oren':'orenHome','sella':'street'}[witness]
            checkpoint(room)
            walk(witness,'speech')
            rumor()
            assert t.state()['story']['eastNera']['heard']==heard
            t.close()
            if room!='street': t.outside()
        expect(actor).to_be_hidden()
        assert page.evaluate("!performance.getEntriesByName(location.origin+'/east-village/art/nera-standing.svg').length")
        expect(side).to_contain_text('Take the warnings to Edra')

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
        assert not t.errors,t.errors
        print(f'PASS {w}: no early actor, three remembered accusations, Edra, persistent approach, no-combat reveal, dialogue and replay',flush=True)

def returning(browser,base,w,h):
    # These are old, independently seeded saves with no in-progress rescue.
    for home in (True,False):
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True) as context:
            page=context.new_page()
            t=kit['HouseWalk'](page,w)
            hero=bell['old_save']()
            hero.update(silver=17,eastVillagePosition={'room':'orenHome','x':240,'y':528})
            hero['story'].update(eastBakeryLit=True,compassMemoryTaken=True,girlTrail={'alchemist':True})
            if home:
                hero['story']['eastHouses']={'dog':'home','bread':'fed'}
            else:
                hero['story']['eastNera']={'heard':7,'sent':True,'met':True}
            bell['seed'](page,hero)
            page.goto(base+'/east-village/',wait_until='domcontentloaded')
            bell['wait_room'](page,'orenHome')
            t.go('oren')
            t.say('Ask about the black-haired woman')
            if not home:
                expect(t.speech).to_contain_text('leave my door open for her')
                t.say('What did you remember?')
            t.say('Did you see her take Pip?')
            t.say('Go on')
            expect(t.speech.get_by_role('button',name='I’ll follow the pawprints')).to_have_count(0)
            t.reload('orenHome')
            if home:
                t.go('dogBed')
                expect(t.speech).to_contain_text('Pip is home')
                t.go('oren')
                t.say('Ask about Pip')
                expect(t.speech).to_contain_text('Pip is home')
            else:
                expect(page.locator('#east-side')).to_be_hidden()
                assert t.state()['story']['eastNera']==hero['story']['eastNera']
            assert t.houses()==hero['story'].get('eastHouses',{})
            assert t.state()['silver']==17
            assert t.state()['story']['girlTrail']==hero['story']['girlTrail']
            assert not t.errors,t.errors
    print(f'PASS {w}: returning with Pip home or Nera already met',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options={'executable_path':os.environ.get('WM_CHROME'),'args':['--mute-audio']}
        if os.environ.get('WM_NERA_BASE'):
            options['proxy']={'server':os.environ['HTTPS_PROXY']}
        browser=pw.chromium.launch(**options)
        for w,h in ((393,852),(320,680)):
            if os.environ.get('WM_NERA_SIZE',str(w))==str(w):
                base=os.environ.get('WM_NERA_BASE',f'http://127.0.0.1:{host.server_port}')
                play(browser,base,w,h)
                returning(browser,base,w,h)
        browser.close()
