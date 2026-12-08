"""Walk Blackwater Row at both phone sizes using only the preview's controls.

WM_CHROME selects Chromium. WM_BEND_SHOTS saves four full-viewport stills,
route evidence and measurements per size. WM_BEND_VIDEO=1 additionally saves
one continuous 393x852 recording, including the actual cottage fight.
"""
import argparse
import json
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from statistics import median, quantiles
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
walk = runpy.run_path(str(ROOT / 'qa/bell-beneath-well-portrait.py'))
RECEIPT = 'willowmere-qa-blackwater-row-v1'
WICK = (243, 102)


def wait(page, condition, timeout=16000):
    page.wait_for_function(
        '() => { const d = document.querySelector("#scene").dataset; return (' + condition + '); }',
        timeout=timeout)


def scene_state(page):
    return page.locator('#scene').evaluate('el => ({...el.dataset})')


def go(page, x_direction, y_direction, until):
    box = page.locator('#stick').bounding_box()
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    session = page.context.new_cdp_session(page)
    try:
        session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[dict(x=x, y=y)]))
        session.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[
            dict(x=x+box['width']*.4*x_direction, y=y+box['height']*.4*y_direction)]))
        wait(page, until)
    finally:
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        session.detach()


def tap_world(page, x, y):
    box = page.locator('#scene').bounding_box()
    cam = json.loads(scene_state(page)['camera'])
    assert cam['x'] < x < cam['x'] + cam['width']
    page.touchscreen.tap(box['x'] + (x-cam['x'])*box['width']/cam['width'],
                         box['y'] + (y-cam['y'])*box['height']/cam['height'])


def cottage(page):
    page.locator('#cottage').tap()
    expect(page.locator('#bend-house')).to_be_visible(timeout=16000)


def leave(page):
    page.locator('#bend-exit').tap()
    wait(page, 'd.room === "bend"')


def storage(page):
    return page.evaluate('() => ({...localStorage})')


def nonpreview(store):
    return {key: value for key, value in store.items() if not key.startswith(RECEIPT)}


def material(page, *patches):
    """Mean RGB of the same painted surfaces at the gameplay camera."""
    return page.locator('#scene').evaluate("""(canvas, patches) => {
      const cam = JSON.parse(canvas.dataset.camera), ctx = canvas.getContext('2d');
      const sx = canvas.width / cam.width, sy = canvas.height / cam.height;
      return patches.map(([wx,wy,ww,wh]) => {
        const x = Math.round((wx-cam.x)*sx), y = Math.round((wy-cam.y)*sy);
        const w = Math.round(ww*sx), h = Math.round(wh*sy);
        if (x < 0 || x+w > canvas.width || y < 0 || y+h > canvas.height)
          throw Error('Material sample outside viewport');
        const data = ctx.getImageData(x,y,w,h).data, rgb = [0,0,0];
        for (let i=0; i<data.length; i+=4) {
          for (let j=0; j<3; j++) rgb[j] += data[i+j];
        }
        return rgb.map(v => +(v/(w*h)).toFixed(2));
      });
    }""", patches)


SURFACES = [(268,465,52,13), (445,460,49,16),  # left and right sills
            (338,163,14,21), (350,205,20,3),    # facing post and its shadow
            (385,300,22,18), (70,510,47,105)]   # roof and lamp ripples


def amber(rgb):
    return rgb[0] - rgb[2]


def start_samples(page):
    page.evaluate("""() => {
      const canvas = document.querySelector('#scene');
      window.routeFrames = [];
      function observe(t) {
        const d = canvas.dataset;
        window.routeFrames.push([t, +d.heroX, JSON.parse(d.camera).x, d.drawn]);
        if (window.observeRoute) requestAnimationFrame(observe);
      }
      window.observeRoute = true;
      requestAnimationFrame(observe);
    }""")


