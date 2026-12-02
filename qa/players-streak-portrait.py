"""Start Auth + Database emulators with players/firebase.json and --project demo-willowmere.
Run with WM_CHROME pointing to Chromium. All accounts are disposable emulator accounts.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from uuid import uuid4
from urllib.parse import urljoin
from datetime import datetime, timezone

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
AUTH = os.getenv('WM_AUTH', 'http://127.0.0.1:9099')
DB = os.getenv('WM_DATABASE', 'http://127.0.0.1:9000')
PROJECT = os.getenv('WM_FIREBASE_PROJECT','demo-willowmere')
NS = PROJECT + '-default-rtdb'
CONFIG = {
    'projectId': PROJECT, 'apiKey': 'emulator',
    'signupURL': AUTH + '/identitytoolkit.googleapis.com/v1/accounts:signUp',
    'refreshURL': AUTH + '/securetoken.googleapis.com/v1/token',
    'databaseURL': DB, 'namespace': NS
}
SAVE = 'math-quest-willowmere-v3'


class Game(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, out):
        try:
            super().copyfile(source, out)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        if self.path.split('?')[0] != '/players/firebase.js':
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type', 'text/javascript')
        self.end_headers()
        self.wfile.write(('window.WillowmerePlayerFirebase=' + json.dumps(CONFIG)).encode())


def create(page, slot, name):
    card = page.locator(f'[data-save-card="{slot}"]')
    card.locator('[data-new-name]').fill(name)
    card.get_by_role('button', name='Create and play').tap()
    expect(page.locator('#sheet-shade')).to_be_hidden()


def clock(page, day, hour):
    page.clock.set_fixed_time(datetime(2026, 12, day, hour, 0, tzinfo=timezone.utc))


def battle(page, base, size):
    # Deterministic road handoff; combat, answers, payouts and saves run normally.
    token = uuid4().hex
    foe = 'rat' if size > 1 else 'slime'
    ticket = [SAVE,foe,token,True] + ([size] if size > 1 else [])
    page.evaluate("(t)=>sessionStorage.setItem('willowmere-first-battle-origin',JSON.stringify(t))", ticket)
    path = f'/combat/?villageEncounter={foe}&adventure={token}' + (f'&ratPack={size}' if size > 1 else '')
    page.goto(urljoin(base,path),wait_until='domcontentloaded')
    page.wait_for_function('window.MQ?.battle?.answer && !MQ.battle.busy')
    for _ in range(40):
        if page.evaluate('MQ.battleDone'):
            break
        answer = page.evaluate('MQ.battle.answer')
        page.locator(f'[data-combat-answer="{answer}"]:visible').tap(timeout=6000)
        page.wait_for_function('MQ.battleDone || !MQ.battle.busy')
    expect(page.locator('.vr-card')).to_be_visible()
    return page.locator('.vr-card .six-win')


def streak(page):
    return page.evaluate("()=>WillowmereSixWin.status(JSON.parse(localStorage.getItem(WillowmereProfiles.saveKey())))")


def expect_streak(page, wins, days, best):
    state = streak(page)
    assert (state['victories'],state['current'],state['best']) == (wins,days,best), state


def shot(page,name):
    if target := os.getenv('WM_PLAYERS_SHOTS'):
        page.screenshot(path=Path(target)/name)


def roster(page, name):
    return page.locator('.player-card').filter(has=page.get_by_role('heading', name=name, exact=True))


def run(browser, url, width, height):
    options = dict(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,reduced_motion='reduce' if width==320 else 'no-preference',timezone_id='Europe/Moscow')
    a, b = browser.new_context(**options), browser.new_context(**options)
    alice, bob = a.new_page(), b.new_page()
    errors = []
    for ctx in (a,b):
        ctx.on('page',lambda p:p.on('pageerror',lambda e:errors.append(str(e))))
    for page in (alice,bob):
        page.on('pageerror',lambda e:errors.append(str(e)))
    suffix = uuid4().hex[:5]
    first, second = 'Alder ' + suffix, 'Birch ' + suffix
    alice.goto(url)
    create(alice,1,first)
    # Give the sample fighter enough health and a regular sword so combat RNG
    # cannot obscure the calendar and ownership checks. Start with zero streak.
    alice.evaluate("""() => {
      const key=WillowmereProfiles.saveKey(),s=JSON.parse(localStorage.getItem(key));
      Object.assign(s,{level:20,hp:80,maxHp:80,weapon:5,roamWins:2});
      localStorage.setItem(key,JSON.stringify(s));
    }""")
    clock(alice,1,18)
    expect(battle(alice,url,3)).to_contain_text('3/6 enemies defeated')
    alice.reload()
    expect_streak(alice,3,0,0)
    expect(battle(alice,url,3)).to_contain_text('1 day in a row')
    clock(alice,2,18)
    alice.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(alice.locator('.six-win')).to_contain_text('0/6 enemies defeated')
    expect_streak(alice,0,1,1)
    expect(battle(alice,url,3)).to_contain_text('3/6 enemies defeated')
    celebration=battle(alice,url,3)
    expect(celebration).to_contain_text('2 days in a row')
    expect(celebration.locator('[aria-current=date]')).to_have_class('lit')
    assert celebration.locator('[aria-current=date] i').evaluate("e=>getComputedStyle(e).animationName") == ('none' if width==320 else 'lantern-kindle')
    expect(alice.locator('[data-action="end-battle"]').first).to_be_in_viewport()
    shot(alice,f'sixth-win-{width}.png')
    clock(alice,3,18)
    expect_streak(alice,0,2,2)
    expect(battle(alice,url,3)).to_contain_text('3/6 enemies defeated')
    progress=battle(alice,url,1)
    expect(progress).to_contain_text('4/6 enemies defeated')
    expect(progress).to_contain_text('2 days in a row')
    shot(alice,f'progress-{width}.png')
    result=battle(alice,url,2)
    expect(result).to_contain_text('Candle Keeper')
    expect(result).to_contain_text('6/6 enemies defeated')
    assert result.locator('img').get_attribute('src')=='/badges/six-win-3.svg'
    # Close A directly from the victory screen, with no roster visit or sync wait.
    alice.close()

    bob.goto(url)
    bob.evaluate('''() => {
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('willowmere-character-names-v1','{"1":"Private slot label"}');
      localStorage.setItem('math-quest-willowmere-v3', JSON.stringify({
        started:true, name:"Private old name",accountName:"Old account",email:"sample@example.test",
        story:{healerCatFreed:true},inventory:{},gold:71
      }));
    }''')
    bob.reload()
    bob.get_by_role('button',name='Players',exact=True).tap()
    row = roster(bob,first)
    expect(row.get_by_text('Candle Keeper')).to_be_visible(timeout=14000)
    medal = row.locator('img[src="/badges/six-win-3.svg"]')
    expect(medal).to_be_visible()
    assert medal.evaluate('e=>e.complete && e.naturalWidth>0')
    alias = bob.locator('input[name=alias]').input_value()
    expect(roster(bob,alias).get_by_text('Friend of Moth')).to_be_visible()
    expect(row.get_by_text('Friend of Moth')).to_have_count(0)
    assert bob.locator('.players-list').evaluate('e=>e.scrollWidth<=e.clientWidth')
    if target := os.getenv('WM_PLAYERS_SHOTS'):
        bob.screenshot(path=Path(target)/f'players-{width}.png')

    alice = a.new_page()
    clock(alice,5,18)
    alice.goto(url)
    expect_streak(alice,0,0,3)
    alice.locator('#character').tap()
    expect(alice.locator('.six-win')).to_contain_text('Best streak · 3 days')
    alice.locator('[data-sheet-action="show-badge-book"]').tap()
    expect(alice.locator('[data-badge-id="six-win-3"]')).to_have_class('earned')
    shot(alice,f'badge-book-{width}.png')
    alice.locator('#sheet-close').tap()
    alice.locator('#characters').tap()
    create(alice,2,second)
    expect_streak(alice,0,0,0)
    expect(roster(bob,second).get_by_text('No badges yet')).to_be_visible(timeout=12000)
    expect(roster(bob,second).get_by_text('Candle Keeper')).to_have_count(0)
    alice.locator('#characters').tap()
    with alice.expect_navigation(wait_until='load'):
        alice.locator('[data-save-card="1"] [data-sheet-action="select-character"]').tap()
    expect_streak(alice,0,0,3)
    progress=battle(alice,url,1)
    expect(progress).to_contain_text('1/6 enemies defeated')
    expect(progress).to_contain_text('0 days in a row')
    expect_streak(alice,1,0,3)
    # Authenticated clients test the real rules used by the emulator.
    # Return only statuses and whitelisted roster fields, never session tokens.
    report = bob.evaluate('''async ({db,ns,first})=>{
      const session=JSON.parse(localStorage.getItem('willowmere-players-v1/math-quest-willowmere-v3/auth'));
      const endpoint=(path,authenticated=true)=>db+'/players'+path+'.json?ns='+ns+
        (authenticated?'&auth='+encodeURIComponent(session.token):'');
      const rows=await(await fetch(endpoint(''))).json();
      const foreign=Object.keys(rows).find(uid=>rows[uid].displayName===first);
      const put=(url,body)=>fetch(url,{method:'PUT',body:JSON.stringify(body)}).then(r=>r.status);
      const own=endpoint('/'+session.uid);
      return {
        unauth:(await fetch(endpoint('',false))).status,
        foreign:await put(endpoint('/'+foreign+'/displayName'),'Other'),
        extra:await put(endpoint('/'+session.uid+'/gold'),71),
        unknown:await put(endpoint('/'+session.uid+'/achievements/fake'),true),
        email:await put(endpoint('/'+session.uid+'/displayName'),'sample@example.test'),
        own:await put(own,rows[session.uid]), rows:Object.values(rows)
      };
    }''',{'db':DB,'ns':NS,'first':first})
    for check in ('unauth','foreign','extra','unknown','email'):
        assert report[check] in (401,403), (check,report[check])
    assert report['own']==200
    assert all(set(r)<= {'displayName','achievements'} for r in report['rows'])
    assert all(word not in json.dumps(report['rows']) for word in ('Private slot label','Private old name','Old account','sample@example.test'))
    assert not errors, errors
    a.close()
    b.close()
    print(f'PASS {width}×{height}: three days of real combat, pack counts, 4/6 and 2 days, '
          'rollover, reload, missed day, best retained, slot isolation, A closed after award, '
          'B saw illustrated badge, old alias and Firebase ownership rules.',flush=True)


with ThreadingHTTPServer(('127.0.0.1',0),partial(Game,directory=ROOT)) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
    for width,height in ((393,852),(320,680)):
        run(browser,f'http://127.0.0.1:{host.server_port}/village-2d/',width,height)
    browser.close()
