"""Walk from the East Village street through Oren’s cottage to his well workroom.

WM_CHROME selects Chromium and WM_HOUSE_SHOTS saves normal gameplay screenshots.
"""
import argparse
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
kit = runpy.run_path(str(ROOT / 'qa/east-house-stories-portrait.py'))
walk = kit['walk']


def play(browser, base, width, height, returning):
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                             has_touch=True, user_agent=walk['AGENT'],
                             reduced_motion='reduce' if width == 320 else 'no-preference') as context:
        page = context.new_page()
        page.set_default_timeout(12000)
        t = kit['HouseWalk'](page, width)
        hero = walk['old_save']()
        hero['story'].update(compassMemoryTaken=True, eastBakeryLit=True)
        hero['eastVillagePosition'] = {'room': 'street', 'x': 746, 'y': 469}
        if returning:
            hero['story'].update(eastGrateRaised=True, eastSunriseFreed=True,
                                 eastHouses={'dog':'home','woodwork':dict.fromkeys(['started','platform','shelf','bench'], True)})
            hero['inventory']['girlRemedy'] = True
        walk['seed'](page, hero)
        walk['instrument_battles'](page)
        page.goto(base + '/east-village/', wait_until='domcontentloaded')
        walk['wait_room'](page, 'street')
        t.go('well', 'orenHome')
        label = 'built' if returning else 'first'
        def view(name):
            t.close()
            page.wait_for_timeout(320)
            t.shot(label + '-' + name)
        view('doorway')
        assert page.locator('[data-place=bucket]').count() == 0
        for obj in ('dogBed','orenBed','supper','oren','scratches','wetRope'):
            t.go(obj)
            if obj == 'oren':
                screen = page.get_by_role('dialog', name='Speaking with Oren')
                expect(screen).to_be_visible()
                box = screen.bounding_box()
                assert box['x'] == box['y'] == 0 and box['width'] == width and box['height'] == height
                t.say('Ask about the black-haired woman')
                expect(screen.locator('#east-line')).to_contain_text('dog cried')
                expect(screen.locator('#east-memory')).to_be_visible()
                page.wait_for_function("document.querySelector('#east-memory').naturalWidth > 0")
                t.shot(label + '-oren-speaking')
                t.say('Did you see her face?')
                expect(screen.locator('#east-choices')).to_contain_text('Tell me again')
                page.keyboard.press('Escape')
                expect(screen).not_to_be_visible()
                assert t.state()['story']['eastNera']['heard'] & 2
            view(obj)
        t.reload('orenHome')
        t.go('wellRoom','well')
        view('pump-doorway')
        assert page.locator('[data-place=dogBed]').count() == 0
        if returning:
            for obj in ('woodShelf','woodBench'):
                t.go(obj)
                view(obj)
            expect(page.locator('#east-objective')).to_contain_text('marked well steps')
            assert not t.state()['story'].get('girlTrail', {}).get('descended')
        else:
            t.go('bucket')
            assert t.state()['story']['eastBellHeard']
            t.close()
            walk['go'](page, 'weights', [], 'weights')
            walk['lift_first'](page)
            walk['wait_room'](page, 'well')
            walk['go'](page, 'weights', [], 'weights')
            walk['lift_second'](page, keyboard=False)
            t.close()
            assert t.state()['story']['eastGrateRaised']
        t.go('down','depth')
        if returning:
            assert t.state()['story']['girlTrail']['descended'] and t.state()['inventory']['girlRemedy']
        for room in ('well','orenHome','street'):
            page.locator('#east-leave').tap()
            walk['wait_room'](page, room)
            t.reload(room)
        if returning:
            assert t.houses() == hero['story']['eastHouses']
        assert not t.errors,t.errors
        print(f'PASS {width}×{height} {label}: cottage, workroom, steps, return through both doors',flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width',type=int,choices=(320,393))
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)):
            if not args.width or args.width==w:
                for returning in (False,True):
                    play(browser,f'http://127.0.0.1:{host.server_port}',w,h,returning)
        browser.close()