def score_samples(page):
    rows = page.evaluate('() => { window.observeRoute = false; return window.routeFrames; }')
    ms = []
    middle = []
    for a, b in zip(rows, rows[1:]):
        if a[1] == b[1]:
            continue
        distance = abs(b[1] - a[1])
        drift = abs(b[2] - a[2])
        assert drift <= 2.5 * distance + 2.5, (a, b)
        if 'torchSpill' in b[3] and ('lampSpill' in b[3] or 'ferrySpill' in b[3]):
            ms.append(b[0] - a[0])
        if abs(b[1]) < 22:
            middle.append((b[1], b[2]))
    assert len(ms) >= 30 and len(middle) >= 4, (len(ms), middle)
    return dict(frames=len(ms), medianMs=round(median(ms), 2),
                p95Ms=round(quantiles(ms, n=100, method='inclusive')[94], 2),
                maximumMs=round(max(ms), 2), over50ms=sum(t > 50.1 for t in ms),
                joinSamples=len(middle))


def crossing(page, output=None):
    """Hold the real touch stick down the stair lane, then back over the join."""
    start_samples(page)
    go(page, -1, 0, '+d.heroX < -458')
    tap_world(page, -432, 200)  # the ferryman's visible door
    wait(page, 'Math.abs(+d.heroX + 432) < 2 && Math.abs(+d.heroY - 290) < 2')
    assert {'ferrySteps','ferryFlame','ferryWater','ferrySpill'}.issubset(
        scene_state(page)['drawn'].split(','))
    if output:
        page.screenshot(path=output / 'ferry-steps.png')
    go(page, 1, 0, '+d.heroX > 375')
    return score_samples(page)


def offscreen_pass(browser, url, settings, profile, output):
    # This profile is a snapshot of the genuine first win, taken before the
    # Shade drank the wick in the first tab. No encounter flag is manufactured.
    with browser.new_context(**settings, storage_state=profile) as ctx:
        page = ctx.new_page()
        page.goto(url)
        wait(page, 'd.ready && +d.right >= .99 && d.lamp === "lit"')
        go(page, -1, 0, '+d.heroX <= -125')
        state = scene_state(page)
        cam = json.loads(state['camera'])
        assert cam['x'] + cam['width'] < 219, cam  # whole 52px lampFlame crop is offscreen
        assert 'lampFlame' not in state['drawn'] and 'lampWater' in state['drawn'], state
        lit_water = amber(material(page, SURFACES[-1])[0])
        if output:
            page.screenshot(path=output / 'offscreen-lamp-lit.png')
        wait(page, 'd.lamp === "snuffing" && d.shadeX !== ""')
        wait(page, 'd.lamp === "out"')
        assert scene_state(page)['camera'] == state['camera']
        assert 'lampWater' not in scene_state(page)['drawn']
        dark_water = amber(material(page, SURFACES[-1])[0])
        assert lit_water - dark_water > 0.3, (lit_water, dark_water)
        if output:
            page.screenshot(path=output / 'offscreen-lamp-out.png')
        go(page, -1, 0, '+d.heroX < -458')
        go(page, 1, 0, '+d.heroX > 370')
        page.reload()
        wait(page, 'd.lamp === "out" && +d.left >= .99 && +d.right >= .99')
        dark_material = material(page, *SURFACES)
        cottage(page)
        expect(page.locator('#bend-fight')).to_be_hidden()
        return dark_material, dict(cameraRight=round(cam['x']+cam['width'], 2),
                    amberLit=round(lit_water, 2), amberOut=round(dark_water, 2))


