"""Simulate blocked browser writes, then retry with a disposable hero."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
SELECT = 'willowmere-selected-character-v1'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_SAVES_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=w, height=h), has_touch=True, is_mobile=True) as ctx:
            page = ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=45000)
            card = page.locator('.save-card').first
            name = card.get_by_role('textbox')
            name.fill('Rowan')
            card.get_by_role('combobox').select_option('Ranger')
            page.evaluate("""() => {
                const nativeWrite = Storage.prototype.setItem;
                Storage.prototype.setItem = function(key, value) {
                    if (this === localStorage && key === window.wmRefuseKey)
                        throw new DOMException('Simulated blocked save write', 'QuotaExceededError');
                    return nativeWrite.call(this, key, value);
                };
            }""")
            def refuse(key):
                page.evaluate('key => window.wmRefuseKey = key', key)
            def value(key):
                return page.evaluate('key => localStorage.getItem(key)', key)
            create = card.get_by_role('button', name='Create and play')
            status = card.get_by_role('status')
            refuse(KEY)
            create.tap()
            expect(status).to_have_text('Could not save this hero. Try again.')
            expect(status).to_be_in_viewport()
            expect(name).to_have_value('Rowan')
            expect(card.get_by_role('combobox')).to_have_value('Ranger')
            assert value(KEY) is None and value(SELECT) is None
            refuse(SELECT)
            create.tap()
            expect(status).to_have_text('Hero saved. Tap Play this character to try again.')
            expect(status).to_be_in_viewport()
            play = card.get_by_role('button', name='Play this character')
            expect(play).to_be_focused()
            expect(play).to_be_in_viewport()
            assert value(KEY) is not None and value(SELECT) is None
            play.tap()
            expect(status).to_have_text('Could not open this hero. Try again.')
            expect(status).to_be_in_viewport()
            saved = value(KEY)
            refuse(None)
            play.tap()
            expect(page.get_by_role('heading', name='Your characters')).to_be_hidden(timeout=30000)
            assert value(SELECT) == '1' and value(KEY) == saved
            assert not errors, errors
            print(f'PASS {w}: fresh save failure, retained name/class, activation failure and successful retry', flush=True)
    browser.close()
