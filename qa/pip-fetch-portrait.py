"""Play fetch with the real cottage controls in two disposable touch profiles."""
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
walk = runpy.run_path(str(ROOT / 'qa/bell-beneath-well-portrait.py'))
KEY = walk['KEY']
OTHER = KEY + '-slot-2'


def play(browser, base, w, h):
    with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True,
                             user_agent=walk['AGENT']) as ctx:
        p = ctx.new_page()
        p.set_default_timeout(9000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        assert not os.getenv('WM_COMPLETED_SAVE'), 'Use the built-in disposable saves here.'
        save = walk['old_save']()
        save.update(silver=19, eastVillagePosition={'room': 'orenHome'})
        # One hero comes straight from the reunion. The other already sat by the fire.
        save['story'].update(eastSunriseFreed=True, eastHouses={'dog': 'home', 'bread': 'fed'},
                             pipNight={'stage': 'sella'} if w == 393 else {'stage': 'finished', 'hearth': 'hand'})
        walk['seed'](p, save)
        p.goto(base + '/east-village/')
        p.evaluate('key=>localStorage.setItem(key, JSON.stringify({started:true,silver:5}))', OTHER)
        field = p.locator('#pip-fetch')

        def button(name):
            return walk['button'](p, name)

        def raw_saves():
            return p.evaluate('ks=>ks.map(k=>localStorage.getItem(k))', [KEY, OTHER])

        def shot(name):
            if folder := os.getenv('WM_FETCH_SHOTS'):
                Path(folder).mkdir(parents=True, exist_ok=True)
                p.screenshot(path=Path(folder) / f'{w}-{name}.png')

        def phase(name):
            expect(field).to_have_attribute('data-phase', name, timeout=6000)

        def enter():
            walk['wait_room'](p, 'orenHome')
            walk['go'](p, 'oren', [], 'speech')
            walk['viewport'](p, button('Play fetch'))
            shot('01-oren')
            before = raw_saves()
            button('Play fetch').tap()
            phase('ready')
            assert raw_saves() == before
            return before

        def answer():
            equation = field.locator('.pf-length').inner_text()
            a, op, b = equation.split()
            assert op in ['+', '−']
            return int(a) + int(b) if op == '+' else int(a) - int(b)

        def drag(n, cancel=False):
            def centre(target):
                box = target.bounding_box()
                return (box['x'] + box['width']/2, box['y'] + box['height']/2)

            # Send touch contacts through Chromium's input pipeline, including
            # movement and cancellation, so pointer capture is exercised.
            start = centre(button('Pick up the stick'))
            end = centre(button(f'Throw {n} steps'))
            finger = ctx.new_cdp_session(p)
            try:
                for i in range(6):
                    x, y = (a+(b-a)*i/5 for a, b in zip(start, end))
                    finger.send('Input.dispatchTouchEvent', dict(type='touchMove' if i else 'touchStart',
                                                                 touchPoints=[{'x': x, 'y': y}]))
                if not cancel:
                    shot('07-drag')
                finger.send('Input.dispatchTouchEvent', dict(type='touchCancel' if cancel else 'touchEnd',
                                                             touchPoints=[]))
            finally:
                finger.detach()

        def throw(n):
            target = button(f'Throw {n} steps')
            walk['viewport'](p, target)
            target.tap()
            phase('flight')

        before = enter()
        for target in field.locator('button:visible').all():
            walk['viewport'](p, target)
            box = target.bounding_box()
            assert min(box['width'], box['height']) >= 44
        shot('02-ready')
        drag(6, cancel=True)
        phase('ready')
        expect(button('Pick up the stick')).to_have_attribute('aria-pressed', 'false')
        for n, hint in [(3, 'Too short'), (9, 'Too far')]:
            throw(n)
            phase('bounce')
            shot('03-miss-' + str(n))
            phase('ready')
            expect(field.locator('.pf-note')).to_contain_text(hint)
            assert answer() == 6
        for index in range(3):
            n = answer()
            if index == 1:
                button('Pick up the stick').tap()
                expect(button('Pick up the stick')).to_have_attribute('aria-pressed', 'true')
                shot('07-aim')
            if index == 2:
                drag(n)
                phase('flight')
            else:
                throw(n)
            if not index:
                p.wait_for_timeout(270)
                shot('04-flight')
            phase('catch')
            if not index:
                shot('05-catch')
                phase('bring')
                p.wait_for_timeout(310)
                shot('06-return')
            phase('ready')
            if index < 2:
                assert field.locator('.pf-length').inner_text().startswith(str(n)+' ')
        expect(field.locator('.pf-count')).to_contain_text('3 / 3')
        shot('08-friends')
        button('Play again').tap()
        expect(field.locator('.pf-count')).to_contain_text('0 / 3')
        throw(answer())
        button('Leave').tap()
        expect(field).to_have_count(0)
        assert raw_saves() == before
        before = enter()
        throw(3)
        p.reload()
        walk['wait_room'](p, 'orenHome')
        expect(field).to_have_count(0)
        assert raw_saves() == before
        before = enter()
        p.go_back()
        expect(field).to_have_count(0)
        assert raw_saves() == before
        p.emulate_media(reduced_motion='reduce')
        before = enter()
        throw(answer())
        phase('catch')
        phase('ready')
        p.keyboard.press('Escape')
        expect(field).to_have_count(0)
        assert raw_saves() == before
        assert not p.locator('#east-world').evaluate('node=>node.inert')
        p.locator('#east-leave').tap()
        walk['wait_room'](p, 'street')
        now = walk['state'](p)
        assert now['story']['pipNight'] == save['story']['pipNight']
        assert now['silver'] == save['silver'] and now['xp'] == save['xp']
        assert not errors, errors
        print('PASS', w, h, 'Tap, aim, drag, cancel, both misses, catches, replay, leave, reload, Back, reduced motion, identical saves.', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(walk['Quiet'], directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
        for size in ((393, 852), (320, 680)):
            play(browser, f'http://127.0.0.1:{host.server_port}', *size)
        browser.close()
