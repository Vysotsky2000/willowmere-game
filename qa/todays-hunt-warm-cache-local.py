"""Load old badge scripts, then roll out the local hunt on the same origin."""
import os
from collections import Counter
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import expect,sync_playwright

root=Path(__file__).resolve().parents[1]
old=Path(str(root)+'-old')
served=Counter()
phase='old'
key='math-quest-willowmere-v3'

class Host(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(old if phase=='old' else root),**kw)
    def log_message(self,*_):pass
    def end_headers(self):
        if self.path.startswith('/badges/'):
            served[(phase,self.path)]+=1
            self.send_header('Cache-Control','public,max-age=900')
        else:self.send_header('Cache-Control','no-store')
        super().end_headers()

with ThreadingHTTPServer(('127.0.0.1',0),Host) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/village-2d/'
    browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--no-sandbox'])
    for w,h in ((393,852),(320,680)):
        phase='old'
        errors=[]
        requests=[]
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,timezone_id='Europe/Moscow') as ctx:
            ctx.on('request',lambda r:requests.append(r.url))
            p=ctx.new_page()
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.add_init_script("""if(!sessionStorage.wmWarmFixture){
               localStorage.setItem('willowmere-selected-character-v1','1');
               localStorage.setItem('math-quest-willowmere-v3',JSON.stringify({started:true,level:6,hp:24,maxHp:24,weapon:2,roamWins:10,story:{healerRescued:true},sixWinStreak:{best:7}}));
               sessionStorage.wmWarmFixture='1';
            }""")
            p.goto(url,wait_until='load')
            p.locator('#character').tap()
            p.locator('[data-sheet-action="show-badge-book"]').tap()
            expect(p.locator('.badge-book-title')).to_be_visible()
            old_requests=[path for path in requests if '/badges/' in path]
            assert any('book.js?v=badge-save2' in path for path in old_requests),old_requests
            assert not any('six-win.js' in path for path in old_requests),old_requests
            phase='new'
            p.goto(url+'?from=update',wait_until='load')
            p.locator('#character').tap()
            expect(p.get_by_label('Daily lanterns')).to_be_visible()
            expect(p.get_by_label('Daily lanterns')).to_contain_text('Best streak · 7 days')
            p.locator('[data-sheet-action="show-badge-book"]').tap()
            row=p.locator('[data-badge-id="six-win-7"]')
            expect(row).to_have_class('earned')
            assert row.locator('img').evaluate('e=>e.complete && e.naturalWidth>0')
            for n in ('book.js','progress.js','art.js','six-win.js','six-win.css','todays-hunt.js'):
                assert served.get(('new','/badges/'+n+'?v=daily-hunt1')), (n,served)
            assert all(urlparse(req).netloc==urlparse(url).netloc and '/players/' not in req for req in requests),requests
            assert not errors,errors
            print(f'PASS {w}: old cached scripts, new six-version assets and a real illustrated earned badge; no roster or off-origin requests',flush=True)
    browser.close()
