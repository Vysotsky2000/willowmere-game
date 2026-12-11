"""Check the real Last Candle touch flow on disposable post-battle saves."""
import ast
import json
import operator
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
    base = os.getenv('WM_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    url = base + '/tavern/' + os.getenv('WM_QUERY', '')
    options = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**options)
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
        page = ctx.new_page()
        page.set_default_timeout(12000)
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        seed = {'started': True, 'className': 'Fighter', 'hp': 12, 'maxHp': 12, 'weapon': 1, 'xp': 20, 'gold': 0, 'tavernPosition': {'x': 455, 'y': 335},
                'story': {'healerRescued': True, 'tavernDoorOpen': True, 'tavernVisited': True,
                          'tavernRatScoutsDefeated': False, 'tavernRatsCleared': False}}
        page.add_init_script(f'''if(!sessionStorage.wmTavernSeed){{
            sessionStorage.wmTavernSeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}''')
        page.goto(url, wait_until='domcontentloaded', timeout=65000)
        hint = page.locator('#hint')
        marker = page.locator('#tavern-marker')
        interact = page.locator('#interact')

        def objective(text):
            expect(hint).to_have_text(text)
            expect(hint).to_be_in_viewport()
            expect(marker).to_be_in_viewport()
            h = hint.bounding_box()
            leave = page.locator('#leave').bounding_box()
            assert h['y'] >= leave['y'] + leave['height'], (h, leave)
            assert h['width'] <= width - 24
            if interact.is_visible():
                m, a = marker.bounding_box(), interact.bounding_box()
                assert m['y'] + m['height'] < a['y'], (m, a)

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

        def move_to(x, y):
            page.evaluate("([x,y])=>sessionStorage.setItem('willowmere-tavern-return',JSON.stringify({x,y,at:Date.now()}))", [x,y])
            page.reload(wait_until='domcontentloaded')
        move_to(646,515)
        expect(interact).to_have_text('Speak to Mara')
        interact.tap()
        expect(page.locator('#dialog-text')).to_contain_text('My last candle is burning, but the room keeps getting darker.')
        button('I’ll search the tavern').tap()
        objective('Search the cellar door at the back.')
        # The first visit guides you without needing the rat-win flags.
        assert not read()['story']['tavernRatScoutsDefeated']
        assert not read()['story']['tavernRatsCleared']
        # An out-of-order tap should offer a real walk, not a dismiss-only button.
        move_to(545,786)
        expect(interact).to_have_text('Inspect the last candle')
        interact.tap()
        button('Step away').tap()
        expect(interact).to_have_text('Inspect the last candle')
        interact.tap()
        button('Go to the cellar door').tap()
        expect(interact).to_have_text('Search the cellar door',timeout=20000)
        assert not read()['story']['tavernRatScoutsDefeated'] and read()['xp']==20
        page.evaluate("(key)=>{const s=JSON.parse(localStorage.getItem(key));s.story.tavernRatScoutsDefeated=true;localStorage.setItem(key,JSON.stringify(s))}", KEY)
        move_to(545,786)
        expect(interact).to_have_text('Inspect the last candle')
        interact.tap()
        button('Go to the food sacks').tap()
        expect(interact).to_have_text('Search food sacks',timeout=20000)
        interact.tap()
        expect(button('Challenge Duke Gnaw')).to_be_visible()
        button('Retreat for now').tap()
        assert not read()['story']['tavernRatsCleared'] and read()['xp']==20
        page.evaluate("(key)=>{const s=JSON.parse(localStorage.getItem(key));s.story.tavernRatScoutsDefeated=true;s.story.tavernRatsCleared=true;localStorage.setItem(key,JSON.stringify(s))}", KEY)
        move_to(455,335)
        objective('Search the cellar door at the back.')
        expect(interact).to_have_text('Search the cellar door')
        interact.tap()
        panel = page.locator('.wm-check-overlay')
        expect(panel).to_contain_text('Spot check')
        page.evaluate('window.wmMathRandom=Math.random;Math.random=()=>.999')
        for q in panel.locator('[data-q]').all():
            a, b = map(int, re.findall(r'\d+', q.inner_text()))
            q.tap()
            panel.get_by_role('button', name=f'Answer {a*b}', exact=True).tap()
        page.evaluate('Math.random=window.wmMathRandom;delete window.wmMathRandom')
        expect(page.locator('#dialog-text')).to_contain_text('A silver trail runs from the latch to the candle on the middle table.')
        button('Go to the last candle').tap()
        objective('Inspect the candle on the middle table.')
        assert read()['xp'] == 24 and read()['story']['tavernClueRead']
        receipt = page.locator('.wm-die-receipt')
        expect(receipt).to_be_visible()
        rect = receipt.bounding_box()
        clue = hint.bounding_box()
        assert rect['y'] >= clue['y'] + clue['height'] + 4, (rect, clue)
        receipt.get_by_text('Roll details', exact=True).tap()
        expect(receipt.locator('details[open]')).to_be_visible()
        assert receipt.bounding_box()['y'] >= clue['y'] + clue['height'] + 4
        if shots := os.getenv('WM_TAVERN_OBJECTIVE_SHOTS'):
            page.screenshot(path=f'{shots}-{width}.png')

        # Arrive from the real cellar on the first tap, without a staged candle position.
        expect(interact).to_have_text('Inspect the last candle')
        interact.tap()
        expect(button('Defend the last candle')).to_be_visible()
        expect(marker).not_to_be_visible()
        expect(receipt.locator('details[open]')).to_be_attached()
        expect(receipt).to_be_hidden()
        button('Not yet').tap()
        expect(receipt.locator('details[open]')).to_be_visible()
        receipt.get_by_text('Roll details', exact=True).tap()

        interact.tap()
        expect(page.locator('#dialog-text')).to_contain_text('The Shade reaches for the flame.')
        art = page.locator('.candle-scene #portrait')
        expect(art).to_be_visible()
        page.wait_for_function("document.querySelector('.candle-scene #portrait')?.naturalWidth===760")
        assert art.bounding_box()['width'] >= width - 64
        expect(button('Defend the last candle')).to_be_in_viewport()
        expect(page.locator('.wm-die-receipt:not(.wm-die-inset)')).to_be_hidden()
        expect(button('Not yet')).to_be_in_viewport()
        if shots := os.getenv('WM_TAVERN_CANDLE_SHOTS'):
            page.screenshot(path=f'{shots}-{width}.png')
        button('Defend the last candle').tap()
        expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=moonshade'))
        win=button('Continue the adventure')
        question=page.locator('#combat-question')
        for _ in range(12):
            enabled=question.locator('[data-combat-answer]:enabled')
            expect(enabled.first.or_(win)).to_be_visible()
            if win.is_visible():
                break
            expr=question.locator('.question').inner_text()
            def solve(node):
                if isinstance(node,ast.Constant) and type(node.value) is int: return node.value
                assert isinstance(node,ast.BinOp), expr
                return {ast.Add:operator.add,ast.Sub:operator.sub,ast.Mult:operator.mul,ast.FloorDiv:operator.floordiv}[type(node.op)](solve(node.left),solve(node.right))
            if expr.startswith('?'):
                a,b=map(int,re.findall(r'\d+',expr)); value=b//a
            else:
                value=solve(ast.parse(expr.split('=')[0].strip().replace('×','*').replace('−','-').replace('÷','//'),mode='eval').body)
            question.locator('[data-combat-answer="'+str(value)+'"]').tap()
        expect(win).to_be_visible()
        win.tap()
        expect(page).to_have_url(re.compile(r'/tavern/'))
        assert read()['story']['tavernShadeCleared']
        xp,gold=read()['xp'],read()['gold']
        expect(interact).to_have_text('Inspect the last candle')
        interact.tap()
        button('Go to Mara').tap()
        objective('Speak to Mara.')
        expect(interact).to_have_text('Speak to Mara',timeout=20000)
        assert read()['xp']==xp and read()['gold']==gold and not read()['story'].get('tavernQuestComplete')
        expect(interact).to_have_text('Speak to Mara')
        interact.tap()
        expect(page.locator('#dialog-text')).to_have_text('Our candle is steady. I saw that silver trail in the open book at the House of Books.')
        button('Got it').tap()
        expect(hint).to_have_class('screen-reader-only')
        expect(marker).not_to_be_visible()
        assert read()['xp'] == xp+14 and read()['gold'] == gold+12
        ctx.close()
        print(f'PASS {width}×{height}: Mara introduction, real cellar Spot, Moon Shade victory, library handoff; persistent cues clear once done.')
    browser.close()
