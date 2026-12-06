"""Play local hunts with two disposable slots. WM_HUNT_SHOTS selects the screenshot directory."""
import os
import re
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zoneinfo import ZoneInfo
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ZONE = ZoneInfo('Europe/Moscow')


class Game(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, out):
        try:
            super().copyfile(source, out)
        except (BrokenPipeError, ConnectionResetError):
            pass


def create(page, slot, name):
    card = page.locator(f'[data-save-card="{slot}"]')
    card.locator('[data-new-name]').fill(name)
    with page.expect_navigation(wait_until='load'):
        card.get_by_role('button', name='Create and play').tap()
    expect(page.locator('#sheet-shade')).to_be_hidden()


def hero(page):
    page.wait_for_function("typeof document.querySelector('#character')?.onclick==='function' && window.willowmereDiagnostics?.heroX>0")
    page.locator('#character').tap()
    expect(page.locator('.six-win')).to_be_visible()
    return page.locator('.six-win')


def fixture(page, values):
    page.evaluate("""values=>{
      const key=WillowmereProfiles.saveKey(),s=JSON.parse(localStorage.getItem(key));
      Object.assign(s,values);localStorage.setItem(key,JSON.stringify(s));
    }""", values)
    page.reload()


def saved(page):
    return page.evaluate('WillowmereProfiles.readSlot(WillowmereProfiles.activeSlot())')


def find(page):
    page.get_by_role('button', name='Find a fight').tap()
    page.wait_for_url('**/combat/**', timeout=25000)


def solve(page, hunt, exclude=False):
    for _ in range(60):
        selector='.legacy-shield:not([data-result]) button[data-shield-value]:enabled, [data-combat-answer]:enabled, .vr-card'
        loc=page.locator(selector).first
        loc.wait_for(state='visible',timeout=12000)
        if page.locator('.vr-card').count():
            return page.locator('.vr-card .six-win')
        is_block=loc.get_attribute('data-shield-value') is not None
        equation=page.locator('.legacy-shield-frame p' if is_block else '#combat-question .question').inner_text()
        match=re.fullmatch(r'(\d+)\s*([×+−])\s*(\d+)\s*=\s*\?',equation)
        assert match,equation
        a,op,b=match.groups()
        a,b=int(a),int(b)
        if not exclude:
            timed_rush=page.evaluate('!!(MQ.battle.pack?.chargeId && !MQ.battle.pack.practice)')
            if is_block or timed_rush:
                assert op=='−' and 10<=a<=99 and 1<=b<=a%10,equation
            elif hunt=='carry':
                assert op=='+' and a>=10 and b>=10 and a%10+b%10>=10,equation
            elif hunt=='sixes':
                assert op=='×' and a==6,equation
        answer={'×':a*b,'+':a+b,'−':a-b}[op]
        attr='data-shield-value' if is_block else 'data-combat-answer'
        page.locator(f'[{attr}="{answer}"]:enabled').tap()
    raise AssertionError('Fight did not finish')


def continue_play(page):
    page.locator('[data-action="end-battle"]').tap()
    page.wait_for_url('**/village-2d/**',timeout=12000)


def shot(page,name):
    if target:=os.getenv('WM_HUNT_SHOTS'):
        path=Path(target);path.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=path/name)


