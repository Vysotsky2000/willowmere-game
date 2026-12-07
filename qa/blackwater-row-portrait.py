"""Play the culvert rescue on two touch viewports, without writing a real hero.

WM_CHROME selects Chromium. Set WM_BEND_SHOTS to a directory for the four
same-camera PNGs. WM_BEND_VIDEO=1 additionally records the two outdoor takes
with Playwright's screencast/ffmpeg support. Run from any working directory.
"""
import argparse
import json
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
walk = runpy.run_path(str(ROOT / 'qa/bell-beneath-well-portrait.py'))
RECEIPT = 'willowmere-qa-blackwater-row-v1'
LAMP_WICK = (243, 102)


def stick(page, direction, duration):
    box = page.locator('#stick').bounding_box()
    session = page.context.new_cdp_session(page)
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    try:
        session.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        session.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x+box['width']*.38*direction,'y':y}]})
        page.wait_for_timeout(duration)
        session.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    finally:
        session.detach()


def play(browser, base, size):
    width, height = size
    with browser.new_context(viewport=dict(width=width,height=height),device_scale_factor=1,
                             is_mobile=True,has_touch=True,user_agent=walk['AGENT']) as ctx:
        page = ctx.new_page()
        page.set_default_timeout(12000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        walk['seed'](page, walk['old_save']())
        page.goto(base + '/qa/blackwater-row/')
        scene = page.locator('#scene')
        def wait(predicate, timeout=12000):
            page.wait_for_function(
                '() => { const d = document.querySelector("#scene").dataset; return (' + predicate + '); }',timeout=timeout)
        def light_state():
            return scene.evaluate('c=>({...c.dataset})')
        def saved(key):
            return page.evaluate('key=>localStorage.getItem(key)',key)
        wait('d.camera && d.room === "bend" && d.lamp === "lit"')
        old = saved(walk['KEY'])
        camera = json.loads(scene.get_attribute('data-camera'))
        folder = os.getenv('WM_BEND_SHOTS')
        output = Path(folder) / str(width) if folder else None
        if output:
            output.mkdir(parents=True,exist_ok=True)
        if output:
            (output / 'frame.json').write_text(json.dumps({'camera':camera,'canvas':scene.bounding_box()}))
        record = output and os.getenv('WM_BEND_VIDEO') == '1'
        def shot(name):
            assert json.loads(scene.get_attribute('data-camera')) == camera, light_state()
            if output:
                page.screenshot(path=output / f'{name}.png')
        def begin(take):
            if record: page.screencast.start(path=output / f'{take}.webm',size=dict(width=width,height=height),quality=92)
        def end():
            if record: page.screencast.stop()
        def tap_world(x,y):
            box = scene.bounding_box()
            frame = json.loads(scene.get_attribute('data-camera'))
            page.touchscreen.tap(box['x'] + (x-frame['x'])*box['width']/frame['width'],
                                 box['y'] + (y-frame['y'])*box['height']/frame['height'])
        def house():
            page.locator('#cottage').tap()
            expect(page.locator('#bend-house')).to_be_visible(timeout=16000)
        def paused():
            count = scene.get_attribute('data-draw-count')
            assert count is not None
            page.wait_for_timeout(220)
            assert scene.get_attribute('data-draw-count') == count, light_state()

        wait('+d.left === 0 && +d.right === 0')
        page.locator('#map-open').tap()
        expect(page.locator('#district-map')).to_be_visible()
        page.wait_for_function("document.querySelector('#east-bank').naturalWidth > 0")
        paused()
        page.locator('#map-return').tap()
        wait('d.room === "bend"')
        begin('before')
        page.wait_for_timeout(1100)
        shot('01-before')
        page.wait_for_timeout(650)
        end()
        house()
        paused()
        page.locator('#bend-fight').tap()
        expect(page.locator('#east-combat')).to_be_visible()
        paused()
        battles = []
        walk['battle'](page,'oven',battles)
        expect(page.locator('#bend-fight')).to_be_hidden()
        receipt = saved(RECEIPT)
        assert json.loads(receipt) == {'house':'waterside-cottage','silver':5,'rootwood':1}
        begin('rescue-to-relight')
        page.locator('#bend-exit').tap()
        wait('+d.left > .1 && +d.right < .02')
        starting_x = float(scene.get_attribute('data-hero-x'))
        stick(page, 1, 150)
        assert float(scene.get_attribute('data-hero-x')) > starting_x + 2
        wait('+d.left >= .99 && +d.right >= .99 && d.lamp === "lit"')
        page.wait_for_timeout(330)
        shot('02-rescued')
        wait('d.lamp === "snuffing"',16000)
        assert scene.get_attribute('data-shade-x')
        wait("d.drawn.includes('wickPull')")
        page.wait_for_timeout(680)
        shot('03-shade')
        wait('d.lamp === "out"')
        assert not {'lampFlame','lampSpill','lampWater'}.intersection(scene.get_attribute('data-drawn').split(','))
        wait('+d.left >= .99 && +d.right >= .99')
        # Copy the naturally extinguished state to a fresh tab for the dark-lane test.
        dark_profile = ctx.storage_state()
        if output:
            page.screenshot(path=output / 'lamp-fully-out.png')
        wait("d.shadeX === ''")
        tap_world(*LAMP_WICK)
        wait('d.lamp === "catching"')
        page.wait_for_timeout(560)
        assert {'heroReach', 'sparks'}.issubset(scene.get_attribute('data-drawn').split(','))
        shot('04-relight')
        wait('d.lamp === "lit"')
        page.wait_for_timeout(850)
        end()
        house()
        expect(page.locator('#bend-fight')).to_be_hidden()
        page.locator('#bend-exit').tap()
        wait('+d.left >= .99 && +d.right >= .99')
        page.reload()
        wait('d.lamp === "lit" && +d.left >= .99 && +d.right >= .99')
        house()
        expect(page.locator('#bend-fight')).to_be_hidden()
        page.locator('#bend-exit').tap()
        expect(scene).to_have_attribute('data-room','bend')
        wait("d.drawn.includes('lampWater')")
        stick(page,1,3500)
        drawn = scene.get_attribute('data-drawn').split(',')
        assert 'lampWater' not in drawn and float(json.loads(scene.get_attribute('data-camera'))['x']) > 140, drawn
        assert saved(RECEIPT) == receipt and saved(walk['KEY']) == old
        assert not errors,errors
        with browser.new_context(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True,
                                 user_agent=walk['AGENT'],storage_state=dark_profile) as dark_ctx:
            dark = dark_ctx.new_page()
            dark.goto(base + '/qa/blackwater-row/')
            dark_scene = dark.locator('#scene')
            expect(dark_scene).to_have_attribute('data-lamp','out')
            expect(dark_scene).to_have_attribute('data-room','bend')
            assert float(dark_scene.get_attribute('data-left')) >= .99
            assert float(dark_scene.get_attribute('data-right')) >= .99
            stick(dark,-1,2300)
            west = float(dark_scene.get_attribute('data-hero-x'))
            stick(dark,1,5500)
            east = float(dark_scene.get_attribute('data-hero-x'))
            assert east - west > 400, (west,east)
            assert dark_scene.get_attribute('data-room') == 'bend'
            expect(dark_scene).to_have_attribute('data-lamp','out')
            dark.locator('#cottage').tap()
            expect(dark.locator('#bend-house')).to_be_visible(timeout=16000)
            expect(dark.locator('#bend-fight')).to_be_hidden()
        print(f'PASS {width}×{height}: rescue, separate windows, passing Shade, wick touch, revisit and reload. {battles}',flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width',type=int,choices=(320,393))
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        with pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio']) as browser:
            for size in ((393,852),(320,680)):
                if not args.width or args.width == size[0]: play(browser,f'http://127.0.0.1:{host.server_port}',size)
