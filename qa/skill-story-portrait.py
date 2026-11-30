"""Real touch drags, a narrative result, and a short d20 roll."""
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

def drag(client, start, end):
    def pos(box):
        return box['x']+box['width']/2, box['y']+box['height']/2
    x,y=pos(start.bounding_box()); X,Y=pos(end.bounding_box())
    def event(kind, points):
        client.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
    event('touchStart',[{'x':x,'y':y}])
    for t in range(1,13):
        event('touchMove',[{'x':x+(X-x)*t/12,'y':y+(Y-y)*t/12}])
    event('touchEnd',[])

def shot(page, name, width):
    if folder:=os.getenv('WM_STORY_SHOTS'):
        page.screenshot(path=Path(folder)/f'{name}-{width}.png')

def check(browser, base, w, h, hide):
    ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
    page=ctx.new_page(); errors=[]; page.on('pageerror',lambda err:errors.append(str(err)))
    client=ctx.new_cdp_session(page)
    seed=dict(started=True,horrorQuiet=True,xp=7,inventory={'lockpickTools':True},story={'firstNightWarningSeen':True},
              villagePosition={'x':438,'y':563,'face':'up'})
    page.add_init_script(f"""if(!sessionStorage.seed){{
      sessionStorage.seed=1;localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',JSON.stringify({json.dumps(seed)}));
    }}""")
    page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=60000)
    page.locator('#interact').tap(timeout=35000)
    if hide:
        page.keyboard.press('Escape')
        # Real concealment UI with an injected creature at a known distance, not a public game debug flag.
        page.evaluate("""()=>{
          window.hearCount=0;
          const p=WillowmereHorrorHide.create({hero:{x:100,y:100},buildings:[],trees:[{x:100,front:100}],
            bonus:()=>0,stopPlayer(){},challenge:WillowmereSkillChallenge,notify(){}});
          p.connect({aware:()=>true,distance:()=>80,hide(){},hear(){hearCount++;}});
          p.tick(0,false);
        }""")
        page.get_by_role('button',name='Hide from the Pilgrim',exact=True).last.tap()
    else:
        page.get_by_role('button',name='Try the lock',exact=True).tap()
    panel=page.locator('.wm-check-panel')
    expect(panel.locator('.wm-match-prompt')).to_have_count(3)
    page.evaluate("""low=>{
      window.testRolls=0;const random=Math.random;
      Math.random=()=>{
        if(/at (?:completeMatching|quickRoll) /.test(new Error().stack)){testRolls++;return low?.025:.875;}
        return random();
      };
      new MutationObserver(()=>{
        if(document.querySelector('.wm-die-throw')&&!window.motionAt)window.motionAt=performance.now();
        if(document.querySelector('.wm-die-receipt')&&!window.landAt)window.landAt=performance.now();
      }).observe(document.body,{childList:true,subtree:true});
      document.addEventListener('pointerup',()=>{window.releaseAt=performance.now();},{capture:true});
    }""",hide)
    for i,q in enumerate(panel.locator('.wm-match-prompt').all()):
        a,b=map(int,re.findall(r'\d+',q.inner_text()))
        answer=panel.get_by_role('button',name=f'Answer {a*b}',exact=True)
        drag(client,q,answer)
        if i<2:expect(panel.locator('.wm-match-lines path')).to_have_count(i+1)
    expect(page.locator('.wm-die-throw canvas')).to_be_visible(timeout=3500)
    shot(page,'rolling-hide' if hide else 'rolling-lock',w)
    result=page.locator('.wm-die-inset')
    expect(result).to_be_visible()
    timing=page.evaluate('()=>[motionAt-releaseAt,landAt-releaseAt,testRolls]')
    assert timing[0]<110 and 620<timing[1]<950 and timing[2]==1,timing
    expect(result.get_by_role('img')).to_have_attribute('aria-label','Die showing '+('1' if hide else '18'))
    expect(result.locator('details p')).not_to_be_visible()
    if hide:
        expect(panel.get_by_role('heading',name='The Pilgrim spotted you')).to_be_visible()
        expect(panel.get_by_text('A twig snaps. Run to new cover.')).to_be_visible()
        action=panel.get_by_role('button',name='Move away')
    else:
        expect(page.get_by_role('heading',name='Lock opened')).to_be_visible()
        action=page.get_by_role('button',name='Enter the healer’s house')
    expect(action).to_be_in_viewport()
    shot(page,'failed-hide' if hide else 'opened-lock',w)
    if not hide and w == 320:
        page.get_by_role('button', name='Continue exploring', exact=True).tap()
        expect(page.locator('#message')).to_have_text('Tap Enter.')
        expect(page.locator('#interact')).to_have_text('Enter')
        page.locator('#interact').tap()
    else:
        action.tap()
    if hide:
        assert page.evaluate('hearCount')==1
        expect(panel).to_have_count(0)
    else:
        expect(page).to_have_url(re.compile('/healer/'))
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).story.healerDoorOpen',KEY)
    assert not errors,errors
    ctx.close();print(f'PASS {w} {"Hide" if hide else "lock"}: 3 drags, immediate throw, one lasting result/action. {timing}',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options=dict(executable_path=os.getenv('WM_CHROME'))
        if trust:=os.getenv('WM_TRUST_HOME'):
            options.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**options)
        base=os.getenv('WM_STORY_URL',f'http://127.0.0.1:{host.server_port}')
        for width,height in [(393,852),(320,680)]:
            for hide in [False,True]:
                check(browser,base,width,height,hide)
        browser.close()
