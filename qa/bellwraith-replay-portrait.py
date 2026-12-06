"""Play the actual shield replay again with an already-earned Bellbreaker."""
import json, os, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_BELL_REPLAY_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((320,680),(393,852)):
        with browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce' if w==320 else 'no-preference') as ctx:
            page=ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:os._exit(49) if r.status==429 else None)
            seed=dict(started=True,hp=3,gold=9,xp=15,story={'cottageShadeDefeated':True},inventory={'lockpickTools':True},
                      badgeBook={'blocks':3,'earned':['bellbreaker'],'seen':['bellbreaker']})
            page.add_init_script(f"""if(!sessionStorage.wmBellReplay){{
                sessionStorage.wmBellReplay='1';
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            }}""")
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
            page.locator('#character').tap()
            page.locator('[data-sheet-action="show-badge-book"]').tap()
            row=page.locator('[data-badge-id="bellbreaker"]')
            expect(row).to_contain_text('Earned')
            before=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            again=row.get_by_role('button',name='Practise with Bellwraith’s echo',exact=True)
            for correct in (True,False,True):
                again.tap()
                prompt=page.locator('.legacy-shield-frame')
                expect(prompt).to_contain_text('Raise your shield')
                equation=prompt.locator('p').inner_text()
                match=re.fullmatch(r'(\d{2}) − ([1-9]) = \?',equation)
                assert match,equation
                a,b=map(int,match.groups())
                assert b<=a%10,equation
                if correct:
                    page.locator(f'[data-shield-value="{a-b}"]').tap()
                    expect(page.get_by_role('status').get_by_text('Shield holds!',exact=True)).to_be_visible()
                else:
                    page.locator(f'[data-shield-value]:not([data-shield-value="{a-b}"])').first.tap()
                    expect(page.locator('.badge-notice')).to_contain_text('The echo passes through.')
            expect(again).to_be_visible()
            after=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            for key in ('hp','gold','xp','story','inventory'):
                assert after[key]==before[key],(key,after[key])
            assert after['badgeBook']['blocks']==3 and after['badgeBook']['earned']==['bellbreaker']
            assert not errors,errors
            print(f'PASS {w}: earned Bellbreaker can miss and block twice without new rewards.',flush=True)
    browser.close()
