"""Touch test for exact wrong-pair feedback through the live two-phase duel."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(os.getenv('WM_DUEL_ROOT', str(Path(__file__).resolve().parents[1])))
KEY = 'math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
    base = f'http://127.0.0.1:{host.server_port}'
    seed = {'started': True, 'story': {'gardenRootsComplete': True}, 'inventory': {'millRootToken': True}, 'xp':17, 'gold':9, 'hp':3}
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
          sessionStorage.wmSeeded=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}""")
        page.goto(base+'/sluice-warden/')
        def button(name):
            return page.get_by_role('button',name=name,exact=True)
        def read():
            return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        def product(text):
            a,b=map(int,text.split('×'))
            return a*b
        status = page.locator('#duel-status')
        strength = page.locator('#warden-health')
        eqs = page.locator('#equations button')
        nums = page.locator('#products button')
        button('Begin the duel').tap()
        expect(eqs).to_have_count(3)
        # Snapshot red cards synchronously in the real click event before the short flash fades.
        page.evaluate("""()=>{window.wmWrongCards=[];document.querySelector('#match-table').addEventListener('click',()=>{
            const a=Array.from(document.querySelectorAll('#match-table button.wrong'),b=>[b.dataset.sluiceSide,b.textContent]);
            if(a.length)window.wmWrongCards=a;
        });}""")
        wrong_equation = eqs.first.inner_text()
        wrong_product = next(v for v in nums.all_text_contents() if int(v)!=product(wrong_equation))
        for first, second in ((button(wrong_equation),button(wrong_product)),(button(wrong_product),button(wrong_equation))):
            first.tap()
            expect(first).to_have_attribute('aria-pressed','true')
            second.tap()
            expect(status).to_contain_text('Not a match')
            colored = page.evaluate('window.wmWrongCards')
            assert len(colored)==2 and {tuple(x) for x in colored}=={('equation',wrong_equation),('product',wrong_product)}, colored
            assert strength.evaluate('el=>el.value') == 8
            assert read() == seed
            expect(page.locator('#match-table button.wrong')).to_have_count(0)
        def finish():
            for phase in (1,2):
                for hit in range(4):
                    equation = eqs.first.inner_text()
                    answer = str(product(equation))
                    if hit%2:
                        button(answer).tap()
                        button(equation).tap()
                    else:
                        button(equation).tap()
                        button(answer).tap()
                    assert strength.evaluate('el=>el.value') == 8-(phase-1)*4-hit-1
                if phase==1:
                    button('Begin phase two').tap()
            expect(status).to_contain_text('Victory')
        finish()
        got=read()
        assert got=={**seed,'story':{**seed['story'],'sluiceWardenDefeated':True},'inventory':{**seed['inventory'],'sluiceSeal':True}}, got
        page.reload()
        expect(status).to_contain_text('Replay the duel for practice.')
        button('Begin the duel').tap()
        if width==393:
            finish()
            assert read()==got
            button('Return to the Old Mill').tap()
            expect(page).to_have_url(base+'/village-2d/')
        assert not errors,errors
        ctx.close()
        print(f'PASS {width}px: only the two chosen cards flash; both selection orders, no wrong-answer penalty, two phases, one seal, and replay.')
    browser.close()
