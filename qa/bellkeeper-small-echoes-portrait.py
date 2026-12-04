"""Exercise both nearby painted spirits, including a miss and save isolation."""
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


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    args = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        args.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**args)
    base = os.getenv('WM_SMALL_ECHO_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w, h in ((393,852),(320,680)):
        with browser.new_context(viewport=dict(width=w,height=h), has_touch=True, is_mobile=True, reduced_motion='reduce') as ctx:
            p = ctx.new_page()
            errors = []; p.on('pageerror',lambda e:errors.append(str(e)))
            seed = dict(started=True, gold=18, xp=23, hp=4, story=dict(outfitterQuestComplete=True,cottageVisited=True))
            p.add_init_script(f"""if(!sessionStorage.wmSmallEchoSeed){{
              sessionStorage.wmSmallEchoSeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            }}""")
            p.goto(base+'/forest-cottage/',wait_until='domcontentloaded',timeout=50000)
            def button(name): return p.get_by_role('button',name=name,exact=True)
            def save(): return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
            def approach(name):
                expect(p.locator('.minor-echo')).to_have_count(0)
                button('Walk there').tap(timeout=30000)
                expect(button('Fight '+name)).to_be_visible(timeout=18000)
                button('Fight '+name).tap()
            def hit(op, correct=True):
                target=p.locator('.minor-task')
                line=target.inner_text()
                a,b=map(int,re.findall(r'\d+',line))
                assert op in line
                n=a+b if op=='+' else a-b
                if correct: button(str(n)).tap()
                else: button(str(n+10)).tap()
            for i,(name,op) in enumerate([('Floor Spark','+'),('Ash Knot','−')]):
                approach(name)
                expect(p.get_by_role('heading',name=name,exact=True)).to_be_visible()
                p.locator('.minor-stage img').evaluate('img=>img.decode()')
                if folder:=os.getenv('WM_SMALL_ECHO_SHOTS'):
                    p.screenshot(path=Path(folder)/f'{w}-{i}-start.png')
                if not i:
                    hit(op,False); expect(p.locator('.minor-health')).to_have_text('Foe 2 / 2   ·   Guard 1 / 2')
                    p.wait_for_function("document.querySelector('.minor-choices button:not(:disabled)')")
                    hit(op,False); expect(button('Try again')).to_be_visible()
                    assert not save()['story'].get('cottageMinorEchoes')
                    button('Try again').tap()
                hit(op); expect(p.locator('.minor-health')).to_have_text('Foe 1 / 2   ·   Guard 2 / 2')
                p.wait_for_function("document.querySelector('.minor-choices button:not(:disabled)')")
                if not i:
                    p.evaluate("""key=>{
                        const setItem=Storage.prototype.setItem;
                        window.rejectEchoSave=true;
                        Storage.prototype.setItem=function(k,v){
                            if(window.rejectEchoSave&&k===key&&JSON.parse(v).story?.cottageMinorEchoes?.spark)
                                throw new DOMException('QA storage failure','QuotaExceededError');
                            return setItem.call(this,k,v);
                        };
                    }""",KEY)
                hit(op)
                if not i:
                    expect(p.locator('.minor-task')).to_have_text('Win not saved')
                    expect(button('Back to the cottage')).to_have_count(0)
                    assert not save()['story'].get('cottageMinorEchoes')
                    button('Retry save').tap()
                    expect(p.locator('.minor-task')).to_have_text('Win not saved')
                    p.evaluate("window.rejectEchoSave=false")
                    button('Retry save').tap()
                expect(button('Back to the cottage')).to_be_visible()
                if folder:=os.getenv('WM_SMALL_ECHO_SHOTS'):
                    p.screenshot(path=Path(folder)/f'{w}-{i}.png')
                button('Back to the cottage').tap()
                expect(button('Fight '+name)).to_be_hidden()
            final=save()
            assert final['story']['cottageMinorEchoes']=={'spark':True,'knot':True}
            for prop in ('hp','gold','xp'): assert final[prop]==seed[prop]
            assert not final['story'].get('cottageJournalRead')
            expect(p.locator('#hint')).to_have_text('Read the journal on the workbench.')
            # Reload preserves earned calm but leaves original journal objective active.
            p.reload(wait_until='domcontentloaded')
            expect(p.locator('#hint')).to_have_text('Read the journal on the workbench.',timeout=35000)
            expect(button('Fight Ash Knot')).to_be_hidden()
            assert not errors, errors
            print(f'PASS {w}: found both spirits, miss/retry, addition/subtraction, wins and original quest intact',flush=True)
    browser.close()
