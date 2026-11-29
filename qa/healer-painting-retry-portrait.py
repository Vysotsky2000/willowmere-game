"""Recover the first healer room or exact return point after painting loss."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,source,out):
        try:super().copyfile(source,out)
        except (BrokenPipeError,ConnectionResetError):pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    base=os.getenv('WM_HEALER_RETRY_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    browser=pw.chromium.launch(**launch)
    for w,h,returned in ((393,852,False),(320,680,True)):
        with browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,
                                 reduced_motion='reduce') as ctx:
            page=ctx.new_page();errors=[];attempts=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.on('response',lambda r:os._exit(49) if r.status==429 else None)
            state={'started':True,'hp':4,'xp':9,'gold':12,
                   'story':{'healerDoorOpen':True,'healerScareSeen':True,'healerShades':2 if returned else 0},
                   'inventory':{'riverPerch':True}}
            page.add_init_script(f"""if (!sessionStorage.healerRetrySeed) {{
              sessionStorage.healerRetrySeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
              if ({str(returned).lower()}) sessionStorage.setItem('willowmere-healer-return',
                JSON.stringify({{x:560,y:1100,at:Date.now()}}));
            }}""")
            def reject(route):
                attempts.append(route.request.url)
                if len(attempts)<=2:route.abort('failed')
                else:route.continue_()
            page.route(re.compile(r'/healer/healer-house-v1\.webp(?:\?|$)'),reject)
            page.goto(base+'/healer/',wait_until='domcontentloaded')
            retry=page.get_by_role('button',name='Retry cottage')
            scene=page.locator('#scene');hint=page.locator('#hint')
            for nth in (1,2):
                expect(retry).to_be_visible(timeout=16000)
                expect(hint).to_contain_text('Try again or return to the village.')
                expect(scene).not_to_have_attribute('data-hero',re.compile(r'\d+,\d+'))
                assert len(attempts)==nth and page.get_by_role('button',name='↶ Village').is_visible()
                assert retry.bounding_box()['height']>=44
                if out:=os.getenv('WM_HEALER_RETRY_SHOTS'):
                    page.screenshot(path=Path(out)/f'{w}-retry.png')
                retry.tap()
            expect(retry).to_be_hidden()
            expect(scene).to_have_attribute('data-hero','560,1100' if returned else '560,1160',timeout=18000)
            expect(hint).to_contain_text('dark corner' if returned else 'treatment table')
            expect(page.get_by_role('button',name='Guide me')).to_be_visible()
            assert len(attempts)==len(set(attempts))==3
            if out:=os.getenv('WM_HEALER_RETRY_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-ready.png')
            page.get_by_role('button',name='↶ Village').tap()
            expect(page).to_have_url(base+'/village-2d/',timeout=20000)
            assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)==state
            assert not errors,errors
            print(f'PASS {w}: in-room painting retry keeps position, quest clue, save and Village exit.',flush=True)
    browser.close()
