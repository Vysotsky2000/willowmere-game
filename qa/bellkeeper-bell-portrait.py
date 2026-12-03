"""Use the Blue Handbell skill overlay without moving or re-opening the room behind it."""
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


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    base = os.getenv('WM_BELL_CHECK_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    url = base + '/forest-cottage/'
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True,
                                 reduced_motion='no-preference') as context:
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            story = dict.fromkeys(('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
                                   'outfitterQuestComplete', 'cottageVisited', 'cottageJournalRead',
                                   'cottageClockSet', 'cottageMirrorHeard'), True)
            save = dict(started=True, horrorQuiet=True, story=story, stats={'WIS': 19}, skills={'Spot': 6},
                        cottagePosition=dict(x=176, y=1298, face='up'))
            page.add_init_script(f"""if(!localStorage.getItem('{KEY}')){{
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});
            }}""")
            page.goto(url, wait_until='domcontentloaded', timeout=30000)
            prop = page.get_by_role('button', name='Examine the blue handbell', exact=True)
            start = page.get_by_role('button', name='Restore the note · math & Spot', exact=True)
            expect(prop).to_be_visible(timeout=30000)
            room_dialog = page.locator('#dialog-shade')
            skill = page.locator('.wm-check-overlay')
            prop.tap()
            start.tap()
            question = skill.locator('[data-q]').first
            expect(question).to_be_focused()
            page.keyboard.press('Enter')
            expect(room_dialog).to_be_hidden(timeout=2500)
            expect(question).to_have_class(re.compile(r'\bselected\b'))
            hero = page.locator('#scene')
            initial = hero.get_attribute('data-hero')
            page.keyboard.down('w')
            page.wait_for_timeout(300)
            page.keyboard.up('w')
            expect(hero).to_have_attribute('data-hero', initial)
            page.keyboard.press('Escape')
            expect(skill).to_have_count(0)
            expect(prop).to_be_focused()
            expect(page).to_have_url(url)
            prop.tap()
            start.tap()
            expect(skill).to_be_visible()
            for q in skill.locator('[data-q]').all():
                left, right = map(int, re.findall(r'\d+', q.inner_text()))
                q.tap()
                skill.get_by_role('button', name=f'Answer {left * right}', exact=True).tap()
            expect(page.get_by_role('heading', name='Something hears you', exact=True)).to_be_visible()
            assert page.evaluate('key=>JSON.parse(localStorage.getItem(key)).story.cottageBellTuned', KEY)
            if w == 320:
                page.get_by_role('button', name='Retreat for now', exact=True).tap()
                page.reload(wait_until='domcontentloaded')
                expect(page.locator('#hint')).to_have_text('Ring the blue handbell again.')
                prop.tap()
                page.get_by_role('button', name='Confront the Bellwraith', exact=True).tap()
            else:
                page.get_by_role('button', name='Stand and fight', exact=True).tap()
            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=bellwraith$'), timeout=30000)
            assert not errors, errors
            print(f'PASS {w}: one tap starts Bellwraith, including a return after retreat on the smaller phone', flush=True)
    browser.close()
