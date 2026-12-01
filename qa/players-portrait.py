"""Start Auth + Database emulators with players/firebase.json and --project demo-willowmere.
Run with WM_CHROME pointing to Chromium. All accounts are disposable emulator accounts.
"""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
AUTH = 'http://127.0.0.1:9099'
DB = 'http://127.0.0.1:9000'
NS = 'demo-willowmere-default-rtdb'
CONFIG = {
    'projectId': 'demo-willowmere', 'apiKey': 'emulator',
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


def earn(page, badge):
    page.locator('#character').tap()
    page.locator('[data-sheet-action="show-badge-book"]').tap()
    page.locator(f'[data-badge-id="{badge}"] [data-badge-action^="practice-"]').tap()
    fact = page.locator('.badge-fact')
    for _ in range(7):
        a,b = map(int,re.findall(r'\d+',fact.inner_text()))
        page.locator(f'[data-badge-action="answer-{a*b}"]').tap()
        if not fact.count():
            break
    expect(page.locator(f'[data-badge-id="{badge}"]')).to_have_class('earned')


def roster(page, name):
    return page.locator('.player-card').filter(has=page.get_by_role('heading', name=name, exact=True))


def run(browser, url, width, height):
    options = dict(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,reduced_motion='reduce')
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
    earn(alice,'sevens-scout')
    # No sync wait, roster visit, or navigation before closing A's game.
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
    expect(row.get_by_text('Sevens Scout')).to_be_visible(timeout=14000)
    medal = row.locator('.badge-study')
    expect(medal).to_be_visible()
    assert medal.evaluate("e=>getComputedStyle(e).backgroundImage.includes('collection-medals-v1.svg')")
    alias = bob.locator('input[name=alias]').input_value()
    expect(roster(bob,alias).get_by_text('Friend of Moth')).to_be_visible()
    expect(row.get_by_text('Friend of Moth')).to_have_count(0)
    assert bob.locator('.players-list').evaluate('e=>e.scrollWidth<=e.clientWidth')
    if target := os.getenv('WM_PLAYERS_SHOTS'):
        bob.screenshot(path=Path(target)/f'players-{width}.png')

    alice = a.new_page()
    alice.goto(url)
    alice.locator('#characters').tap()
    create(alice,2,second)
    expect(roster(bob,second).get_by_text('No badges yet')).to_be_visible(timeout=12000)
    earn(alice,'table-explorer')
    expect(roster(bob,second).get_by_text('Table Explorer')).to_be_visible(timeout=12000)
    expect(roster(bob,second).get_by_text('Sevens Scout')).to_have_count(0)
    expect(row.get_by_text('Table Explorer')).to_have_count(0)
    alice.locator('#sheet-close').tap()
    alice.locator('#characters').tap()
    alice.locator('[data-save-card="1"] [data-sheet-action="select-character"]').tap()
    alice.get_by_role('button',name='Players',exact=True).tap()
    expect(roster(alice,first).get_by_text('Sevens Scout')).to_be_visible()
    expect(roster(alice,second).get_by_text('Table Explorer')).to_be_visible()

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
    # Lose the network, rename the active hero and earn one more badge. Switch
    # profiles immediately after reconnect to exercise both pending saves.
    alice.locator('summary').filter(has_text='Your display name').tap()
    a.set_offline(True)
    renamed = 'Rowan ' + suffix
    alice.locator('[name=alias]').fill(renamed)
    alice.get_by_role('button',name='Save name',exact=True).tap()
    alice.locator('#sheet-close').tap()
    earn(alice,'table-explorer')
    alice.locator('#sheet-close').tap()
    a.set_offline(False)
    alice.locator('#characters').tap()
    alice.locator('[data-save-card="2"] [data-sheet-action="select-character"]').tap()
    expect(roster(bob,renamed).get_by_text('Table Explorer')).to_be_visible(timeout=14000)
    expect(roster(bob,renamed).get_by_text('Sevens Scout')).to_be_visible()
    expect(roster(bob,second).get_by_text('Sevens Scout')).to_have_count(0)

    alice.locator('#characters').tap()
    alice.locator('[data-save-card="2"] [data-sheet-action="ask-delete-save"]').tap()
    alice.locator('[data-sheet-action="confirm-delete-save"]').tap()
    create(alice,2,'Wren '+suffix)
    expect(roster(bob,'Wren '+suffix).get_by_text('No badges yet')).to_be_visible(timeout=12000)
    expect(roster(bob,second)).to_have_count(0)
    expect(roster(bob,renamed).get_by_text('Sevens Scout')).to_be_visible()
    assert not errors, errors
    a.close()
    b.close()
    print(f'PASS {width}×{height}: A closed after earning Sevens Scout; B saw its title and art. '
          'Two slots isolated, live award, old-save alias, and owner-only rules verified.',flush=True)


with ThreadingHTTPServer(('127.0.0.1',0),partial(Game,directory=ROOT)) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
    for width,height in ((393,852),(320,680)):
        run(browser,f'http://127.0.0.1:{host.server_port}/village-2d/',width,height)
    browser.close()
