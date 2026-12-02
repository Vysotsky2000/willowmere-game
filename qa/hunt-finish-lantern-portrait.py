"""Follow the ordinary-fight shortcut from a genuinely stamped hunt."""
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
ROOT, ZONE, Game, create, hero, find, solve, continue_play, saved = (
    helpers[name] for name in ('ROOT', 'ZONE', 'Game', 'create', 'hero', 'find', 'solve', 'continue_play', 'saved')
)


def solve_ordinary(p):
    for _ in range(60):
        selector = '.legacy-shield:not([data-result]) button[data-shield-value]:enabled, [data-combat-answer]:enabled, .vr-card'
        loc = p.locator(selector).first
        loc.wait_for(state='visible', timeout=12000)
        if p.locator('.vr-card').count():
            return p.locator('.vr-card .six-win')
        is_block = loc.get_attribute('data-shield-value') is not None
        equation = p.locator('.legacy-shield-frame p' if is_block else '#combat-question .question').inner_text()
        left, right = map(str.strip, equation.split('='))
        if '?' in left:
            match = re.fullmatch(r'(\d+|\?)\s*×\s*(\d+|\?)', left)
            assert match and right.isdecimal(), equation
            factor = int(next(term for term in match.groups() if term != '?'))
            assert int(right) % factor == 0, equation
            answer = int(right) // factor
        else:
            assert right == '?', equation
            if match := re.fullmatch(r'(\d+)\s*×\s*(\d+)(?:\s*([+−])\s*(\d+))?', left):
                a, b, op, extra = match.groups()
                answer = int(a) * int(b) + (int(extra) * (1 if op == '+' else -1) if extra else 0)
            else:
                match = re.fullmatch(r'(\d+)\s*([+−])\s*(\d+)', left)
                assert match, equation
                a, op, b = match.groups()
                answer = int(a) + int(b) * (1 if op == '+' else -1)
        attr = 'data-shield-value' if is_block else 'data-combat-answer'
        p.locator(f'[{attr}="{answer}"]:enabled').tap()
    raise AssertionError('Ordinary fight did not finish')


def check(browser, url, w, h):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True,
                              timezone_id='Europe/Moscow')
    ctx.route(re.compile('^https://'), lambda route: route.abort())
    p = ctx.new_page()
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.clock.install(time=datetime(2026, 12, 4, 18, tzinfo=ZONE))
    p.goto(url)
    create(p, 1, 'Lantern QA')
    p.locator('#village-map').tap()
    p.get_by_role('button', name='Today’s Hunt').tap()
    shortcut = p.get_by_role('button', name='Find another fight')
    expect(shortcut).to_have_count(0)
    find(p)
    panel = solve(p, 'carry')
    expect(panel).to_contain_text('1/6 enemies defeated')
    expect(panel).to_contain_text('Hunt stamped')
    continue_play(p)
    p.reload()
    panel = hero(p)
    expect(panel).to_contain_text('5 more to light today’s lantern.')
    expect(shortcut).to_be_in_viewport()
    assert shortcut.bounding_box()['height'] >= 44
    assert len(saved(p)['sixWinStreak']['stamps']) == 1
    for _ in range(5):
        # Keep this disposable hero below the separate level-up screen without
        # bypassing any battle, rewards, or lantern accounting.
        p.evaluate('''() => {
          const key = WillowmereProfiles.saveKey();
          const heroSave = JSON.parse(localStorage.getItem(key));
          heroSave.xp = 0;
          localStorage.setItem(key, JSON.stringify(heroSave));
        }''')
        before = saved(p)['sixWinStreak']['victories']
        shortcut.tap()
        p.wait_for_url('**/combat/**', timeout=15000)
        assert 'dailyHunt=' not in p.url and 'adventure=' in p.url, p.url
        panel = solve_ordinary(p)
        expect(panel).to_contain_text('Hunt stamped')
        after = saved(p)['sixWinStreak']['victories']
        assert after > before and len(saved(p)['sixWinStreak']['stamps']) == 1
        continue_play(p)
        panel = hero(p)
        if after == 6:
            expect(panel).to_contain_text('6/6 enemies defeated')
            expect(shortcut).to_have_count(0)
            break
        expect(panel).to_contain_text(f'{6-after} more to light today’s lantern.')
    else:
        raise AssertionError('Today’s lantern was not lit')
    assert not errors, errors
    ctx.close()
    print(f'PASS {w}×{h}: fresh hunt, reload, ordinary wins, one stamp, shortcut disappears at 6/6', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Game, directory=ROOT)) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME', '/usr/bin/chromium'), args=['--no-sandbox'])
        for width, height in ((393, 852), (320, 680)):
            check(browser, f'http://127.0.0.1:{host.server_port}/village-2d/', width, height)
