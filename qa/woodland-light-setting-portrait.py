"""Switch woods lighting from Village Map on a fresh Fighter and a returning rider."""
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
LIGHT = '-west-forest-light-v1'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def capture(page, label):
    if folder := os.getenv('WM_WOODS_LIGHT_SHOTS'):
        page.screenshot(path=Path(folder) / f'{page.viewport_size["width"]}-{label}.png')


def ready(page):
    expect(page.locator('#world')).to_have_attribute('data-hero', re.compile(r'\d+,\d+'), timeout=45000)


def setting(page):
    page.locator('#village-map').tap()
    details = page.locator('.woodland-options')
    details.locator('summary').tap()
    expect(details.get_by_text('Only the woods change.', exact=True)).to_be_visible()
    return details


def switch(page, current, action, next_mode):
    details = page.locator('.woodland-options')
    status = details.get_by_role('status')
    expect(status).to_have_text('Woods lighting: ' + current)
    button = details.get_by_role('button', name=action, exact=True)
    button.scroll_into_view_if_needed()
    same_button = button.element_handle()
    scroll = details.evaluate('el => el.closest(".sheet").scrollTop')
    before = page.locator('#world').get_attribute('data-hero')
    objective = page.get_by_label('Current objective').inner_text()
    button.tap()
    expect(status).to_have_text('Woods lighting: ' + next_mode)
    assert same_button.evaluate('el => el.isConnected && document.activeElement === el && el.closest("details").open')
    assert abs(details.evaluate('el => el.closest(".sheet").scrollTop') - scroll) < 1
    assert page.locator('#world').get_attribute('data-hero') == before
    assert page.get_by_label('Current objective').inner_text() == objective
    assert page.url.endswith('/village-2d/')


def play(browser, base, width, height):
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        second = KEY + '-slot-2'
        rider = {'started': True, 'className': 'Fighter', 'level': 2, 'hp': 8, 'maxHp': 8, 'xp': 7, 'gold': 14,
                 'horrorQuiet': True, 'villagePosition': {'x': 645, 'y': 940, 'face': 'up'},
                 'story': {'firstNightWarningSeen': True, 'westHerd':
                           {'started': True, 'trained': True, 'home': ['bracken', 'ripple', 'ember']}}}
        page.add_init_script(f"""if (!localStorage.getItem('{second}')) {{
            localStorage.setItem('{second}', {json.dumps(json.dumps(rider))});
            localStorage.setItem('{second + LIGHT}', 'moonlit');
        }}""")
        def get(key):
            return page.evaluate('key => localStorage.getItem(key)', key)

        def choose(slot):
            page.locator('#characters').tap()
            with page.expect_navigation(wait_until='domcontentloaded'):
                page.locator(f'[data-save-card="{slot}"]').get_by_role('button', name='Play this character').tap()
            ready(page)

        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        page.locator('[data-save-card="1"]').get_by_role('button', name='Create and play').tap()
        ready(page)
        details = setting(page)
        expect(details.get_by_role('button', name='Mount Bracken')).to_have_count(0)
        original = get(KEY)
        capture(page, 'new-hero-setting')
        switch(page, 'Torchlight', 'Switch to daylight', 'Daylight')
        capture(page, 'daylight-setting')
        switch(page, 'Daylight', 'Switch to moonlight', 'Moonlight')
        capture(page, 'moonlight-setting')
        switch(page, 'Moonlight', 'Switch to daylight', 'Daylight')
        assert get(KEY) == original and get(KEY + LIGHT) == 'daylight'
        assert get(second) == json.dumps(rider) and get(second + LIGHT) == 'moonlit'
        page.reload(wait_until='domcontentloaded')
        ready(page)
        expect(setting(page).get_by_role('status')).to_have_text('Woods lighting: Daylight')
        page.locator('#sheet-close').tap()
        capture(page, 'village-daylight')
        choose(2)

        details = setting(page)
        expect(details.get_by_role('button', name='Mount Bracken')).to_be_visible()
        expect(details.get_by_role('status')).to_have_text('Woods lighting: Moonlight')
        page.locator('#sheet-close').tap()
        capture(page, 'grove-moonlight')
        setting(page)
        switch(page, 'Moonlight', 'Switch to daylight', 'Daylight')
        page.locator('#sheet-close').tap()
        capture(page, 'grove-daylight')
        setting(page)
        switch(page, 'Daylight', 'Switch to moonlight', 'Moonlight')
        details.get_by_role('button', name='Mount Bracken').tap()
        expect(page.locator('#sheet-shade')).to_be_hidden()
        expect(setting(page).get_by_role('button', name='Dismount')).to_be_visible()
        details.get_by_role('button', name='Dismount').tap()
        expect(page.locator('#sheet-shade')).to_be_hidden()
        assert get(KEY + LIGHT) == 'daylight' and get(second + LIGHT) == 'moonlit'
        choose(1)
        expect(setting(page).get_by_role('status')).to_have_text('Woods lighting: Daylight')
        switch(page, 'Daylight', 'Switch to moonlight', 'Moonlight')
        page.locator('#sheet-close').tap()
        capture(page, 'village-moonlight')
        assert not errors, errors
        print(f'PASS {width}×{height} fresh Fighter, retained focus and objective, slot switch, '
              'reload, grove lighting, mount and dismount.', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
        for w, h in ((393, 852), (320, 680)):
            play(browser, f'http://127.0.0.1:{host.server_port}', w, h)
        browser.close()
