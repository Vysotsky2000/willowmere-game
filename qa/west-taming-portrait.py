"""Play the horse rescue puzzles through real trail and riding lesson."""
import json
import os
import time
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
    follow_without_fighting(page, "label=>document.querySelector('#go').textContent===label", label)
    go.tap()


def follow_without_fighting(page, condition, arg=None):
    # Normal landmark travel can now meet an optional roaming foe. Retreat
    # using its real mobile control and require the existing route to resume.
    deadline = time.monotonic() + 45
    retreat = page.locator('.fsk-dialog').get_by_role('button', name='Retreat', exact=True)
    while time.monotonic() < deadline:
        if retreat.is_visible():
            retreat.tap()
        if page.evaluate(condition, arg):
            return
        page.wait_for_timeout(100)
    raise AssertionError('Trail did not resume: ' + page.locator('#trail').get_attribute('data-feet'))


def search_landmark(page, landmark, stops, encounter):
    page.locator('#routes').tap()
    page.locator(f'[data-path="{landmark}"]').tap()
    follow_without_fighting(page, "() => document.querySelector('#go').textContent === 'Look around'")
    trail = page.locator('#trail')
    lx, ly = {'oak': (995,488), 'pool': (976,778), 'glade': (313,553)}[landmark]
    page.wait_for_function('([x,y])=>{const a=document.querySelector("#trail").dataset.feet.split(",").map(Number);return Math.hypot(a[0]-x,a[1]-y)<2}', arg=[lx,ly])
    for x, y in stops:
        hx, hy = map(int, trail.get_attribute('data-feet').split(','))
        w, h = page.viewport_size.values()
        zoom = max(1.05, min(1.65, h / 1024))
        cx = max(w/(2*zoom), min(1536-w/(2*zoom), hx))
        cy = max(h/(2*zoom), min(1024-h/(2*zoom), hy))
        page.touchscreen.tap(w/2+(x-cx)*zoom, h/2+(y-cy)*zoom)
        follow_without_fighting(page, """([x,y]) => {
          const [hx,hy]=document.querySelector('#trail').dataset.feet.split(',').map(Number);
          return Math.hypot(hx-x,hy-y)<3.5;
        }""", arg=[x,y])
        page.wait_for_timeout(120)
    expect(page.locator('#go')).to_have_text(encounter)
    page.locator('#go').tap()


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
    tally = page.locator('#herd-progress')
    if width == 393:
        expect(tally).to_be_hidden()
        approach(page, 'Check stalls')
        button(page, 'Follow the hoofprints').tap()
    expect(tally).to_have_text('0 of 3 home')
    approach(page, 'Enter forest')
    search_landmark(page, 'oak', [(978,453),(970,397),(925,350),(893,345)], 'Approach Bracken')
    expect(page.get_by_text('23 in the sack')).to_be_visible()
    shot(page, width, 'bracken')
    tap('[data-offer]')
    expect(page.locator('.feedback')).to_contain_text('Leave 6')
    expect(page.locator('[data-undo]')).to_be_disabled()
    scoop = page.locator('[data-scoop="5"]')
    scoop.focus()
    page.keyboard.press('Enter')
    expect(scoop).to_have_attribute('aria-pressed', 'true')
    expect(scoop).to_be_focused()
    bowl = page.locator('[data-bowl="0"]')
    bowl.focus()
    for _ in range(3):
        page.keyboard.press('Enter')
        expect(bowl).to_be_focused()
    tap('[data-bowl="0"]')  # This pour leaves the chosen scoop too large.
    expect(page.get_by_text('3 in the sack', exact=True)).to_be_visible()
    tap('[data-offer]')
    expect(page.locator('.feedback')).to_have_text('Too few in the sack. Undo a scoop.')
    # Undo the recorded pour, not the currently selected scoop.
    tap('[data-scoop="1"]')
    tap('[data-undo]')
    expect(page.get_by_text('8 in the sack', exact=True)).to_be_visible()
    expect(page.locator('[data-bowl="0"] .bowl-count')).to_have_text('20')
    shot(page, width, 'bracken-undo')
    tap('[data-undo]')
    expect(page.get_by_text('13 in the sack', exact=True)).to_be_visible()
    tap('[data-empty]')
    expect(page.get_by_text('23 in the sack', exact=True)).to_be_visible()
    expect(page.locator('[data-undo]')).to_be_disabled()
    for amount, bowl in [(3,0), (5,1), (1,1), (5,2), (3,0)]:
        tap(f'[data-scoop="{amount}"]')
        tap(f'[data-bowl="{bowl}"]')
    expect(page.get_by_text('6 in the sack', exact=True)).to_be_visible()
    tap('[data-offer]')
    expect(page.locator('.feedback')).to_have_text('Make the bowls equal.')
    tap('[data-undo]')
    tap('[data-bowl="2"]')
    for index in range(3):
        expect(page.locator(f'[data-bowl="{index}"] .bowl-count')).to_have_text('8')
    expect(page.get_by_text('6 in the sack', exact=True)).to_be_visible()
    tap('[data-offer]')
    button(page,'Lead Bracken along').tap()
    expect(tally).to_have_text('0 of 3 home · 1 following')
    search_landmark(page, 'pool', [(1007,807)], 'Approach Ripple')
    shot(page, width, 'ripple')
    tap('[data-beat="8"]')
    expect(page.locator('.feedback')).to_contain_text('Keep adding')
    tap('[data-beat="12"]')
    tap('[data-beat="6"]')
    expect(page.locator('.feedback')).to_contain_text('after 5')
    tap('[data-beat="7"]')
    button(page,'Lead Ripple along').tap()
    search_landmark(page, 'glade', [(279,564)], 'Break the curse')
    shot(page, width, 'ember')
    tap('[data-light="2"]')
    expect(page.locator('.feedback')).to_contain_text('use 12')
    tap('[data-light="3"]')
    tap('.shadow-knot')
    tap('[data-light="10"]')
    tap('.shadow-knot')
    button(page,'Lead Ember along').tap()
    expect(tally).to_have_text('0 of 3 home · 3 following')
    approach(page, 'Enter stable yard')
    approach(page, 'Return horses')
    button(page,'Settle 3 horses').tap()
    expect(tally).to_have_text('3 of 3 home')
    expect(tally).to_be_in_viewport()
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
    expect(tally).to_be_hidden()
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
