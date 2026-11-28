"""Touch the live door, brush, and Stable lane Search with disposable slot data.
Pin just the d20 draw. Measure the actual click, first painted stage and receipt.
Set WM_THROW_CLIP to a directory to record the 393px lock throw at native size.
"""
import json
import os
import re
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

def play(browser, base, width, height, scene, reduced, face):
    clip = os.getenv('WM_THROW_CLIP') if (width,scene,reduced,face)==(393,'lock',False,18) else None
    view = {'width':width, 'height':height}
    options = {'record_video_dir':clip,'record_video_size':view} if clip else {}
    ctx = browser.new_context(viewport=view, is_mobile=True, has_touch=True,
                              reduced_motion='reduce' if reduced else 'no-preference', **options)
    page = ctx.new_page()
    errors = []
    page.on('pageerror',lambda error: errors.append(str(error)))
    seed = dict(started=True, xp=7, gold=11, horrorQuiet=True, inventory={'lockpickTools':True},
                skills={'Spot':1}, story={'firstNightWarningSeen':True})
    x,y = (438,563) if scene=='lock' else (141,513)
    seed['villagePosition'] = dict(x=x,y=y,face='up')
    items = {KEY:json.dumps(seed),'willowmere-selected-character-v1':'1'}
    if scene=='forest':
        items[KEY+'-west-trail-v1'] = json.dumps(dict(scene='forest',face='down',x=1038,y=387))
        items[KEY+'-west-forest-light-v1'] = 'daylight'
    page.add_init_script('if(!sessionStorage.seed){sessionStorage.seed=1;for(const [k,v] of Object.entries('+
                         json.dumps(items)+')) localStorage.setItem(k,v);}')
    page.goto(base+('/west-forest/' if scene=='forest' else '/village-2d/'), wait_until='domcontentloaded')
    if scene=='lock':
        page.locator('#interact').tap()
        page.get_by_role('button',name='Try the lock',exact=True).tap()
        pairs=page.locator('.wm-match-prompt').all()
        for i,q in enumerate(pairs):
            a,b=map(int,re.findall(r'\d+',q.inner_text()))
            q.tap()
            if i==0:
                page.locator('.wm-match-answer').filter(has_not_text=re.compile('^'+str(a*b)+'$')).first.tap()
                expect(page.locator('.wm-match-status')).to_contain_text('try another')
                q.tap()
            correct=page.get_by_role('button',name=f'Answer {a*b}',exact=True)
            if i<2: correct.tap()
    elif scene=='search':
        page.get_by_role('button',name=re.compile('Search Stable lane')).tap()
        a,b=map(int,re.findall(r'\d+',page.locator('.wm-quick-equation').inner_text()))
        page.locator(f'[data-answer]:not([data-answer="{a*b}"])').first.tap()
        expect(page.locator('.wm-quick-hint')).to_contain_text('Try another')
        correct=page.locator(f'[data-answer="{a*b}"]')
    else:
        page.locator('#trail[data-feet]').wait_for()
        page.keyboard.down('ArrowDown')
        page.locator('.brush-view').wait_for()
        page.keyboard.up('ArrowDown')
        a,b=map(int,re.findall(r'\d+',page.locator('.brush-question > strong').inner_text()))
        page.locator(f'[data-product]:not([data-product="{a*b}"])').first.tap()
        expect(page.locator('.brush-hint')).to_contain_text('Try another')
        correct=page.locator(f'[data-product="{a*b}"]')
    # During the question, the table must already have been requested.
    assert page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/assets/skill-oak-table.svg'))")
    page.evaluate("""face=>{
      window.traceThrow={count:0}, window.nativeRandom=Math.random;
      Math.random=()=>{
        if(/at (completeMatching|(?:Object\\.)?quickRoll) /.test(new Error().stack)){
          traceThrow.count++; return (face-.5)/20;
        }
        return nativeRandom();
      };
      document.addEventListener('click',()=>{traceThrow.tap=performance.now();},{capture:true,once:true});
      new MutationObserver(()=>{
        const t=traceThrow;
        if(document.querySelector('.wm-die-throw') && !t.motion)t.motion=performance.now()-t.tap;
        if(document.querySelector('.wm-die-receipt') && t.land===undefined)t.land=performance.now()-t.tap;
      }).observe(document.body,{childList:true,subtree:true});
    }""",face)
    box=correct.bounding_box()
    if clip:
        page.wait_for_timeout(580)
        page.evaluate("""document.addEventListener('pointerdown',e=>{
          const ring=document.createElement('i');
          ring.style.cssText='position:fixed;z-index:99999;pointer-events:none;border:2px solid ivory;border-radius:50%;width:24px;height:24px;transform:translate(-50%,-50%);left:'+e.clientX+'px;top:'+e.clientY+'px';
          document.body.append(ring);setTimeout(()=>ring.remove(),110);
        },{capture:true,once:true})""")
    correct.tap()
    page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
    result=page.locator('.wm-die-receipt')
    expect(result).to_be_visible()
    trace=page.evaluate("()=>({...traceThrow})")
    assert trace['count']==1,trace
    assert (trace.get('motion') is None and trace['land']<100) if reduced else (trace['motion']<110 and 650<=trace['land']<=900), trace
    expect(result.get_by_role('img')).to_have_attribute('aria-label',f'Die showing {face}')
    assert not result.locator('details').get_attribute('open')
    success=face>10
    want={'lock':('Lock opens','Still locked'),'search':('You spot something','Nothing found'),
          'forest':('The thorns bend aside.','The thorns hold. Try going around.')}[scene][not success]
    expect(result.locator('strong')).to_have_text(want)
    saved=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    if scene=='lock':
        assert bool(saved['story'].get('healerDoorOpen'))==success
        assert saved['xp']==(13 if success else 8) and saved['story'].get('healerLockFailures',0)==(0 if success else 1)
        expect(page.locator('#sheet-shade')).to_be_visible()
        expect(page.locator('[data-wm-door-roll] canvas')).to_be_visible()
        expect(page.get_by_role('button',name='Enter the healer’s house' if success else 'Try the lock again',exact=True)).to_be_visible()
    if scene=='search':
        assert bool(saved['inventory'].get('clayPonyWhistle'))==success and saved['xp']==7
        if success: expect(page.get_by_text('Collectible found',exact=True)).to_be_visible()
    if scene=='forest':
        expect(page.locator('#sheet')).to_be_hidden()
        assert saved['story'].get('westForestPassages',[])==(['oak-hawthorn'] if success else [])
    if clip:
        page.wait_for_timeout(1000)
    result.locator('summary').tap()
    expect(result.locator('details p')).to_contain_text(f'Die {face} ·')
    expect(result.locator('details p')).to_contain_text('DC ')
    if shots:=os.getenv('WM_THROW_SHOTS'):
        page.screenshot(path=Path(shots)/f'{scene}-{width}-{face}-{reduced}.png')
    assert not errors,errors
    print(width,height,scene,face,'reduced' if reduced else 'motion',trace,flush=True)
    ctx.close()
    if clip: print('video',page.video.path(),flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
        for width,height in [(393,852),(320,680)]:
            for scene in ['lock','search','forest']:
                for reduced in [False,True]:
                    for face in [18,1]:
                        play(browser,f'http://127.0.0.1:{server.server_port}',width,height,scene,reduced,face)
        browser.close()
