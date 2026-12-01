"""Exercise repair miss feedback through real touch at both portrait sizes."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def tap_center(page, target):
    expect(target).to_be_visible()
    box = target.bounding_box()
    page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    base = os.getenv('WM_REPAIR_SOCKET_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True,
                                 reduced_motion='reduce' if width == 320 else 'no-preference') as ctx:
            page = ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            state = dict(started=True, horrorQuiet=True, gold=14, xp=12, inventory={'libraryRootMap': True},
                         story=dict(healerRescued=True, tavernQuestComplete=True, libraryQuestComplete=True,
                                    shopDoorOpen=True, forgeRescue='free', outfitterQuest='active', outfitterStage=0))
            page.add_init_script(f"""if(!sessionStorage.socketSeed){{
              sessionStorage.socketSeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}', {json.dumps(json.dumps(state))});
            }}""")
            page.goto(base + '/shop/', wait_until='domcontentloaded', timeout=30000)
            guide = page.locator('#repair-guide')
            expect(guide).to_have_text('Inspect the chipped swords on the left.', timeout=30000)
            guide.tap()
            bench = page.locator('.repair-bench')
            board = bench.get_by_role('button', name='Fit rivets into the buckle', exact=True)
            cue = bench.locator('.repair-instruction')
            expect(board).to_be_visible(timeout=20000)
            before = page.evaluate('k=>localStorage.getItem(k)', KEY)
            box = board.bounding_box()
            page.touchscreen.tap(box['x']+box['width']*.20, box['y']+box['height']*.72)
            expect(cue).to_have_text('Tap a glowing hole.')
            target = bench.locator('.repair-socket.target.waiting').first
            outline, animation = target.evaluate("""e => {
              const s = getComputedStyle(e,'::before');
              return [s.outlineStyle,s.animationName];
            }""")
            assert outline == 'solid'
            assert animation == ('none' if width == 320 else 'repair-find-hole')
            assert page.evaluate('k=>localStorage.getItem(k)', KEY) == before
            tap_center(page, target)
            expect(cue).to_have_text('Pick 2 rivets. Then tap a glowing hole.')
            expect(board).not_to_have_class('repair-board show-sockets')
            bench.get_by_role('button', name='2 rivets', exact=True).tap()
            tap_center(page, target)
            tap_center(page, target)
            for label in ('28 buckles', '18 buckles', 'Return the buckles'):
                bench.get_by_role('button', name=label, exact=True).tap()
            next_bench = page.get_by_role('button', name='Go to the old armour', exact=True)
            expect(next_bench).to_be_in_viewport()
            if width == 393:
                next_bench.tap()
            else:
                page.get_by_role('button', name='Close', exact=True).tap()
                page.reload(wait_until='domcontentloaded')
                expect(guide).to_have_text('Inspect the old armour on the right.')
                guide.tap()
            expect(bench.locator('#repair-title')).to_have_text('Mend the chain shirt', timeout=20000)
            after = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
            assert after['story']['outfitterStage'] == 1 and after['gold'] == 14 and after['xp'] == 12
            assert not errors, errors
            print(f'PASS {width} repair miss clue, reduced-motion behavior, no lost progress, next armour bench', flush=True)
    browser.close()
