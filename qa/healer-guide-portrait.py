"""Normal cottage objective guidance, no quest skip, from phone portrait saves."""
import json, os, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(os.getenv('WM_HEALER_GUIDE_ROOT') or Path(__file__).resolve().parents[1])
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,source,out):
        try:super().copyfile(source,out)
        except (BrokenPipeError,ConnectionResetError):pass

shade_clues={
    'table':'The shadow rises off the floor.',
    'corner':'Two pale eyes blink.',
    'bed':'Something stirs under the blanket.'
}
scenarios=[
 ('table',0,False,False,'shade-table','Search the treatment table','Under the table'),
 ('corner',2,False,False,'shade-corner','Search the dark corner','In the dark corner'),
 ('bed',6,False,False,'shade-bed','Search the sickbed','The sickbed moves'),
 ('moth',7,False,False,'cat','Speak to Moth','Moth · The last shadow'),
 ('door',7,True,False,'healer','Inspect door',None),
 ('rescued',7,True,True,None,None,None)
]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as p:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=p.chromium.launch(**launch)
    base=os.getenv('WM_HEALER_GUIDE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    baseline=bool(os.getenv('WM_HEALER_GUIDE_BASELINE'))
    for w,h in ((393,852),(320,680)):
        for case,bits,cat,rescued,target,interact,title in scenarios[:1] if baseline else scenarios:
            c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='no-preference' if case=='table' and not baseline else 'reduce')
            page=c.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            save={'started':True,'hp':4,'maxHp':4,'gold':11,'xp':7,'inventory':{'riverPerch':True},
                  'story':{'healerDoorOpen':True,'healerScareSeen':True,'healerShades':bits,'healerRescued':rescued,'healerCatFreed':cat}}
            page.add_init_script(f"""localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(save))});Math.random=()=>.99;""")
            page.goto(base+'/healer/',wait_until='domcontentloaded')
            scene=page.locator('#scene');expect(scene).to_have_attribute('data-hero','560,1160',timeout=20000)
            guide=page.locator('#healer-guide');hint=page.locator('#hint')
            before=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
            def shot(name):
                if path:=os.getenv('WM_HEALER_GUIDE_SHOTS'):page.screenshot(path=Path(path)/f'{w}-{case}-{name}.png')
            if baseline:
                expect(hint).to_have_text('Search the treatment table on the right.')
                expect(guide).to_have_count(0);shot('baseline')
                print(f'BASELINE {w}: note at entry but no route or objective control.',flush=True)
            elif not target:
                expect(guide).to_be_hidden()
            else:
                expect(guide).to_be_visible()
                box=guide.bounding_box();assert box['height']>=44 and box['x']+box['width']<=w
                if case=='table':
                    shot('start');guide.tap()
                    expect(guide).to_have_text('Stop walking')
                    expect(scene).to_have_attribute('data-guide',target);shot('guide')
                    guide.tap()
                    expect(scene).not_to_have_attribute('data-guide',target)
                    stopped=scene.get_attribute('data-hero');page.wait_for_timeout(380)
                    assert scene.get_attribute('data-hero')==stopped
                guide.tap()
                expect(scene).to_have_attribute('data-guide',target)
                expect(scene).not_to_have_attribute('data-guide',target,timeout=25000)
                expect(page.locator('#interact')).to_have_text(interact,timeout=4500)
                assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)==before
                shot('arrived')
                if title:
                    page.locator('#interact').tap()
                    expect(page.get_by_role('heading',name=title,exact=True)).to_be_visible()
                    expect(guide).to_be_hidden()
                    if case in shade_clues:
                        dialog=page.get_by_role('dialog')
                        back=dialog.get_by_role('button',name='Back away',exact=True)
                        fight=dialog.get_by_role('button',name='Fight the shade',exact=True)
                        back.tap()
                        expect(dialog).to_be_hidden()
                        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)==before
                        page.locator('#interact').tap()
                        expect(dialog.locator('#dialog-text')).to_have_text(shade_clues[case])
                        expect(dialog.locator('#portrait')).to_be_visible()
                        expect(fight).to_be_in_viewport()
                        shot('reveal')
                        if case=='bed':
                            fight.tap()
                            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=moonshade'),timeout=20000)
                            assert page.evaluate("sessionStorage.getItem('willowmere-healer-monster')")==target
            assert not errors,errors
            c.close()
            print(f'PASS {w} {case} {target or "no early guidance on rescued save"}',flush=True)
    b.close()
