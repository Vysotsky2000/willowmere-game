"""Recover the actual village from an interrupted first load, without touching a real save."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
SEED = {'started': True, 'className': 'Fighter', 'hp': 4, 'xp': 32, 'gold': 13,
        'story': {'healerRescued': True}, 'inventory': {'lockpickTools': True},
        'villagePosition': {'x': 787, 'y': 544, 'face': 'down'}}
SCRIPT = '**/village-2d/forest-exploration.js*'
PAINTING = '**/village-2d/willowmere-overworld-lamps-v2.png*'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def setup(browser, width, height):
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = ctx.new_page()
    page.add_init_script(f"""if(!sessionStorage.wmStartupRetry){{
      sessionStorage.wmStartupRetry=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(SEED))});
    }}""")
    return ctx, page


def save(page):
    return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)


def open_map(page):
    page.locator('#village-map').tap(timeout=45000)
    expect(page.get_by_label('Current objective')).to_contain_text('Lantern Tavern')
    expect(page.locator('#retry-village')).to_be_hidden()


def wait_image(page):
    expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)


def failed_script(browser, base, width, height):
    ctx, page = setup(browser, width, height)
    intercepted = 0

    def fail_first(route):
        nonlocal intercepted
        intercepted += 1
        route.abort() if intercepted == 1 else route.continue_()

    page.route(SCRIPT, fail_first)
    page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
    retry = page.locator('#retry-village')
    expect(page.locator('#village-map')).to_be_disabled()
    expect(page.locator('#message')).to_have_text('The village didn’t load.')
    expect(retry).to_be_in_viewport()
    expect(page.locator('#retry-map')).to_be_hidden()
    assert min(retry.bounding_box()['width'], retry.bounding_box()['height']) >= 44
    assert save(page) == SEED
    if folder := os.getenv('WM_START_RETRY_SHOTS'):
        page.screenshot(path=Path(folder) / f'{width}-village-retry.png')
    retry.tap()
    wait_image(page)
    open_map(page)
    assert intercepted >= 2
    state = save(page)
    assert all(state.get(k) == SEED[k] for k in ('xp', 'gold', 'hp'))
    assert state['story'].get('healerRescued') and state['inventory'].get('lockpickTools')
    ctx.close()
    print(f'PASS {width}px: interrupted script shows Retry village, restored game/map and preserved saved progress')


def slow_script(browser, base):
    ctx, page = setup(browser, 320, 680)
    held = []
    page.route(SCRIPT, lambda route: held.append(route))
    page.goto(base + '/village-2d/', wait_until='commit', timeout=65000)
    retry = page.locator('#retry-village')
    expect(retry).to_be_visible(timeout=35000)
    expect(page.locator('#message')).to_have_text('Taking longer than usual.')
    assert held
    for route in held:
        route.continue_()
    wait_image(page)
    expect(retry).to_be_hidden()
    expect(page.locator('#message')).not_to_have_text('Taking longer than usual.')
    open_map(page)
    ctx.close()
    print('PASS 320px: slow load offers a choice and clears itself when the script arrives')


def painting_retry(browser, base):
    ctx, page = setup(browser, 393, 852)
    count = 0

    def fail_painting_twice(route):
        nonlocal count
        count += 1
        route.abort() if count <= 2 else route.continue_()

    page.route(PAINTING, fail_painting_twice)
    page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
    retry_map = page.locator('#retry-map')
    expect(retry_map).to_be_visible(timeout=45000)
    expect(page.locator('#retry-village')).to_be_hidden()
    retry_map.tap()
    wait_image(page)
    expect(retry_map).to_be_hidden()
    open_map(page)
    ctx.close()
    print('PASS 393px: painting-only failure still uses the existing Retry map, not Retry village')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_START_RETRY_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        failed_script(browser, base, w, h)
    slow_script(browser, base)
    painting_retry(browser, base)
    browser.close()
