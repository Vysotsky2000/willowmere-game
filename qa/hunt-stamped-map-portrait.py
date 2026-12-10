"""Play a daily hunt through the map and check its receipt in two disposable slots."""
import os
import re
import runpy
from datetime import datetime
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

helpers = runpy.run_path(str(Path(__file__).with_name('todays-hunt-portrait.py')))
ROOT, ZONE, Game, create, find, solve, continue_play, saved, shot = (
    helpers[key] for key in ('ROOT', 'ZONE', 'Game', 'create', 'find', 'solve', 'continue_play', 'saved', 'shot')
)


def open_map(page):
    page.locator('#village-map').tap()
    expect(page.get_by_role('heading', name='Village Map')).to_be_visible()


def shortcut(page, label):
    button = page.locator('[data-sheet-action="show-daily-hunt"]')
    expect(button).to_have_count(1)
    expect(button).to_have_accessible_name(label)
    button.scroll_into_view_if_needed()
    expect(button).to_be_in_viewport()
    return button


def progress(page):
    save = saved(page)
    return {key: save.get(key) for key in ('gold', 'xp', 'level', 'story', 'sixWinStreak', 'questStage')}


def run(browser, url, width, height, android_agent):
    with browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True,
                             timezone_id='Europe/Moscow', user_agent=android_agent) as ctx:
        ctx.route(re.compile(r'^https://'), lambda route: route.abort())
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.clock.install(time=datetime(2026, 12, 4, 18, tzinfo=ZONE))
        page.goto(url)
        create(page, 1, 'Rowan')
        before = progress(page)
        open_map(page)
        button = shortcut(page, 'Today’s Hunt')
        shot(page, f'{width}-offered.png')
        button.tap()
        expect(page.locator('.six-win')).to_contain_text('addition with carrying')
        find(page)
        panel = solve(page, 'carry')
        expect(panel).to_contain_text('1/6 enemies defeated')
        expect(panel).to_contain_text('Hunt stamped')
        xp = saved(page)['xp'] - before['xp']
        expect(page.locator('.vr-numbers strong')).to_have_text(f'+{xp} XP')
        print(f'{width} victory: {page.locator(".vr-card").inner_text()}', flush=True)
        shot(page, f'{width}-win.png')
        continue_play(page)
        won = progress(page)
        assert len(won['sixWinStreak']['stamps']) == 1
        assert won['gold'] - before['gold'] == 10 and xp == 29
        open_map(page)
        objective = page.locator('[data-story-objective]').inner_text()

        def inspect():
            button = shortcut(page, 'Hunt stamped')
            expect(page.locator('[data-story-objective]')).to_have_text(objective)
            button.tap()
            panel = page.locator('.six-win')
            expect(panel.locator('.hunt-stamp')).to_have_count(1)
            expect(panel.locator('.hunt-stamp')).to_contain_text('Hunt stamped')
            expect(panel).to_be_in_viewport(ratio=0.99)
            shot(page, f'{width}-progress.png')
            expect(page.get_by_role('button', name='Find a fight', exact=True)).to_have_count(0)
            expect(page.locator('[data-sheet-action="daily-hunt"]')).to_have_count(0)
            assert progress(page) == won
            page.locator('#sheet-close').tap()

        shortcut(page, 'Hunt stamped')
        shot(page, f'{width}-stamped.png')
        inspect()
        open_map(page)
        inspect()
        page.reload()
        open_map(page)
        inspect()
        page.locator('#characters').tap()
        create(page, 2, 'Alder')
        open_map(page)
        shortcut(page, 'Today’s Hunt').tap()
        expect(page.get_by_role('button', name='Find a fight', exact=True)).to_be_visible()
        expect(page.locator('.hunt-stamp')).to_have_count(0)
        assert progress(page) == before
        page.locator('#sheet-close').tap()
        page.locator('#characters').tap()
        with page.expect_navigation(wait_until='load'):
            page.locator('[data-save-card="1"]').get_by_role('button', name='Play this character').tap()
        open_map(page)
        inspect()
        for mode in ('tutorial', 'test'):
            page.goto(url + '?' + mode + '=1')
            open_map(page)
            expect(page.locator('[data-sheet-action="show-daily-hunt"]')).to_have_count(0)
            assert progress(page) == won
        page.goto(url)
        page.clock.set_system_time(datetime(2026, 12, 4, 23, 59, 45, tzinfo=ZONE))
        page.reload()
        open_map(page)
        shortcut(page, 'Hunt stamped')
        page.clock.fast_forward(16000)
        shortcut(page, 'Today’s Hunt').tap()
        expect(page.get_by_role('button', name='Find a fight', exact=True)).to_be_visible()
        assert progress(page) == won
        assert not errors, errors
        print(f'PASS {width}×{height}: gold {before["gold"]} → {won["gold"]}, XP {before["xp"]} → {won["xp"]}; '
              f'one stamp, map reopen, reload, two saves, midnight. Objective: {objective}', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Game, directory=ROOT)) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME', '/usr/bin/chromium'),
                                     args=['--no-sandbox'])
        for width, height in ((393, 852), (320, 680)):
            run(browser, f'http://127.0.0.1:{host.server_port}/village-2d/', width, height, pw.devices['Pixel 5']['user_agent'])
        browser.close()
