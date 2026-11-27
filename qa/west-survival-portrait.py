"""Exercise both ends of each brush passage with a real held touch pointer."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
SEED = {'started': True, 'className': 'Fighter', 'xp': 51, 'gold': 22,
        'inventory': {'winterPearl': True}, 'story': {
            'healerRescued': True, 'westHerd': {'started': True, 'home': [], 'following': []}}}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


class Thumbstick:
    def __init__(self, page):
        self.touch = page.context.new_cdp_session(page)
        box = page.locator('#stick').bounding_box()
        self.center = {'x': box['x'] + box['width']/2, 'y': box['y'] + box['height']/2, 'id': 1}

    def hold(self, direction):
        self.touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [self.center]})
        tip = {**self.center, 'y': self.center['y'] + 33 * direction}
        self.touch.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [tip]})

    def release(self):
        self.touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})


def roll(page, value):
    question = page.locator('.brush-question > strong')
    expect(question).to_be_visible()
    a, b = map(int, question.inner_text().split('×'))
    # Make the next die reproducible. The equation, input and save are the live game.
    button = page.locator(f'[data-product="{a*b}"]')
    button.focus()
    page.evaluate('''value => {
      const original = Math.random;
      Math.random = () => { Math.random = original; return (value - 0.5) / 20; };
    }''', value)
    page.keyboard.press('Enter')
    expect(page.locator('.brush-card summary')).to_be_visible()


def check(browser, base, width, height, light, passage, x, center_y, start_y):
    context = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    draft = {'scene': 'forest', 'face': 'up', 'x': x, 'y': start_y}
    items = {'willowmere-selected-character-v1': '1', KEY: json.dumps(SEED),
             KEY+'-west-trail-v1': json.dumps(draft), KEY+'-west-forest-light-v1': light}
    page.add_init_script('if(!sessionStorage.seed){sessionStorage.seed=1;for(const [k,v] of Object.entries(' +
                         json.dumps(items) + '))localStorage.setItem(k,v);}')
    page.goto(base + '/west-forest/', wait_until='domcontentloaded')
    trail = page.locator('#trail[data-feet]')
    trail.wait_for()
    expect(page.locator('#clue')).to_have_text('Find the lost horses.')
    direction = 1 if start_y < center_y else -1
    stick = Thumbstick(page)
    stick.hold(direction)
    expect(page.locator(".brush-view")).to_be_visible()
    if out := os.getenv("WM_SURVIVAL_SHOTS"):
        page.screenshot(path=Path(out)/f"{width}-{light}-{passage}-{start_y}.png")
    roll(page, 1)
    edge = trail.get_attribute('data-feet')
    page.locator('#leave').focus()
    page.keyboard.press('Enter')
    page.wait_for_timeout(350)
    assert trail.get_attribute('data-feet') == edge and not page.locator('#sheet').is_visible()
    stick.release()
    stick.hold(direction)
    page.wait_for_timeout(250)
    stick.release()
    assert trail.get_attribute('data-feet') == edge and not page.locator('#sheet').is_visible()
    assert page.evaluate('k=>JSON.parse(localStorage[k])', KEY) == SEED
    stick.hold(-direction)
    page.wait_for_timeout(150)
    stick.release()
    stick.hold(direction)
    expect(page.locator('.brush-answers')).to_be_visible()
    stick.release()
    roll(page, 20)
    page.locator('#leave').tap()
    page.wait_for_function('''([y,dir]) => {
      const feet=document.querySelector('#trail').dataset.feet.split(',').map(Number);
      return (feet[1]-y)*dir>6;
    }''', arg=[center_y, direction])
    page.wait_for_timeout(600)
    landing = trail.get_attribute('data-feet')
    page.reload(wait_until='domcontentloaded')
    expect(trail).to_have_attribute('data-feet', landing)
    expected = {**SEED, 'story': {**SEED['story'], 'westForestPassages': [passage]}}
    assert page.evaluate('k=>JSON.parse(localStorage[k])', KEY) == expected
    stick = Thumbstick(page)
    stick.hold(-direction)
    page.wait_for_function('''([y,dir]) => {
      const feet=document.querySelector('#trail').dataset.feet.split(',').map(Number);
      return (feet[1]-y)*dir < -3;
    }''', arg=[center_y, direction])
    stick.release()
    assert not page.locator('#sheet').is_visible() and not errors, errors
    context.close()
    print('PASS', width, height, light, passage, 'from', start_y, flush=True)


if __name__ == '__main__':
    handler = partial(Quiet, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        base = os.getenv('WM_WEST_SURVIVAL_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
        launch = dict(executable_path=os.getenv('WM_CHROME'))
        if trust := os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser = playwright.chromium.launch(**launch)
        for width, height in ((393, 852), (320, 680)):
            for light in ('daylight', 'torchlit'):
                for passage, x, y, starts in [('oak-hawthorn', 1038, 412, [387, 443]),
                                               ('slate-windfall', 1184, 659, [648, 671])]:
                    for start in starts:
                        check(browser, base, width, height, light, passage, x, y, start)
        browser.close()
