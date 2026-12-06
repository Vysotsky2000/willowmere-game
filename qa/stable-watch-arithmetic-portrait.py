"""Play Tackling from the West Stable yard; verify arithmetic, retry and reload."""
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

def test(page, base, width, height):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    if os.getenv('WM_URL'):
        page.on('response', lambda response: os._exit(49) if response.status == 429 else None)
    page.add_init_script(f'''if(!sessionStorage.tackSeed){{
        sessionStorage.tackSeed=1;
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{KEY}',{json.dumps(json.dumps({'started':True,'hp':4,'maxHp':4,'inventory':{'riverPerch':True}}))});
        localStorage.setItem('{KEY}-west-trail-v1',JSON.stringify({{scene:'stable',x:285,y:191,face:'up'}}));
    }}''')
    page.goto(base+'/west-forest/', wait_until='domcontentloaded')
    role = lambda label: page.get_by_role('button', name=label, exact=True)
    state = page.locator('[data-watch-state]')
    go = page.locator('#go')
    peg = lambda side: page.locator(f'[data-side="{side}"]')
    def inspect():
        expect(go).to_be_enabled(timeout=45000)
        role('Paths').tap()
        role('Tack bench · optional').tap()
        expect(go).to_have_text('Inspect the tack bench',timeout=15000)
        go.tap()
        expect(state).to_have_attribute('data-watch-state','intro')
    inspect()
    role('Loosen its buckles').tap()
    expect(peg(0).locator('b')).to_have_text('4')
    expect(page.locator('.watch-hint')).to_have_text('Make both sides equal. Place 6.')
    peg(0).tap()
    expect(peg(0).locator('b')).to_have_text('4 + 6')
    role('Lift last rein').tap()
    expect(peg(0).locator('b')).to_have_text('4')
    for _ in range(3):
        peg(0).tap()
    expect(state).to_have_attribute('data-watch-state','miss')
    expect(peg(0).locator('b')).to_have_text('4 + 6 + 8 + 11 = 29')
    role('Try this attack again').tap()
    for idx,sides in enumerate([[0,0,1],[1,0,1],[1,0,1,1]]):
        for n, side in enumerate(sides):
            button=peg(side)
            expect(button).to_be_in_viewport()
            assert button.bounding_box()['height'] >= 44
            if idx==2 and n==3:
                expect(peg(1).locator('b')).to_have_text('16 + 6 + 13')
                if shots := os.getenv('WM_WATCH_SHOTS'):
                    page.screenshot(path=f'{shots}-{width}.png')
            button.tap()
        expect(state).to_have_attribute('data-watch-state','won' if idx==2 else 'broken')
        if idx==0:
            page.reload(wait_until='domcontentloaded')
            inspect()
            role('Continue at buckle 2').tap()
            expect(page.locator('.watch-count')).to_contain_text('Buckle 2 of 3')
            expect(page.locator('.watch-count')).to_contain_text('Footing 1 of 2')
        elif idx==1:
            role('Retreat safely').tap()
            inspect()
            role('Continue at buckle 3').tap()
            expect(page.locator('.watch-count')).to_contain_text('Buckle 3 of 3')
    role('Return to yard').tap()
    page.reload(wait_until='domcontentloaded')
    inspect()
    expect(role('Face it again')).to_be_visible()
    saved=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    assert saved['hp']==4 and saved['inventory']['riverPerch']
    assert not errors,errors
    print(f'PASS {width}x{height}: real route, sums not answers, miss/undo, three wins, replay after reload, save intact.')

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base=os.getenv('WM_URL',f'http://127.0.0.1:{host.server_port}')
    options={'executable_path':os.getenv('WM_CHROME')}
    if trust:=os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**options)
    for width,height in ((393,852),(320,680)):
        page=browser.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True)
        test(page,base,width,height)
        page.close()