def play(browser, base, size):
    width, height = size
    motion = 'reduce' if width == 320 else 'no-preference'
    settings = dict(viewport=dict(width=width, height=height), device_scale_factor=1,
                    is_mobile=True, has_touch=True, user_agent=walk['AGENT'], reduced_motion=motion)
    folder = os.getenv('WM_BEND_SHOTS')
    output = Path(folder) / str(width) if folder else None
    if output:
        output.mkdir(parents=True, exist_ok=True)
    record = output and width == 393 and os.getenv('WM_BEND_VIDEO') == '1'
    url = base + '/qa/blackwater-row/'
    with browser.new_context(**settings) as ctx:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        walk['seed'](page, walk['old_save']())
        page.goto(url)
        wait(page, 'd.ready && +d.left === 0 && +d.right === 0 && d.lamp === "lit"')
        initial_store = storage(page)
        assert RECEIPT not in initial_store
        initial = scene_state(page)
        surface = {}
        def shot(name):
            state = scene_state(page)
            assert all(state[k] == initial[k] for k in ('camera', 'heroX', 'heroY')), (name, state)
            surface[name] = material(page, *SURFACES)
            if output:
                page.screenshot(path=output / f'{name}.png')

        page.locator('#map-open').tap()
        expect(page.locator('#district-map')).to_be_visible()
        page.wait_for_function("document.querySelector('#east-bank').naturalWidth > 0")
        count = scene_state(page)['drawCount']
        page.wait_for_timeout(200)
        assert scene_state(page)['drawCount'] == count
        page.locator('#map-return').tap()
        wait(page, 'd.room === "bend"')
        if record:
            # The video encoder needs an even width. Allow one padding pixel
            # around the 393-CSS-pixel viewport, retaining the entire image.
            page.screencast.start(path=output / 'walkthrough.webm', size=dict(width=394, height=852), quality=94)
        page.wait_for_timeout(600)
        shot('01-before-rescue')
        cottage(page)
        page.locator('#bend-fight').tap()
        expect(page.locator('#east-combat')).to_be_visible()
        battles = []
        if record:
            page.wait_for_timeout(1200)
        walk['battle'](page, 'oven', battles)
        expect(page.locator('#bend-fight')).to_be_hidden()
        receipt = storage(page)[RECEIPT]
        assert json.loads(receipt) == {'house':'waterside-cottage', 'silver':5, 'rootwood':1}
        first_win = ctx.storage_state()
        leave(page)
        wait(page, '+d.left > .12 && +d.right < .02')
        wait(page, '+d.left === 1 && +d.right === 1 && d.lamp === "lit"')
        shot('02-windows-lit')
        wait(page, 'd.lamp === "snuffing" && d.shadeX !== ""')
        wait(page, 'd.lamp === "out" && +d.left >= .99 && +d.right >= .99')
        state = scene_state(page)
        assert not {'lampFlame', 'lampSpill', 'lampWater'}.intersection(state['drawn'].split(','))
        shot('03-lamp-snuffed')
        tap_world(page, *WICK)
        wait(page, 'd.lamp === "catching"')
        if motion == 'reduce':
            assert not {'sparks','wickPull'}.intersection(scene_state(page)['drawn'].split(','))
        wait(page, 'd.lamp === "lit"')
        # A nearby player may have stepped up to the wick. The doorway returns
        # them to the same landing and facing as the first frame.
        cottage(page)
        expect(page.locator('#bend-fight')).to_be_hidden()
        leave(page)
        shot('04-lamp-relit')
        pace = crossing(page, output)
        if record:
            page.wait_for_timeout(400)
            page.screencast.stop()
        page.reload()
        wait(page, 'd.ready && d.lamp === "lit" && +d.left >= .99 && +d.right >= .99')
        cottage(page)
        expect(page.locator('#bend-fight')).to_be_hidden()
        leave(page)
        assert storage(page)[RECEIPT] == receipt
        assert nonpreview(storage(page)) == nonpreview(initial_store)
        assert not errors, errors
    dark, measured = offscreen_pass(browser, url, settings, first_win, output)
    before, lit, _, relit = surface.values()
    for sill in (0, 1):
        assert amber(lit[sill]) > amber(before[sill]) + 6
        assert abs(amber(lit[sill]) - amber(dark[sill])) < 2
    assert amber(lit[2]) > amber(dark[2]) + 8  # post catches the lamp
    assert sum(lit[3]) < sum(dark[3]) - 8      # the post casts a shadow
    assert lit[4] == dark[4] == before[4]       # the roof behind stays cool
    assert lit[:5] == relit[:5] and abs(amber(lit[5])-amber(relit[5])) < 1
    evidence = dict(viewport=[width, height], motion=motion, camera=json.loads(initial['camera']),
                    hero=[initial['heroX'], initial['heroY']], battles=battles,
                    offscreen=measured, walking=pace)
    if output:
        (output / 'verified.json').write_text(json.dumps(evidence, indent=2)+'\n')
    print(json.dumps(evidence), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width', type=int, choices=(320,393))
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        with pw.chromium.launch(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio']) as browser:
            for size in ((393,852),(320,680)):
                if not args.width or args.width == size[0]:
                    play(browser, f'http://127.0.0.1:{host.server_port}', size)
