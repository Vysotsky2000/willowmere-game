"""Actual road-follower sheet with disposable portrait profiles and a deterministic encounter."""
import json, os, re
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def exercise(browser,base,width,height,passed,reduced):
    ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,
                            reduced_motion='reduce' if reduced else 'no-preference')
    page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    seed=dict(started=True,horrorQuiet=True,xp=7,inventory={},story={'firstNightWarningSeen':True},
              villagePosition={'x':438,'y':563,'face':'up'})
    page.add_init_script(f"""if(!sessionStorage.witnessSeed){{sessionStorage.witnessSeed=1;
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{KEY}',JSON.stringify({json.dumps(seed)}));}}""")
    page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=60000)
    expect(page.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'),timeout=35000)
    page.evaluate("""()=>{
       const h={x:500,y:500};
       const f=WillowmereRoadFollower.create({hero:h,bushes:[{x:500,front:500}],quiet:()=>false,notify(){},attack(){}});
       f.tick(200,400,false);window.qaFollower=f;
    }""")
    page.get_by_role('button',name='Hide · maths + d20',exact=True).last.tap()
    panel=page.locator('.wm-check-panel')
    expect(panel.locator('.wm-match-prompt')).to_have_count(3)
    before=page.evaluate('k=>localStorage.getItem(k)',KEY)
    page.evaluate("""n=>{
      const rand=Math.random;window.testRolls=0;
      Math.random=()=>{if(/at quickRoll /.test(new Error().stack)){testRolls++;return n;}return rand();};
      new MutationObserver(()=>{
        if(document.querySelector('.wm-die-throw')&&!window.motionAt)window.motionAt=performance.now();
        if(document.querySelector('.wm-witness-line')&&!window.landAt)window.landAt=performance.now();
      }).observe(document.body,{childList:true,subtree:true});
      document.addEventListener('pointerup',()=>{window.releaseAt=performance.now();},{capture:true});
    }""",.875 if passed else .025)
    for q in panel.locator('.wm-match-prompt').all():
        a,b=map(int,re.findall(r'\d+',q.inner_text()))
        q.tap();panel.get_by_role('button',name=f'Answer {a*b}',exact=True).tap()
    if not reduced: expect(page.locator('.wm-die-throw canvas')).to_be_visible()
    result=panel.locator('.wm-witness-line')
    expect(result).to_have_text('You slip into hiding. Stay still.' if passed else 'A twig snaps. It heard you!')
    rolled=18 if passed else 1
    expect(panel.locator('.wm-witness-rolled')).to_have_text(f'D20 · {rolled} rolled')
    expect(panel.locator('.wm-witness-detail')).to_contain_text(f'{rolled} (die)')
    expect(panel.locator('.wm-witness-bonus')).to_contain_text('Accuracy +2')
    expect(panel.locator('img')).to_have_attribute('src','/assets/carved-d20-still.webp')
    assert panel.locator('.wm-witness-art').bounding_box()['height']>=177
    page.wait_for_function("document.querySelector('.wm-witness-art img').naturalWidth>0")
    expect(page.locator('.wm-die-receipt')).to_have_count(0)
    timing=page.evaluate('()=>[window.motionAt?motionAt-releaseAt:null,landAt-releaseAt,testRolls]')
    assert timing[2]==1 and (timing[1]<130 if reduced else timing[0]<110 and 625<timing[1]<950),timing
    action=panel.get_by_role('button',name='Continue',exact=True)
    expect(action).to_be_in_viewport()
    if folder:=os.getenv('WM_WITNESS_SHOTS'):
        page.screenshot(path=Path(folder)/f'witness-{width}-{passed}.png')
    (action if passed else panel.get_by_role('button',name='Close result',exact=True)).tap()
    expect(panel).to_have_count(0)
    assert page.evaluate('qaFollower.isHidden()')==passed
    assert not page.evaluate('qaFollower.isChecking()')
    assert page.evaluate('k=>localStorage.getItem(k)',KEY)==before
    assert not errors,errors
    ctx.close();print(f'PASS {width}×{height} roll {rolled}: saved state, result, consequence and timing {timing}',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if trust:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**opts)
        base=os.getenv('WM_WITNESS_URL',f'http://127.0.0.1:{host.server_port}')
        for width,height in [(393,852),(320,680)]:
            for passed in [False,True]:
                exercise(browser,base,width,height,passed,passed and width==320)
        browser.close()
