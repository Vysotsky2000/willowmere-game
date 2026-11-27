"""Check stable, forest and Reedglass lighting through the real touch entry points."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
BASELINE = bool(os.getenv('WM_NIGHT_BASELINE'))


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def setup(browser, width, height, seed, draft=None):
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = ctx.new_page()
    extra = f"localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});" if draft else ''
    page.add_init_script(f"""if(!sessionStorage.paletteSeed){{
      sessionStorage.paletteSeed=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});{extra}
    }}""")
    return ctx, page


def shot(page, width, name):
    if folder := os.getenv('WM_NIGHT_SHOTS'):
        page.wait_for_timeout(240)
        page.screenshot(path=Path(folder) / f'{width}-{name}.png')


def walk(page, label):
    go = page.locator('#go')
    expect(go).to_have_text(label, timeout=45000)
    go.tap()


def choose_path(page, name):
    button(page, 'Paths').tap()
    button(page, name).tap()


def west(browser, base, width, height, first_moonlight):
    seed = {'started': True, 'className': 'Fighter', 'xp': 12, 'gold': 10, 'hp': 4,
            'story': {'westHerd': {'started': True, 'trained': True, 'home': ['bracken','ripple','ember']}}}
    ctx, page = setup(browser, width, height, seed, {'scene': 'stable', 'x': 384, 'y': 352, 'face': 'up'})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/west-forest/', wait_until='domcontentloaded', timeout=65000)
    trail = page.locator('#trail')
    expect(page.locator('#go')).to_be_enabled(timeout=45000)
    expect(trail).to_have_attribute('data-feet', '384,352')
    shot(page, width, 'stable-yard')
    choose_path(page, 'Stable doorway')
    walk(page, 'Enter stable')
    expect(trail).to_have_attribute('data-scene', 'inside', timeout=45000)
    shot(page, width, 'stable-room')
    choose_path(page, 'Stable yard · way back')
    walk(page, 'Step outside')
    expect(trail).to_have_attribute('data-scene', 'stable')
    if first_moonlight:
        button(page, 'Paths').tap()
        toggle = page.locator('#forest-light')
        toggle.tap()
        expect(toggle).to_have_attribute('aria-pressed', 'true', timeout=45000)
        button(page, 'Back to trail').tap()
    button(page, 'Mount').tap()
    choose_path(page, 'West forest')
    walk(page, 'Enter forest')
    expect(trail).to_have_attribute('data-scene', 'forest')
    expect(trail).to_have_attribute('data-mounted', 'true')
    expect(page.locator('#place')).to_have_text('West Forest · Moonlit' if first_moonlight else 'West Forest')
    shot(page, width, 'forest-moon' if first_moonlight else 'forest')
    choose_path(page, 'Split oak')
    walk(page, 'Look around')
    shot(page, width, 'split-oak-moon' if first_moonlight else 'split-oak')
    actual = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
    assert actual == seed, actual
    assert not errors, errors
    ctx.close()
    print(f'PASS {width}px: actual stable door, forest entrance, mounted split-oak route and unchanged save (moonlight={first_moonlight})')


def reach(browser, base, width, height):
    seed = {'started': True, 'className': 'Fighter', 'hp': 4, 'xp': 12, 'gold': 10,
            'horrorQuiet': True, 'story': {'riverDiveLearned': True, 'healerRescued': True},
            'villagePosition': {'x': 1301, 'y': 574, 'face': 'down'}}
    ctx, page = setup(browser, width, height, seed)
    page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=65000)
    cave = button(page, 'Cave · Follow the lantern glint')
    expect(cave).to_be_visible(timeout=45000)
    cave.tap()
    expect(page.get_by_role('heading', name='Reedglass Reach')).to_be_visible(timeout=45000)
    view = page.locator('.rg-view.reach')
    expect(view).to_be_visible()
    page.locator('.rg-view').evaluate(r"""async e=>{
      const p=getComputedStyle(e).backgroundImage.match(/url\("(.*?)"\)/)[1];
      const img=new Image();img.src=p;await img.decode();
    }""")
    paint = view.evaluate('e=>getComputedStyle(e).backgroundImage')
    assert ('radial-gradient' in paint) != BASELINE, paint
    shot(page, width, 'reedglass-reach')
    surface = page.get_by_role('button', name='Surface', exact=False).first
    surface.tap()
    expect(cave).to_be_visible()
    assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).story.riverDiveLearned', KEY)
    ctx.close()
    print(f'PASS {width}px: real Reedglass entry draws the graded reach and surfaces to the bank')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_NIGHT_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        west(browser, base, w, h, w == 320)
        reach(browser, base, w, h)
    browser.close()
