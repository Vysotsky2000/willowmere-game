"""Real portrait controls: Bell Echo Duel always displays a true equation."""
import json, os, re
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

def check(browser, base, width, height):
    with browser.new_context(viewport={'width':width,'height':height}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as ctx:
        p = ctx.new_page()
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        fixture = {'started':True, 'xp':18, 'hp':4,
                   'story':{'outfitterQuestComplete':True,'cottageVisited':True}}
        p.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
          if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',{json.dumps(json.dumps(fixture))});""")
        p.goto(base+'/forest-cottage/', wait_until='domcontentloaded', timeout=35000)
        def button(name): return p.get_by_role('button',name=name,exact=True)
        open_duel = button('Face a bell echo')
        open_duel.tap(timeout=28000)
        arena = p.locator('.be-arena')
        equation = arena.locator('.be-equation')
        status = arena.locator('.be-status')
        for i, sign in enumerate(('+','−','×')):
            expect(arena).to_have_attribute('data-phase',str(i))
            expect(equation).to_have_text(re.compile(r'^□ '+re.escape(sign)+r' □ = \d+$'))
            goal = int(equation.inner_text().split(' = ')[1])
            vals = [int(n) for n in arena.locator('.be-key strong').all_inner_texts()]
            calc = {'+':lambda a,b:a+b,'−':lambda a,b:a-b,'×':lambda a,b:a*b}[sign]
            right = next((a,b) for a in vals for b in vals if a!=b and calc(a,b)==goal)
            if i == 0:
                wrong = next((a,b) for a in vals for b in vals if a!=b and calc(a,b)!=goal)
                for num in wrong: button(f'Ring {num}').tap()
                a,b = wrong
                expect(status).to_have_text(f'{a} {sign} {b} = {calc(a,b)}. Need {goal}.')
                expect(status).to_be_in_viewport()
                expect(equation).to_have_text(f'□ {sign} □ = {goal}')
                expect(arena.locator('.be-guard')).to_have_attribute('aria-label','Your guard: 2 of 3')
                if dest:=os.getenv('WM_BELL_EQUATION_SHOTS'):
                    p.screenshot(path=f'{dest}/{width}-retry.png')
            for num in right: button(f'Ring {num}').tap()
        expect(arena).to_have_attribute('data-outcome','won')
        button('Back to the cottage').tap()
        expect(arena).to_have_count(0)
        expect(open_duel).to_be_visible()
        expect(p.locator('#hint')).to_have_text('Read the journal on the workbench.')
        after=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
        for k in ('xp','hp','story'): assert after[k]==fixture[k]
        assert not errors, errors
        print(f'PASS {width}×{height}: accurate wrong-answer feedback, same target retry, three arithmetic wins, original journal objective and save intact',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_BELL_EQUATION_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width,height in ((393,852),(320,680)):check(browser,base,width,height)
    browser.close()
