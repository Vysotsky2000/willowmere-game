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
    find(p)
    panel=solve(p,'carry')
    expect(panel).to_contain_text('1/6 enemies defeated')
    expect(panel).to_contain_text('Hunt stamped')
    continue_play(p)
    # Early unshielded hero with Mon, Wed and Thu lit. Friday's pack is
    # entered via the actual western road. The two defeated rats take 2 to 4.
    day=20791; monday=day-4
    fixture(p,{'sixWinStreak':{'day':day,'victories':2,'current':2,'best':2,'completedDay':day-1,
        'weekStart':monday,'lights':[True,False,True,True,False,False,False]}})
    expect(hero(p)).to_contain_text('Get one answer right from the 6× table.')
    find(p)
    panel=solve(p,'sixes')
    expect(panel).to_contain_text('4/6 enemies defeated')
    expect(panel).to_contain_text('2 days in a row')
    expect(panel).to_contain_text('3/5 days this week')
    expect(panel).to_contain_text('Hunt stamped')
    assert len(saved(p)['sixWinStreak']['stamps'])==1
    if w==320:shot(p,'Willowmere-Hunt-Partial.png')
    continue_play(p)
    p.reload()
    expect(hero(p)).to_contain_text('Hunt stamped')
    expect(p.get_by_role('button',name='Find a fight')).to_have_count(0)
    p.locator('#sheet-close').tap()
    p.locator('#characters').tap()
    create(p,2,'Alder')
    expect(hero(p)).to_contain_text('0/6 enemies defeated')
    p.clock.set_system_time(datetime(2026,12,5,19,tzinfo=ZONE))
    # A late save has a real equipped shield. Mon, Tue, Thu, Fri were lit.
    fixture(p,{'level':6,'hp':24,'maxHp':24,'weapon':2,'roamWins':10,
        'story':{'healerRescued':True,'cottageShadeDefeated':True},
        'shopOwned':{'wooden-shield':True},'shopEquip':{'shield':'wooden-shield'},
        'sixWinStreak':{'day':day+1,'victories':4,'current':2,'best':2,'completedDay':day,
        'weekStart':monday,'lights':[True,True,False,True,True,False,False]}})
    expect(hero(p)).to_contain_text('Subtract')
    find(p)
    panel=solve(p,'block')
    expect(panel).to_contain_text('5/6 enemies defeated')
    expect(panel).to_contain_text('1/2 blocks')
    # Follow the result's Find a fight through the normal return and road.
    p.get_by_role('button',name='Find a fight').tap()
    p.wait_for_url('**/combat/**dailyHunt=block*',timeout=25000)
    panel=solve(p,'block')
    expect(panel).to_contain_text('6/6 enemies defeated')
    expect(panel).to_contain_text('5/5 days this week')
    expect(panel).to_contain_text('Village Regular')
    expect(panel).to_contain_text('Candle Keeper')
    expect(panel).to_contain_text('Hunt stamped')
    lamp=panel.locator('[aria-current=date] i')
    assert lamp.evaluate('e=>getComputedStyle(e).animationName')==('none' if w==320 else 'lantern-kindle')
    expect(p.locator('[data-action="end-battle"]')).to_be_in_viewport()
    if w==393:shot(p,'Willowmere-Sixth-Lantern.png')
    assert len(saved(p)['sixWinStreak']['stamps'])==1
    continue_play(p)
    # Sunday's missed day resets the run on Monday, while the best and medal survive.
    p.clock.set_system_time(datetime(2026,12,6,23,59,46,tzinfo=ZONE))
    p.reload()
    panel=hero(p)
    expect(panel).to_contain_text('5/5 days this week')
    expect(panel).to_contain_text('3 days in a row')
    p.clock.fast_forward(15000)
    expect(panel).to_contain_text('0/5 days this week')
    expect(panel).to_contain_text('0 days in a row')
    expect(panel).to_contain_text('Best streak · 3 days')
    p.locator('[data-sheet-action="show-badge-book"]').tap()
    row=p.locator('[data-badge-id="village-regular"]')
    expect(row).to_have_class('earned')
    assert row.locator('img').evaluate('e=>e.complete && e.naturalWidth>0')
    before=saved(p)['sixWinStreak']
    p.locator('[data-badge-action="echo"]').last.tap()
    question=p.locator('.legacy-shield-frame p').inner_text()
    match=re.fullmatch(r'(\d{2}) − ([1-9]) = \?',question)
    assert match,question
    a,b=map(int,match.groups())
    assert b<=a%10,question
    p.locator(f'[data-shield-value="{a-b}"]').tap()
    expect(p.locator('.badge-notice')).to_contain_text('Shield holds')
    assert saved(p)['sixWinStreak']==before
    p.locator('#sheet-close').tap()
    p.locator('#characters').tap()
    with p.expect_navigation(wait_until='load'):
        p.locator('[data-save-card="1"] [data-sheet-action="select-character"]').tap()
    expect(hero(p)).to_contain_text('Best streak · 2 days')
    assert not saved(p)['sixWinStreak'].get('regularEarned')
    # In each excluded mode use the map's ordinary launch and defeat its
    # job target. Check the persisted ledger even when no panel is displayed.
    fixture(p,{'activeJob':0,'questStage':0,'jobProgress':0,'xp':0,'hp':24,'maxHp':24})
    for mode in ('tutorial','test'):
        p.goto(url+'?'+mode+'=1')
        p.locator('#village-map').tap()
        expect(p.get_by_role('button',name='Today’s Hunt')).to_have_count(0)
        before=saved(p)['sixWinStreak']
        p.locator('[data-sheet-action="battle-now"]').tap()
        p.wait_for_url('**/combat/**',timeout=15000)
        panel=solve(p,None,exclude=True)
        expect(panel).to_have_count(0)
        assert saved(p)['sixWinStreak']==before
        continue_play(p)
    assert not errors,errors
    assert not remote,remote
    assert not any('/players/' in u or 'firebase' in u for u in local_requests),local_requests
    print(f'PASS {w}×{h}: fresh addition, rat pack, two subtractions, receipts, week, midnight, reload, slots, tutorial/test, reward-free echo',flush=True)
    ctx.close()


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Game,directory=ROOT)) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
        for width,height in ((393,852),(320,680)):
            run(browser,f'http://127.0.0.1:{host.server_port}/village-2d/',width,height)
        browser.close()
