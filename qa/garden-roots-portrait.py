"""Phone-size UI smoke of the real root marks, with a disposable unlocked chapter."""
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path=os.getenv('WM_CHROME'))
    width=int(os.getenv('WM_ROOTS_WIDTH','393'))
    page = browser.new_context(viewport={'width':width,'height':680 if width==320 else 852},has_touch=True,is_mobile=True).new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    seed = {'started': True, 'story': dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete','alchemistWorkshopComplete'),True), 'inventory': {'gardenSurveySketch': True}, 'gold': 14, 'xp': 9}
    key = 'math-quest-willowmere-v3'
    page.add_init_script(f"""if(!sessionStorage.seeded){{
        sessionStorage.seeded=1;
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{key}',JSON.stringify({json.dumps(seed)}));
    }}""")
    page.goto(f'http://127.0.0.1:{server.server_port}/garden-roots/')
    def button(name):
        return page.get_by_role('button', name=name, exact=True)
    def read():
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', key)
    def approach():
        panel = button('Inspect the root marks').or_(button('Read the Old Mill mark'))
        if not panel.is_visible():
            page.keyboard.down('ArrowUp')
            try:
                panel.wait_for(timeout=6000)
            finally:
                page.keyboard.up('ArrowUp')
    approach()
    button('Inspect the root marks').tap()
    chart = page.get_by_role('img', name='4 stones. 3 marks on each stone.')
    expect(chart).to_be_visible()
    rubbing = page.locator('#mill-rubbing')
    expect(rubbing).not_to_be_visible()
    expect(chart.locator('.root-tablet')).to_have_count(4)
    for tile in chart.locator('.root-tablet').all():
        expect(tile.locator('.root-incision')).to_have_count(3)
    expect(page.get_by_text('How many marks in all?')).to_be_visible()
    before = read()
    if os.getenv('WM_ROOTS_SHOT'):
        page.screenshot(path=os.environ['WM_ROOTS_SHOT'])
    for n in (7, 9, 12, 16):
        assert button(f'{n} marks').bounding_box()['height'] >= 44
    button('7 marks').tap()
    expect(page.get_by_text('Count each stone, then add the groups.')).to_be_visible()
    expect(chart).to_be_visible()
    assert read() == before
    button('Try again').tap()
    button('Step back').tap()
    assert read() == before
    button('Inspect the root marks').tap()
    button('12 marks').tap()
    expect(page.get_by_role('heading', name='A trail to the Old Mill')).to_be_visible()
    expect(chart).not_to_be_visible()
    expect(rubbing).to_be_visible()
    expect(rubbing.get_by_role('img', name='Blue marks lead to stairs under a mill waterwheel.')).to_be_visible()
    expect(rubbing).to_contain_text('Quest item · In your Bag')
    expect(page.get_by_text('Optional: Find the Old Mill on Village Map.', exact=False)).to_be_visible()
    if os.getenv('WM_MILL_RUBBING_SHOT'):
        page.screenshot(path=f'{os.environ["WM_MILL_RUBBING_SHOT"]}-{width}.png')
    after = read()
    assert after == {**before, 'story': {**before['story'], 'gardenRootsComplete': True}, 'inventory': {**before['inventory'], 'millRootToken': True}}
    page.reload()
    approach()
    button('Read the Old Mill mark').tap()
    expect(page.get_by_role('heading', name='The Old Mill mark')).to_be_visible()
    expect(chart).not_to_be_visible()
    assert read()['story'] == after['story']
    assert read()['inventory'] == after['inventory']
    expect(rubbing).to_be_visible()
    button('Return to village').tap()
    expect(page).to_have_url(f'http://127.0.0.1:{server.server_port}/village-2d/')
    page.locator('#village-map').tap()
    goal = page.get_by_label('Current objective')
    expect(goal).to_contain_text('Village quests complete')
    expect(goal.get_by_role('button',name='Follow road to the Old Mill · Optional')).to_be_visible()
    assert not errors, errors
    print(f'PASS: {width}px portrait, visible groups, no wrong-answer write, single rubbing, reopen, return and optional Old Mill map route.')
