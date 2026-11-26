"""Play the library shade variants through the painted room in disposable saves."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAVE = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


WATCH_SHELF = """() => {
    let matte;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.shelfPass = {};
    CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
        if(source instanceof HTMLImageElement && source.src.endsWith('/shelf-shade-v1.svg')
            && !this.canvas.id) matte=this.canvas;
        if(matte && this.canvas.id==='scene' && source===matte) {
            const x=args[0]+matte.width/2;
            const region=x<378?'left':x>641?'right':x>=440&&x<=465?'gap':x>=563&&x<=585?'farGap':null;
            if(region && !(region in window.shelfPass)) {
                const pixels=matte.getContext('2d').getImageData(0,0,matte.width,matte.height).data;
                let visible=0;
                for(let i=3;i<pixels.length;i+=4)if(pixels[i]>24)visible++;
                window.shelfPass[region]=visible;
            }
        }
        return draw.call(this, source, ...args);
    };
}"""


def play(browser, base, width, height, outcome):
    still = width == 320 and outcome == 'never'
    with browser.new_context(viewport={'width': width, 'height': height}, has_touch=True,
                             is_mobile=True, reduced_motion='reduce' if still else 'no-preference') as ctx:
        page = ctx.new_page()
        page.set_default_timeout(12000)
        seed = {'started': True, 'className': 'Fighter', 'level': 1, 'hp': 4, 'maxHp': 4, 'xp': 12, 'gold': 0,
                'stats': {'STR': 14, 'DEX': 12}, 'skills': {'Spot': 1}, 'feats': [],
                'villagePosition': {'x': 923, 'y': 296, 'face': 'up'},
                'libraryPosition': {'x': 510, 'y': 610} if outcome == 'never' else {'x': 534, 'y': 1050},
                'story': {'healerRescued': True, 'tavernQuestComplete': True, 'libraryVisited': True,
                          'libraryPageRead': True}}
        page.add_init_script(f"""if(!sessionStorage.wmShelfSeed){{
            sessionStorage.wmShelfSeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{SAVE}',{json.dumps(json.dumps(seed))});
        }}""")
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', SAVE)

        def photo(label):
            if shots := os.getenv('WM_SHADE_SHOTS'):
                page.screenshot(path=f'{shots}-{width}-{outcome}-{label}.png')

        def enter_combat(origin):
            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=moonshade'))
            expect(page.locator('html')).to_have_attribute('data-library-shade', origin)
            expect(page.locator('#battle')).to_have_css('background-image', re.compile('library-battle-hall-v1.svg'))
            expect(page.locator('#combat-question .question')).to_be_visible()

        def win():
            page.evaluate('Math.random=()=>.05')  # steady guard rolls; ordinary sword, answers and damage
            question = page.locator('#combat-question')
            victory = button('Continue the adventure')
            for _ in range(7):
                active = question.locator('button:enabled').first
                expect(active.or_(victory)).to_be_visible()
                if victory.is_visible():
                    break
                x, y = map(int, re.findall(r'\d+', question.locator('.question').inner_text()))
                question.get_by_role('button', name=str(y//x), exact=True).tap()
            victory.tap()
            expect(page).to_have_url(base + '/house-books/')

        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        expect(page.locator('#village-map')).to_be_enabled(timeout=45000)
        interact = page.locator('#interact')
        expect(interact).to_be_visible()
        interact.tap()
        expect(page).to_have_url(base + '/house-books/')

        if outcome != 'never':
            expect(interact).to_have_text('Chained book (optional)')
            interact.tap()
            # Canonical and the separate book-close-up release use the same five-seal form.
            if button('Read aloud').is_visible():
                button('Read aloud').tap()
            expect(page.locator('#curse-question')).to_be_visible()
            for _ in range(5):
                a, b = map(int, re.findall(r'\d+', page.locator('#curse-question').inner_text()))
                page.locator('#curse-answer').fill(str(a*b))
                button('Read the next line').tap()
            button('Skip scare').tap()
            enter_combat('library-cursed-book')
            assert page.evaluate("MQ.BattleArt.images.shelfShade==null")
            if outcome == 'won':
                photo('optional-battle')
                win()
                assert read()['story']['cursedBookCleansed'] and read()['inventory']['silverBookmark']
            else:
                page.go_back(wait_until='domcontentloaded')
                expect(page).to_have_url(base + '/house-books/')
                assert read()['story']['cursedBookBattle'] and not read()['story'].get('cursedBookCleansed')

        hint = page.locator('#hint')
        expect(hint).to_have_text('Listen at the whispering shelf past the tables.')
        marker = page.locator('#objective-marker')
        page.evaluate(WATCH_SHELF)
        if interact.inner_text() != 'Listen at the whispering shelf':
            marker.tap()
        expect(interact).to_have_text('Listen at the whispering shelf', timeout=16000)
        interact.tap()
        expect(page.locator('#note')).to_have_text('A shadow crosses behind the shelves.')
        expect(hint).to_be_visible()
        expect(page.locator('.wm-scare')).not_to_be_visible()
        page.wait_for_function("window.shelfPass.gap>100 || window.shelfPass.farGap>100")
        photo('shelf')
        expect(button('Fight the Moon Shade')).to_be_visible()
        sampled = page.evaluate('window.shelfPass')
        if still:
            assert set(sampled) in ({'gap'}, {'farGap'}), sampled
        else:
            assert sampled['left'] < sampled['gap'] * .12 and sampled['right'] < sampled['gap'] * .12, sampled
        assert read()['story']['libraryScareSeen']

        button('Step back').tap()
        page.reload()
        expect(hint).to_have_text('Listen at the whispering shelf past the tables.')
        expect(interact).to_have_text('Listen at the whispering shelf')
        page.evaluate(WATCH_SHELF)
        interact.tap()
        expect(button('Fight the Moon Shade')).to_be_visible()
        assert page.evaluate('window.shelfPass') == {}
        button('Fight the Moon Shade').tap()
        enter_combat('library-shade')
        page.wait_for_function("MQ.BattleArt.images.shelfShade?.naturalWidth>0")
        message = page.locator('#battle-message')
        if outcome == 'won':
            expect(message).to_have_text('“You banished my brother.”')
        else:
            expect(message).not_to_contain_text('my brother')
        photo('shelf-battle')
        win()
        expect(hint).to_have_text('Open the archive cabinet at the back right.')
        reward = read()
        assert reward['story']['libraryShadeDefeated'] and reward['story']['libraryPageRead']
        assert not reward['story'].get('libraryCabinetOpen') and not reward.get('testKit')
        assert (reward['xp'], reward['gold']) == ((48, 6) if outcome == 'won' else (30, 3))
        assert bool(reward['story'].get('cursedBookCleansed')) == (outcome == 'won')
        assert not errors, errors
        print(f'PASS {width}×{height} {outcome}: {sampled}, eye-level stage, opening line, classic math and rewards.')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    options = dict(executable_path=os.getenv('WM_CHROME'))
    browser = pw.chromium.launch(**options)
    base = f'http://127.0.0.1:{host.server_port}'
    for w, h in ((393, 852), (320, 680)):
        for case in ('won', 'abandoned', 'never'):
            play(browser, base, w, h, case)
    browser.close()
