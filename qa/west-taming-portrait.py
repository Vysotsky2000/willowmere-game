"""Play the horse rescue puzzles through real trail and riding lesson."""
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


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def approach(page, label):
    go = page.locator('#go')
    if go.inner_text() != label:
        go.tap(timeout=45000)
    expect(go).to_have_text(label, timeout=45000)
    go.tap()


def shot(page, width, name):
    if folder := os.getenv('WM_WEST_TAMING_SHOTS'):
        page.wait_for_timeout(350)  # Let native tap feedback settle.
        page.screenshot(path=Path(folder) / f'{width}-{name}.png')


def walk(browser, base, width, height, _):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    story = {} if width == 393 else {'healerRescued': True, 'westHerd': {'started': True, 'home': [], 'following': []}}
    seed = {'started': True, 'className': 'Fighter', 'xp': 20, 'gold': 11, 'hp': 4, 'story': story}
    page.add_init_script(f"""if(!sessionStorage.wmHerdSeed){{
      sessionStorage.wmHerdSeed=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
    }}""")
    page.goto(base + '/west-forest/?from=village', wait_until='domcontentloaded')
    expect(page.locator('#go')).to_be_enabled(timeout=30000)
    def tap(selector):
        target = page.locator(selector)
        bounds = target.bounding_box()
        assert min(bounds['width'], bounds['height']) >= 44, (selector, bounds)
        target.tap()
    if width == 393:
        approach(page, 'Check stalls')
        button(page, 'Follow the hoofprints').tap()
    approach(page, 'Enter forest')
    approach(page, 'Approach Bracken')
    expect(page.get_by_text('23 in the sack')).to_be_visible()
    shot(page, width, 'bracken')
    tap('[data-offer]')
    expect(page.locator('.feedback')).to_contain_text('6 you need')
    for amount, bowl in [(3,0), (5,1), (1,1), (5,2), (3,2)]:
        tap(f'[data-scoop="{amount}"]')
        tap(f'[data-bowl="{bowl}"]')
    for index in range(3):
        expect(page.locator(f'[data-bowl="{index}"] .bowl-count')).to_have_text('8')
    expect(page.get_by_text('6 in the sack', exact=True)).to_be_visible()
    tap('[data-offer]')
    button(page,'Lead Bracken along').tap()
    approach(page, 'Approach Ripple')
    shot(page, width, 'ripple')
    tap('[data-beat="8"]')
    expect(page.locator('.feedback')).to_contain_text('Keep adding')
    tap('[data-beat="12"]')
    tap('[data-beat="6"]')
    expect(page.locator('.feedback')).to_contain_text('after 5')
    tap('[data-beat="7"]')
    button(page,'Lead Ripple along').tap()
    approach(page, 'Break the curse')
    shot(page, width, 'ember')
    tap('[data-light="2"]')
    expect(page.locator('.feedback')).to_contain_text('use 12')
    tap('[data-light="3"]')
    tap('.shadow-knot')
    tap('[data-light="10"]')
    tap('.shadow-knot')
    button(page,'Lead Ember along').tap()
    approach(page, 'Enter stable yard')
    approach(page, 'Return horses')
    button(page,'Settle 3 horses').tap()
    approach(page, 'Learn to ride')
    button(page,'Mount for your lesson').tap()
    expect(page.locator('#go')).to_have_text('Finish lesson',timeout=45000)
    page.locator('#go').tap()
    save = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
    assert save['story']['westHerd']['trained'] and len(save['story']['westHerd']['home']) == 3, save
    if width == 320:
        assert save['story']['healerRescued']
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#clue')).to_have_text('Optional: pack feed at the stalls.')
    assert not errors, errors
    print(f'PASS {width}px: three rescues with retries, saved herd and lesson; fresh={width == 393}')
    ctx.close()


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_WEST_TAMING_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        walk(browser, base, w, h, w == 393)
    browser.close()
