"""Test the replay link against a disposable completed rescue at both phone widths."""
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
suite = runpy.run_path(str(ROOT / 'qa/pip-grate-portrait.py'))
walk = suite['basewalk']
KEY = walk['KEY']
COPY = KEY+'-slot-3'
OTHER = KEY+'-slot-2'


class ReplayWalk(suite['GrateWalk']):
    def state(self):
        return self.page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))', COPY)


def play(browser, base, size):
    w, h = size
    with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True,
            reduced_motion='reduce', user_agent=walk['AGENT']) as ctx:
        page = ctx.new_page()
        page.set_default_timeout(10000)
        def button(label):
            return page.get_by_role('button', name=label, exact=True)
        def read_original():
            return page.evaluate('keys=>keys.map(k=>localStorage.getItem(k))', [KEY, OTHER])
        t = ReplayWalk(page, w)
        page.goto(base+'/save-tools/pip/')
        expect(page.get_by_role('status')).to_contain_text('No saves in this browser')
        expect(button('Make a Pip replay copy')).to_be_disabled()
        original = walk['old_save']()
        original.update(silver=30, eastVillagePosition={'room':'depth'})
        original['story'].update(eastNera={'met':True,'heard':7},eastSunriseFreed=True,
            eastHouses={'dog':'home','pipShadow':'won','pipShadowAttempts':2,'pipGrateSeen':True,'bread':'fed',
                        'woodwork':{'platform':True}},eastSearchFocus='compass')
        page.evaluate('([one,two,hero])=>{localStorage.setItem(one,JSON.stringify(hero));localStorage.setItem(two,JSON.stringify({started:true,story:{eastHouses:{dog:"crossing"}}}));localStorage.setItem("willowmere-selected-character-v1","2");}', [KEY, OTHER, original])
        page.reload()
        saved = read_original()
        page.get_by_label('Choose a saved hero').select_option('2')
        expect(button('Make a Pip replay copy')).to_be_disabled()
        page.get_by_label('Choose a saved hero').select_option('1')
        action = button('Make a Pip replay copy')
        expect(action).to_be_in_viewport()
        action.tap()
        expect(page.get_by_role('status')).to_contain_text('ready in Slot 3')
        assert read_original() == saved
        assert page.evaluate('localStorage.getItem("willowmere-selected-character-v1")') == '2'
        expected = original.copy()
        expected.update(localSaveCopy=True,eastVillagePosition={'room':'orenHome'})
        expected['story'] = {**original['story'], 'eastSearchFocus':'dog',
            'eastHouses':{'dog':'trail','bread':'fed','woodwork':{'platform':True}}}
        assert t.state() == expected
        button('Play the copy at Oren’s cottage').tap()
        walk['wait_room'](page, 'orenHome')
        expect(page.locator('#east-track')).to_contain_text('pawprints')
        t.outside()
        t.go('pipTracks')
        t.say('56 feet')
        assert t.houses()['dog'] == 'sluice'
        t.reload('street')
        t.go('pipWheel')
        t.say('25 more')
        t.go('drain')
        expect(t.speech).to_contain_text('A shadow reaches for Pip')
        t.say('Fight the shadow')
        modal = page.locator('#east-combat')
        for i in range(3):
            a,b = map(int,re.findall(r'\d+',modal.locator('.east-equation').inner_text()))
            modal.locator(f'[data-east-value="{a*b}"]').tap()
            if i < 2:
                shield = modal.locator('.legacy-shield')
                a,b = map(int,re.findall(r'\d+',shield.locator('.legacy-shield-frame p').inner_text()))
                shield.locator(f'[data-shield-value="{a-b}"]').tap()
        modal.get_by_role('button',name='Continue').tap()
        assert t.houses()['pipShadow'] == 'won'
        t.say('Throw Pip’s lead')
        t.say('Stone 8')
        t.go('pipPlank')
        t.say('8 feet')
        t.go('well', 'orenHome')
        silver=t.state()['silver']
        t.go('dogBed')
        assert t.houses()['dog']=='home' and t.state()['silver']==silver+4
        t.reload('orenHome')
        t.go('dogBed')
        assert t.state()['silver']==silver+4
        assert 'pipGrateSeen' not in t.houses()
        t.from_cottage()
        t.inspect()
        assert t.houses()['pipGrateSeen'] and t.state()['silver']==silver+4
        t.reload('street')
        expect(t.speech).to_be_hidden()
        assert read_original() == saved and not t.errors,t.errors
        print(f'PASS {w}×{h}: no-save state, completed-only copy, original byte equality, all Pip stages, one reunion reward and independent grate clue after reload',flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        for size in ((393,852),(320,680)):
            play(browser,f'http://127.0.0.1:{host.server_port}',size)
        browser.close()
