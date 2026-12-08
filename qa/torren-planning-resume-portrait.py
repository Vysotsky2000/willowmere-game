"""Reopen the old armour after Torren's first correct planning answer."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

KEY = 'math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(__file__).resolve().parents[1]))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    b = pw.chromium.launch(**opts)
    base = os.getenv('WM_TORREN_PLANNING_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as c:
            p = c.new_page()
            errors = []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            state = dict(started=True, horrorQuiet=True, gold=14, xp=12, villagePosition={'x':602,'y':803,'face':'up'},
                         inventory={'libraryRootMap':True},story=dict(healerRescued=True,tavernQuestComplete=True,
                            libraryQuestComplete=True,shopDoorOpen=True,forgeRescue='free',torrenNightSeen=True,
                            outfitterQuest='active',outfitterStage=1))
            p.add_init_script(f"""if (!sessionStorage.planningSeed) {{
              sessionStorage.planningSeed=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}', {json.dumps(json.dumps(state))});
            }}""")
            read = lambda: p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=45000)
            p.get_by_role('button',name='Enter the Worn Shield',exact=True).tap(timeout=40000)
            expect(p).to_have_url(re.compile('/shop/'))
            guide = p.locator('#repair-guide')
            bench = p.locator('.repair-bench')
            cue = bench.locator('.repair-instruction')
            plan = lambda name: bench.get_by_role('button',name=name,exact=True)
            expect(guide).to_have_text('Inspect the old armour on the right.')
            guide.tap()
            expect(cue).to_have_text('How many full patches?')
            before=read()
            plan('2 patches').tap()
            expect(cue).to_contain_text('Try again.')
            assert read()==before
            plan('3 patches').tap()
            expect(cue).to_have_text('How many rings are left?')
            bench.get_by_role('button',name='Close workbench').tap()
            if w==320:
                p.locator('#leave').tap()
                p.get_by_role('button',name='Enter the Worn Shield',exact=True).tap(timeout=30000)
            else:
                p.reload(wait_until='domcontentloaded',timeout=45000)
            guide.tap()
            expect(cue).to_have_text('How many rings are left?',timeout=8000)
            if shots := os.getenv('WM_TORREN_PLANNING_SHOTS'):
                p.screenshot(path=f'{shots}-{w}-resume.png')
            before=read()
            plan('1 left').tap()
            expect(cue).to_contain_text('Try again.')
            assert read()==before
            plan('2 left').tap()
            for group in range(3):
                target=bench.locator('.repair-socket.target.waiting').first
                expect(target).to_be_visible()
                box=target.bounding_box()
                p.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
                if group==0:
                    bench.get_by_role('button',name='Close workbench').tap()
                    p.reload(wait_until='domcontentloaded')
                    guide.tap()
                    expect(bench.locator('.repair-count')).to_have_text('1 of 3 patches')
            plan('Lift the mended mail').tap()
            expect(p.get_by_role('dialog',name='Shop conversation').get_by_role('button',name='Find the Bellkeeper’s Cottage',exact=True)).to_be_visible()
            reward=read()
            assert (reward['gold'],reward['xp'])==(34,22)
            assert reward['story']['outfitterQuestComplete'] and 'outfitterBench' not in reward['story']
            p.reload(wait_until='domcontentloaded')
            expect(guide).to_have_text('Find the Bellkeeper’s Cottage')
            assert (read()['gold'],read()['xp'])==(34,22) and not errors
            print(f'PASS {w}: correct division survives exit, remaining arithmetic and fitting paid once',flush=True)