def run(browser, url, w, h):
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
        timezone_id='Europe/Moscow',reduced_motion='reduce' if w==320 else 'no-preference')
    # No hosted writes from disposable heroes.
    remote=[]
    ctx.route(re.compile(r'^https://'),lambda route:(remote.append(route.request.url),route.abort()))
    local_requests=[]
    ctx.on('request',lambda request:local_requests.append(request.url))
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e: (errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
    # Capture the actual 35% peak of the short CSS animation even on slower hosts.
    if w==393 and os.getenv('WM_HUNT_SHOTS'):
        p.add_init_script("""document.addEventListener('animationstart',e=>{
          if(e.animationName==='lantern-kindle'){
            const a=e.target.getAnimations().find(a=>a.animationName===e.animationName);
            if(a){a.pause();a.currentTime=245;}
          }
        });""")
    p.clock.install(time=datetime(2026,12,4,18,tzinfo=ZONE))
    p.goto(url)
    create(p,1,'Rowan')
    p.locator('#village-map').tap()
    p.get_by_role('button',name='Today’s Hunt').tap()
    expect(p.locator('.six-win')).to_contain_text('addition with carrying')
    before=saved(p)
    p.route('**/combat/**',lambda r:r.fulfill(status=204))
    p.get_by_role('button',name='Find a fight').tap()
    expect(p.get_by_text('The battle didn’t open. You can keep walking.',exact=True)).to_be_visible(timeout=18000)
    assert 'combat' not in p.url
    assert saved(p).get('sixWinStreak')==before.get('sixWinStreak')
    assert saved(p).get('xp')==before.get('xp')
    assert saved(p).get('gold')==before.get('gold')
    p.unroute('**/combat/**')
    expect(hero(p)).to_contain_text('addition with carrying')
    find(p)
    p.evaluate("""() => {
      const storage=Storage.prototype.setItem;
      const save=WillowmereProfiles.saveKey();
      Storage.prototype.setItem=function(key,value){
        if(key===save && JSON.parse(value)?.sixWinStreak?.hunt?.stamped && !window.qaDeniedWin){
          window.qaDeniedWin=true;
          window.qaBeforeWin=JSON.parse(this.getItem(key));
          window.qaPendingWin=JSON.parse(value);
          throw new DOMException('Test storage full','QuotaExceededError');
        }
        return storage.call(this,key,value);
      };
    }""")
    for _ in range(60):
        controls='[data-combat-answer]:enabled, [data-retry-win]'
        loc=p.locator(controls).first
        loc.wait_for(state='visible',timeout=12000)
        if p.locator('[data-retry-win]').count(): break
        a,b=map(int,re.findall(r'\d+',p.locator('#combat-question .question').inner_text()))
        p.locator(f'[data-combat-answer="{a+b}"]:enabled').tap()
    expect(p.get_by_text('Couldn’t save the win',exact=True)).to_be_visible()
    assert p.evaluate('window.qaDeniedWin') is True
    pending=p.evaluate('window.qaPendingWin')
    persisted=p.evaluate('window.qaBeforeWin')
    assert saved(p).get('sixWinStreak')==before.get('sixWinStreak')
    # Correct answers can already pay practice XP. Compare the saved state
    # right before the rejected victory write, not before solving the math.
    assert saved(p)['xp']==persisted['xp']<pending['xp']
    assert saved(p)['gold']==persisted['gold']<pending['gold']
    assert p.locator('.six-win').count()==0
    p.get_by_role('button',name='Retry save').tap()
    panel=p.locator('.vr-card .six-win')
    expect(panel).to_contain_text('1/6 enemies defeated')
    expect(panel).to_contain_text('Hunt stamped')
    assert len(saved(p)['sixWinStreak']['stamps'])==1
    assert saved(p)['gold']==pending['gold']
    assert saved(p)['xp']==pending['xp']
    continue_play(p)
    p.reload()
    expect(hero(p)).to_contain_text('Hunt stamped')
    assert saved(p)['sixWinStreak']['victories']==1
    assert len(saved(p)['sixWinStreak']['stamps'])==1
    assert not errors,errors
    assert not remote,remote
    assert not any('/players/' in u or 'firebase' in u for u in local_requests),local_requests
    print(f'PASS {w}: cancelled launch pays nothing; denied save shows no reward; retry saves exactly one enemy and one hunt stamp after reload',flush=True)
    ctx.close()


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Game,directory=ROOT)) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
        for width,height in ((393,852),(320,680)):
            run(browser,f'http://127.0.0.1:{host.server_port}/village-2d/',width,height)
        browser.close()
