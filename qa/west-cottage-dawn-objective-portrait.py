"""Play the West Cottage dawn trail with no dialogue needed for directions."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CLUES = ('Look for the flower beside the bed.', 'Count the embers in the hearth on the right.',
         'Set the candle beside the bed.', 'Watch the window on the back wall.',
         'Dawn letter saved · Pack → Finds → Letters.')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def play(browser, base, width, height, first):
    with browser.new_context(viewport={'width': width, 'height': height},
                             is_mobile=True, has_touch=True, reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(f"""if(!sessionStorage.dawnFixture){{
          sessionStorage.dawnFixture='1';localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('math-quest-willowmere-v3', JSON.stringify({{
            started:true,hp:6,gold:9,inventory:{{}},story:{{healerRescued:true,lastMorningStage:{first}}}
          }}));
        }}""")
        page.goto(base + '/west-cottage/', wait_until='domcontentloaded')
        tip = page.locator('#tip')
        action = page.locator('#action')
        def btn(name):
            return page.get_by_role('button', name=name, exact=True)
        def track():
            page.evaluate("""() => {
                const a=window.WillowmereAppearance, draw=a.draw;
                a.draw=function(g, sprite) {
                    window.dawnHero=[sprite.x,sprite.y];return draw.apply(this,arguments);
                };
            }""")
        def walk(axis, target):
            page.evaluate('document.activeElement?.blur()')
            page.wait_for_function('Array.isArray(window.dawnHero)')
            sign = 1 if page.evaluate('i=>window.dawnHero[i]', axis) < target else -1
            key = ('ArrowRight' if sign > 0 else 'ArrowLeft') if axis == 0 else ('ArrowDown' if sign > 0 else 'ArrowUp')
            page.keyboard.down(key)
            try:
                page.wait_for_function('([i,t,s])=>(window.dawnHero[i]-t)*s>=-4',
                                       arg=[axis,target,sign], timeout=8000)
            finally:
                page.keyboard.up(key)
        def visible_clue(stage):
            expect(tip).to_have_text(CLUES[stage], timeout=25000)
            expect(tip).to_be_visible()
            expect(tip).to_be_in_viewport()
        visible_clue(first)
        track()
        page.wait_for_timeout(9400)
        visible_clue(first)
        if directory := os.getenv('WM_DAWN_SHOTS'):
            page.screenshot(path=Path(directory) / f'dawn-{width}-arrival.png')
        # Walk up the centre, then use the real action buttons.
        if first == 0:
            walk(1, 493)
            walk(0, 410)
            expect(action).to_have_text('Look at the moonwhite flower')
            action.tap()
            btn('Try the hearth').tap()
            visible_clue(1)
            walk(0, 728)
        else:
            walk(1, 493)
            walk(0, 728)
        expect(action).to_have_text('Count the hearth embers')
        action.tap()
        page.locator('#answer').fill('3')
        btn('Check answer').tap()
        expect(page.locator('#feedback')).to_have_text('Not quite. Count again.')
        page.locator('#answer').fill('12')
        btn('Check answer').tap()
        btn('Continue').tap()
        visible_clue(2)
        # Use the same resumed route from both viewport widths.
        page.reload(wait_until='domcontentloaded')
        visible_clue(2)
        track()
        walk(1, 493)
        walk(0, 410)
        expect(action).to_have_text('Set the bedside candle')
        action.tap()
        page.locator('#answer').fill('11')
        btn('Check answer').tap()
        btn('Continue').tap()
        visible_clue(3)
        walk(0, 510)
        walk(1, 490)
        expect(action).to_have_text('Watch the window')
        action.tap()
        expect(page.get_by_role('heading', name='The Last Morning')).to_be_visible()
        btn('Keep the letter').tap()
        visible_clue(4)
        if directory := os.getenv('WM_DAWN_SHOTS'):
            page.screenshot(path=Path(directory) / f'dawn-{width}-done.png')
        page.reload(wait_until='domcontentloaded')
        visible_clue(4)
        saved = page.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))")
        assert saved['inventory']['lastMorningLetter'] is True
        assert saved['story']['lastMorningStage'] == 4
        assert saved['hp'] == 6 and saved['gold'] == 9
        # The persistent objective names the actual controls for the saved item.
        pack = page.get_by_role('button', name='Open hero collection and equipment')
        expect(pack).to_be_in_viewport()
        pack.tap()
        btn('Finds').tap()
        btn('Letters').tap()
        page.locator('[data-wc-kind="letter"][data-wc-id="lastMorningLetter"]').tap()
        expect(page.get_by_role('heading', name='Letter from the Last Morning')).to_be_visible()
        expect(page.locator('.wc-detail')).to_contain_text('We heard the first bell as the sun rose.')
        page.get_by_role('button', name='Close inventory').tap()
        visible_clue(4)
        assert page.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))") == saved
        assert not errors, errors
        print(f'PASS {width}×{height} from stage {first}: persistent clues, arithmetic retry, dawn, reload and one letter.', flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_DAWN_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for width, height, start in ((393, 852, 0), (320, 680, 1)):
        play(browser, base, width, height, start)
    browser.close()
