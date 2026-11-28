"""Exercise the real West Stable doorway, touch attacks, persistence and horse returns."""
import math
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
RECORD = KEY + '-west-stable-bale-v1'
POSITION = KEY + '-west-trail-v1'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, label):
    return page.get_by_role('button', name=label, exact=True)


def stored(page, key):
    return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', key)


def snapshot(page, name):
    if folder := os.getenv('WM_BALE_SHOTS'):
        page.screenshot(path=Path(folder) / (name+'.png'))


def seed(page, base, old):
    # A real disposable new profile or a copy of an older mid-herd save.
    page.goto(base + '/profile-saves.js')
    page.add_script_tag(url=base + '/profile-saves.js')
    page.evaluate("""([key,position,old])=>{
        WillowmereProfiles.create(1,'Stable visitor','Cleric');
        WillowmereProfiles.activate(1);
        if (old) {
          const s=WillowmereProfiles.readSlot(1);
          s.story.westHerd={started:true,home:[],following:['bracken'],trained:false};
          s.story.sluiceWardenDefeated=true; s.inventory.millRootToken=true; s.xp=52;
          localStorage.setItem(key,JSON.stringify(s));
        }
        localStorage.setItem(position, JSON.stringify({scene:'stable',x:285,y:191,face:'up'}));
    }""", [KEY,POSITION,old])
    page.goto(base+'/west-forest/',wait_until='domcontentloaded')
    expect(page.locator('#go')).to_be_enabled(timeout=45000)


def route(page, label):
    button(page,'Paths').tap()
    button(page,label).tap()


def enter(page):
    route(page,'Stable doorway')
    go=page.locator('#go')
    expect(go).to_have_text('Enter stable',timeout=10000)
    go.tap()
    expect(page.locator('#trail')).to_have_attribute('data-scene','inside')
    page.wait_for_timeout(200)


def outside(page):
    button(page,'To yard').tap()
    go=page.locator('#go')
    expect(go).to_have_text('Step outside',timeout=9000)
    go.tap()
    expect(page.locator('#trail')).to_have_attribute('data-scene','stable')


def find_bale(page):
    for _ in range(32):
        enter(page)
        if stored(page,RECORD):
            return
        outside(page)
    raise AssertionError('No naturally rolled bale in 32 visits')


def approach(page):
    route(page,'Evil Hay Bale · optional')
    go=page.locator('#go')
    expect(go).to_have_text('Face the bale',timeout=9000)
    go.tap()
    expect(page.get_by_text('Find its volume.',exact=True)).to_be_visible()


def point(box):
    return box['x']+box['width']/2, box['y']+box['height']/2


def drag(session, start, end, steps=14, hold=None):
    sx,sy=start; ex,ey=end
    def touch(kind, x=None, y=None):
        pts=[] if x is None else [{'x':x,'y':y,'id':1,'radiusX':4,'radiusY':4,'force':.7}]
        session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})
    touch('touchStart',sx,sy)
    for i in range(1,steps+1):
        t=i/steps
        touch('touchMove',sx+(ex-sx)*t,sy+(ey-sy)*t)
        if hold: hold()
    touch('touchEnd')


def check(browser, base, w, h, mode):
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,
                            is_mobile=True,has_touch=True)
    page=ctx.new_page(); errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    session=ctx.new_cdp_session(page)
    seed(page,base,old=(mode=='tap'))
    hero=stored(page,KEY)
    find_bale(page)
    spawned=stored(page,RECORD)
    if mode=='drag':
        page.reload()
        expect(page.locator('#go')).to_be_enabled(timeout=45000)
        expect(page.locator('#trail')).to_have_attribute('data-scene','inside')
        assert stored(page,RECORD)==spawned
    if mode=='tap':
        route(page,'Stable stalls')
        go=page.locator('#go')
        expect(go).to_have_text('Return horses',timeout=9000)
        go.tap();button(page,'Settle 1 horse').tap()
        assert stored(page,KEY)['story']['westHerd']['home']==['bracken']
        hero_after=stored(page,KEY)
        for key in hero:
            if key!='story': assert hero[key]==hero_after[key],key
        for key in hero['story']:
            if key!='westHerd': assert hero['story'][key]==hero_after['story'][key],key
        hero=hero_after
    approach(page)
    arena=page.locator('.bale-fight'); target=arena.locator('.bale-spot')
    b=target.bounding_box(); end=point(b)
    assert b['width']>=w*.85 and b['height']>=h*.25
    labels=[int(t) for t in target.locator('text').all_text_contents()]
    volume=math.prod(labels)
    choices=arena.locator('[data-bale-answer]')
    assert choices.count()==3
    for tile in choices.all():
        box=tile.bounding_box()
        assert box['width']>=44 and box['height']>=44
        assert 0<=box['x'] and box['x']+box['width']<=w and box['y']+box['height']<=h
    right=button(page,str(volume))
    wrong=next(t for t in choices.all() if int(t.inner_text())!=volume)
    cue=arena.locator('.bale-tap-cue')
    expect(cue).to_be_hidden()
    snapshot(page,f'{w}-{mode}-ready')
    if mode=='retreat':
        button(page,'Retreat').tap()
    else:
        if mode=='drag':
            drag(session,point(wrong.bounding_box()),end)
        else:
            wrong.tap();expect(wrong).to_have_attribute('aria-pressed','true')
            expect(cue).to_be_visible();expect(cue).to_be_in_viewport()
            assert cue.bounding_box()['y']>=b['y']+b['height']-45
            snapshot(page,f'{w}-{mode}-armed')
            page.touchscreen.tap(*end)
            expect(cue).to_be_hidden()
        expect(arena).to_have_class(re.compile('bale-miss'))
        assert stored(page,RECORD)==spawned
        page.wait_for_timeout(750)
        if mode=='drag':
            # Inside the forgiving hit rectangle, above the straw silhouette.
            drag(session,point(right.bounding_box()),(end[0],b['y']+8))
        else:
            right.tap();expect(right).to_have_attribute('aria-pressed','true')
            expect(cue).to_be_visible()
            page.touchscreen.tap(*end)
            expect(cue).to_be_hidden()
        expect(arena).to_have_class(re.compile('bale-won'))
        for _ in range(3): page.touchscreen.tap(*end)
        page.wait_for_timeout(520); snapshot(page,f'{w}-{mode}-fallen')
    expect(arena).to_have_count(0,timeout=6000)
    expected_wins=int(mode!='retreat')
    result=stored(page,RECORD)
    assert result['wins']==expected_wins and result['fight']['status']==('won' if expected_wins else 'retreated')
    assert stored(page,KEY)==hero
    page.reload()
    expect(page.locator('#go')).to_be_enabled(timeout=45000)
    button(page,'Paths').tap();expect(button(page,'Evil Hay Bale · optional')).to_have_count(0)
    button(page,'Back to trail').tap()
    outside(page);enter(page)
    button(page,'Paths').tap();expect(button(page,'Evil Hay Bale · optional')).to_have_count(0)
    assert stored(page,RECORD)==result and stored(page,KEY)==hero
    assert not errors,errors
    print(f'PASS {w}x{h} {mode}, reload, cooldown, one settlement, preserved hero',flush=True)
    ctx.close()


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--no-sandbox'])
        for width,height in [(393,852),(320,680)]:
            for mode in ['drag','tap','retreat']:
                check(browser,f'http://127.0.0.1:{host.server_port}',width,height,mode)
        browser.close()
