"""Nell's flower quest stays usable while her optional sister hint waits."""
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
garden = runpy.run_path(str(ROOT / 'qa/garden-roots-portrait.py'))
KEY = garden['KEY']
PENDING = 'willowmere-memory-surprise-v1:' + KEY

def play(browser, base, w, h):
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        garden['seed'](page, [201, 429], {
            'alchemistWorkshopComplete': True, 'compassMemoryTaken': True,
            'cottageShadeDefeated': True,
        }, {'gardenSurveySketch': True, 'lastMorningLetter': True}, contract=True)
        btn = lambda label: garden['button'](page, label)
        saved = lambda: garden['save'](page)
        pending = lambda: page.evaluate('key=>localStorage.getItem(key)', PENDING)
        page.goto(base + '/save-tools/memory-thief/', wait_until='domcontentloaded')
        page.get_by_label('Choose a saved hero').select_option('1')
        btn('Arm the road surprise').tap()
        expect(page.get_by_role('status')).to_contain_text('Ready.')
        armed = pending()
        assert armed
        def visit():
            page.goto(base + '/village-2d/', wait_until='domcontentloaded')
            garden['at_door'](page, [201, 429])
            page.locator('#interact').tap()
            expect(btn('Enter West Cottage')).to_be_visible(timeout=12000)
        visit()
        sister = btn('Have you seen my sister?')
        if os.getenv('WM_NELL_REPRO'):
            expect(sister).to_be_visible()
            sister.tap()
            expect(page.locator('.sister-talk')).to_contain_text('Who do you mean?')
            assert pending() == armed
            print(f'REPRO {w}: Nell reveals the compass hint despite the armed road encounter.', flush=True)
            return
        expect(sister).to_have_count(0)
        btn('Ask about Garrick’s flowers').tap()
        btn('I’ll find you a flower').tap()
        expect(btn('I’ll visit Garrick’s garden')).to_be_visible()
        expect(sister).to_have_count(0)
        assert saved()['story']['villagerFlowerAsked']
        btn('Enter West Cottage').tap()
        expect(page).to_have_url(base + '/west-cottage/')
        expect(page.get_by_text('Dawn letter saved',exact=False)).to_be_visible(timeout=30000)
        for _ in range(25):
            if btn('Speak to Nell').is_visible(): break
            page.keyboard.down('ArrowUp')
            page.wait_for_timeout(200)
            page.keyboard.up('ArrowUp')
        expect(btn('Speak to Nell')).to_be_visible()
        btn('Speak to Nell').tap()
        expect(page.locator('.wood-story')).to_be_visible()
        expect(sister).to_have_count(0)
        assert pending() == armed
        assert saved()['story']['villagerFlowerAsked']
        # The won-encounter integration is covered separately. Consume the same
        # test-only marker with the real API to check the return of the question.
        page.evaluate("""key=>{
            const m=window.WillowmereMemorySurprise;
            const armed=m.read(localStorage,key);
            m.walk(localStorage,key,armed.left);
            m.road(localStorage,sessionStorage,key);
            if(!m.complete(localStorage,sessionStorage,key,armed.nonce))throw Error('not consumed');
        }""", KEY)
        visit()
        expect(sister).to_be_visible()
        sister.tap()
        expect(page.locator('.sister-talk')).to_contain_text('Who do you mean?')
        assert pending() is None and saved()['story']['villagerFlowerAsked']
        assert not errors, errors
        print(f'PASS {w}: both Nell entry points wait, the flower quest still saves, and the optional question returns.', flush=True)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(garden['Quiet'], directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        opts = dict(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        if trust := os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
        browser = pw.chromium.launch(**opts)
        base = os.getenv('WM_NELL_BASE', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w, h in ((393,852), (320,680)):
            play(browser, base, w, h)
        browser.close()
