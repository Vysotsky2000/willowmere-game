"""Normal Village Map entry, mid-lock reload, and finished lock / explicit reset."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json,os,re
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def move(p,name):
    p.get_by_role('button',name=name,exact=True).tap()
def open_locks(p):
    p.get_by_role('button',name='⌖ Village Map',exact=True).tap(timeout=30000)
    move(p,'Rune Locks · Practice')
    expect(p.get_by_role('heading',name='The Rune Locks')).to_be_visible()

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--no-sandbox'])
    base=f'http://127.0.0.1:{host.server_port}'
    for w,h in [(393,852),(320,680)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
        p=ctx.new_page();errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        seed={'started':True,'className':'Fighter','gold':18,'hp':4,'maxHp':4,'xp':7,'horrorQuiet':True,'story':{'firstNightWarningSeen':True}}
        p.add_init_script(f"""if(!sessionStorage.qaRune){{
          sessionStorage.qaRune='1';localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(seed))});}}""")
        p.goto(base+'/village-2d/',wait_until='domcontentloaded')
        open_locks(p)
        original=p.evaluate("()=>localStorage.getItem('math-quest-willowmere-v3')")
        lhs=p.locator('#left').inner_text();rhs=int(p.locator('#right').inner_text())
        m=re.fullmatch(r'\(x ([+−]) (\d+)\) × (\d+)',lhs);assert m,lhs
        sign,offset,factor=m[1],int(m[2]),int(m[3])
        move(p,f'× {factor}')
        expect(p.locator('#feedback')).to_be_visible()
        expect(p.locator('#step')).to_have_text('STEP 1 OF 4')
        move(p,f'÷ {factor}')
        expect(p.locator('#step')).to_have_text('STEP 2 OF 4')
        p.reload()
        expect(p.locator('#step')).to_have_text('STEP 2 OF 4')
        expect(p.locator('#right')).to_have_text(f'{rhs} ÷ {factor}')
        inner=rhs//factor
        move(p,str(inner));move(p,f'{"+" if sign=="−" else "−"} {offset}')
        answer=inner+(offset if sign=='−' else -offset)
        move(p,str(answer))
        expect(p.locator('#count')).to_have_text('1 / 6 locks opened')
        p.reload()
        expect(p.locator('#step')).to_have_text('LOCK OPENED')
        expect(p.locator('#right')).to_have_text(str(answer))
        expect(p.locator('#count')).to_have_text('1 / 6 locks opened')
        p.get_by_role('link',name='Return to village').tap()
        open_locks(p)
        expect(p.locator('#count')).to_have_text('1 / 6 locks opened')
        expect(p.get_by_role('button',name='Next lock')).to_be_in_viewport()
        move(p,'Next lock')
        expect(p.locator('#left')).not_to_have_text(lhs)
        same=p.locator('#left').inner_text()
        p.once('dialog',lambda dialog:dialog.dismiss())
        move(p,'Start a new set')
        expect(p.locator('#left')).to_have_text(same)
        expect(p.locator('#count')).to_have_text('1 / 6 locks opened')
        p.once('dialog',lambda dialog:dialog.accept())
        move(p,'Start a new set')
        expect(p.locator('#count')).to_have_text('0 / 6 locks opened')
        p.reload()
        expect(p.locator('#count')).to_have_text('0 / 6 locks opened')
        # Rune practice does not award or directly modify hero progress.
        now=p.evaluate("()=>JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))")
        assert all(now[k]==json.loads(original)[k] for k in ('gold','xp','hp','maxHp')),now
        assert not errors,errors
        print(f'PASS {w}x{h}: normal entry, wrong answer, exact mid-lock reload, completed receipt, return/reopen, cancel/reset without rewards.',flush=True)
        ctx.close()
    browser.close()
