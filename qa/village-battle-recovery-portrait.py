"""Verify that a cancelled outdoor battle releases the real mobile joystick.

Set WM_CHROME for a custom Chromium. Optionally set WM_VILLAGE_URL to the
public village page (and WM_TRUST_HOME when using a forwarding proxy).
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    url = os.getenv('WM_VILLAGE_URL', f'http://127.0.0.1:{host.server_port}/village-2d/')
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    for width, height in ((393, 852), (320, 680)):
        for mode in ('cancelled', 'restored'):
            ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True)
            page = ctx.new_page()
            errs = []
            page.on('pageerror', lambda error: errs.append(str(error)))
            state = dict(started=True, level=6, xp=72, hp=5, gold=14, horrorQuiet=True,
                         story={'healerRescued': True, 'firstNightWarningSeen': True},
                         villagePosition={'x': 13, 'y': 781, 'face': 'left'})
            init = f"""
                Math.random=()=>.13;
                if(!sessionStorage.wmRecoverySeeded){{
                  sessionStorage.wmRecoverySeeded='1';
                  localStorage.setItem('willowmere-selected-character-v1','1');
                  localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(state))});
                }}
            """
            page.add_init_script(init)
            page.route('**/combat/**', lambda route: route.fulfill(status=204))
            page.goto(url, wait_until='domcontentloaded', timeout=50000)
            page.wait_for_function("window.willowmereDiagnostics && document.querySelector('#world').dataset.hero")
            page.wait_for_timeout(500)
            cdp = ctx.new_cdp_session(page)

            def drag(dx, dy, duration):
                joystick = page.locator('#joystick').bounding_box()
                assert joystick
                x = joystick['x'] + joystick['width']/2
                y = joystick['y'] + joystick['height']/2
                for typ, points in (
                    ('touchStart', [{'x': x, 'y': y}]),
                    ('touchMove', [{'x': x+dx, 'y': y+dy}]),
                ):
                    cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': points})
                page.wait_for_timeout(duration)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

            drag(0, 60, 215)
            drag(60, 0, 1650)
            page.wait_for_function("document.body.classList.contains('encountering')")
            page.wait_for_function("sessionStorage.getItem('willowmere-first-battle-origin')")
            assert '/village-2d/' in page.url
            if mode == 'restored':
                # Chromium may choose not to cache this document. Exercise the
                # same persisted pageshow handler explicitly on the real fade.
                with page.expect_event('framenavigated') as nav:
                    page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
                assert nav.value == page.main_frame
                page.wait_for_function("document.querySelector('#world').dataset.hero")
            else:
                expect(page.get_by_text('The battle didn’t open. You can keep walking.', exact=True)).to_be_visible(timeout=11000)
                assert page.evaluate("sessionStorage.getItem('willowmere-first-battle-origin')") is None
            assert not page.evaluate("document.body.classList.contains('encountering')")
            x = page.evaluate("window.willowmereDiagnostics.heroX")
            drag(-60, 0, 320)
            page.wait_for_function("x=>window.willowmereDiagnostics.heroX<x-20", arg=x)
            assert page.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3')).gold") == 14
            assert not errs, errs
            print(f'PASS {width} {mode}: fade removed, touch walking resumed, save intact', flush=True)
            ctx.close()
    browser.close()
