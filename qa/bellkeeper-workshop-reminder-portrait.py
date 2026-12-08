"""Resume Ilya's handoff after closing his first reward dialogue."""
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

    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            pass


def check(browser, base, width, height, sister, finished):
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        story = dict.fromkeys(('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
                              'outfitterQuestComplete', 'cottageVisited', 'cottageShadeDefeated',
                              'cottageComplete'), True)
        if sister:
            story['sisterCompass'] = True
        if finished:
            story['alchemistWorkshopComplete'] = True
        state = dict(started=True, hp=6, xp=29, gold=22, cottagePosition={'x': 717, 'y': 751},
                     horrorQuiet=True, story=story, inventory={'bellkeeperCharm': True})
        if sister:
            state['inventory']['sisterCompass'] = True
        page.add_init_script(f"""if(!sessionStorage.ilyaReminderFixture){{
            sessionStorage.ilyaReminderFixture='1';
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(state))});
        }}""")
        page.goto(base + '/forest-cottage/', wait_until='domcontentloaded', timeout=45000)
        clue = 'Ilya is safe.' if finished else 'Take Ilya’s bell to the Workshop.'
        expect(page.locator('#hint')).to_have_text(clue, timeout=25000)
        page.get_by_role('button', name='Talk to Ilya Thorn', exact=True).tap()
        dialog = page.locator('#dialog-shade')
        expect(dialog.get_by_role('button', name='Tell me about the old forest')).to_be_visible()
        workshop = dialog.get_by_role('button', name='Find the Workshop', exact=True)
        if finished:
            expect(workshop).to_have_count(0)
        else:
            expect(workshop).to_be_visible()
            expect(workshop).to_be_in_viewport()
            assert workshop.bounding_box()['height'] >= 44
            expect(dialog.get_by_text('Take my bell to the Workshop.', exact=True)).to_be_visible()
            if sister:
                dialog.get_by_role('button', name='Ask about the compass').tap()
                expect(dialog.get_by_text('I don’t know that compass. I know how it feels to forget.', exact=True)).to_be_visible()
            if folder := os.getenv('WM_ILYA_SHOTS'):
                page.screenshot(path=Path(folder) / f'{width}-sister-{sister}.png')
            workshop.tap()
            page.wait_for_url('**/village-2d/?route=alchemist-workshop')
            goal = page.get_by_label('Current objective')
            expect(goal.get_by_role('button', name='Follow road to Alchemist’s Workshop')).to_be_visible(timeout=25000)
            if sister:
                recap = page.locator('details.story-memory p')
                expect(recap).to_be_hidden()
                page.get_by_text('Optional memory', exact=True).tap()
                expect(recap).to_have_text('You remember your sister giving you the brass compass.')
        after = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)
        for key in ('hp', 'gold', 'xp', 'inventory'):
            assert after[key] == state[key], (key, after)
        assert all(after['story'].get(key) is flag for key, flag in story.items())
        assert not errors, errors
        print(f'PASS {width}×{height} sister={sister} workshop complete={finished}', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_ILYA_BASE', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width, height in ((393, 852), (320, 680)):
        for sister, finished in ((True, False), (False, False), (True, True)):
            check(browser, base, width, height, sister, finished)
    browser.close()
