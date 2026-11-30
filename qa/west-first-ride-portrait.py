"""Play the first feed ride through real stalls, mount, forest and hut actions."""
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
    if folder := os.getenv('WM_FIRST_RIDE_SHOTS'):
        page.wait_for_timeout(350)  # Let native tap feedback settle.
        page.screenshot(path=Path(folder) / f'{width}-{name}.png')


def walk(browser, base, width, height, new_lesson):
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    seed = {'started': True, 'className': 'Fighter', 'xp': 20, 'gold': 11, 'hp': 4,
            'story': {'westHerd': {'started': True, 'home': ['bracken', 'ripple', 'ember'],
                                   'following': [], 'trained': not new_lesson}},
            'inventory': {'sluiceSeal': True}}
    page.add_init_script(f"""if(!sessionStorage.wmHutSeed){{
      sessionStorage.wmHutSeed=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
    }}""")
    page.goto(base + '/west-forest/?from=village', wait_until='domcontentloaded', timeout=65000)
    trail, clue, go = [page.locator('#' + x) for x in ('trail','clue','go')]
    expect(go).to_be_enabled(timeout=45000)
    def save():
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

    def movement_label(verb):
        expect(page.locator('#stick')).to_have_attribute('aria-label', verb)
        expect(page.locator('#stick .wm-joystick-label')).to_have_text(verb.upper())
        expect(trail).to_have_attribute('aria-label',
            f'{verb} with arrow keys, the thumbstick, or tap the painted trail')

    movement_label('Walk')
    if new_lesson:
        expect(clue).to_contain_text('riding lesson')
        approach(page, 'Learn to ride')
        button(page, 'Mount for your lesson').tap()
        expect(go).to_have_text('Finish lesson', timeout=45000)
        go.tap()
        assert save()['story']['westHerd']['trained']
    expect(clue).to_have_text('Optional: pack feed at the stalls.')
    approach(page, 'Pack feed')
    expect(page.get_by_role('heading', name='Feed for the forest hut')).to_be_visible()
    expect(page.locator('#panel .stall')).to_have_count(3)
    for answer in ('27', '42', '32'):
        box = button(page, answer).bounding_box()
        assert min(box['width'], box['height']) >= 44, box
    shot(page, width, 'packing')
    assert page.locator('#panel .stall strong').all_text_contents() == ['9', '9', '9']
    expect(page.get_by_text('+5 spare scoops')).to_be_visible()
    button(page, '27').tap()
    expect(page.get_by_text('Don’t forget the spare scoops.')).to_be_visible()
    assert 'westRideDelivery' not in save()['story']
    button(page, '42').tap()
    expect(page.get_by_text('Add the spare scoops only once.')).to_be_visible()
    assert 'westRideDelivery' not in save()['story']
    button(page, 'Back to trail').tap()
    approach(page, 'Pack feed')
    expect(page.locator('#panel .feedback')).to_be_empty()
    button(page, '32').tap()
    expect(clue).to_have_text('Take the feed to the west forest.')
    packed = save()
    assert packed['story']['westRideDelivery'] == 'packed'
    assert (packed['xp'], packed['gold']) == (20, 11), packed
    if not new_lesson:
        expect(go).to_contain_text('Walk to')
        button(page, 'Mount').tap()
    expect(trail).to_have_attribute('data-mounted','true')
    expect(go).to_contain_text('Ride to')
    movement_label('Ride')
    button(page, 'Paths').tap()
    expect(page.get_by_text('Choose where to ride.', exact=True)).to_be_visible()
    button(page, 'Back to trail').tap()
    approach(page, 'Enter forest')
    expect(trail).to_have_attribute('data-scene','forest')
    expect(clue).to_have_text('Leave the feed at the forester’s hut.')
    page.reload(wait_until='domcontentloaded', timeout=65000)
    expect(trail).to_have_attribute('data-scene','forest', timeout=45000)
    expect(trail).to_have_attribute('data-mounted','true')
    expect(clue).to_have_text('Leave the feed at the forester’s hut.')
    expect(go).to_contain_text('Ride to')
    movement_label('Ride')
    button(page, 'Dismount').tap()
    movement_label('Walk')
    expect(go).to_contain_text('Walk to')
    button(page, 'Paths').tap()
    expect(page.get_by_text('Choose where to walk.', exact=True)).to_be_visible()
    button(page, 'Back to trail').tap()
    button(page, 'Mount').tap()
    expect(go).to_contain_text('Ride to')
    movement_label('Ride')
    shot(page, width, 'forest')
    # A genuine roaming encounter may interrupt auto-walk; retreat through its
    # visible control so the trail resumes without changing the expected payout.
    retreat = button(page, 'Retreat')
    go.tap()
    page.wait_for_function("""() => document.querySelector('#go').textContent === 'Leave the feed' ||
        [...document.querySelectorAll('button')].some(b => b.textContent === 'Retreat' && b.getClientRects().length)""", timeout=45000)
    if retreat.is_visible():
        retreat.tap()
    expect(go).to_have_text('Leave the feed', timeout=45000)
    go.tap()
    expect(page.get_by_role('heading', name='First ride complete')).to_be_visible()
    expect(page.get_by_text('+10 XP · +4 coins')).to_be_visible()
    shot(page, width, 'completed')
    awarded = save()
    assert (awarded['xp'], awarded['gold']) == (30, 15), awarded
    assert awarded['story']['westRideDelivery'] == 'delivered'
    assert awarded['inventory']['sluiceSeal']
    button(page, 'Back to trail').tap()
    page.reload(wait_until='domcontentloaded', timeout=65000)
    expect(clue).to_have_text('Ride the woodland trail.', timeout=45000)
    assert save() == awarded
    assert not errors, errors
    ctx.close()
    print(f'PASS {width}px: feed maths, real mounted trip and resume, hut delivery and one payout; new lesson={new_lesson}')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_FIRST_RIDE_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        walk(browser, base, w, h, w == 393)
    browser.close()
