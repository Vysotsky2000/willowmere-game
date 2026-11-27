"""Buy and fit both earned swords; verify the new blade deals the advertised damage."""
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


def seed(page, completed):
    state = dict(started=True, horrorQuiet=True, className='Fighter', level=3, xp=22, gold=500,
                 hp=8, maxHp=8, weapon=1, feats=[], stats={'STR':14}, skills={'Open Lock':1},
                 story=dict(healerRescued=True,tavernQuestComplete=True,libraryQuestComplete=True,
                            shopDoorOpen=True,forgeRescue='free',outfitterQuestComplete=completed),
                 shopOwned={'stone-sword':True},shopEquip={'weapon':'stone-sword'},weaponVariant='stone-sword')
    page.add_init_script(f"""if(!sessionStorage.greatswordSeed){{
      sessionStorage.greatswordSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
    }}""")


def worn(page, item):
    page.get_by_role('button',name='Open hero collection and equipment',exact=True).tap()
    page.get_by_role('button',name='Dressing Room',exact=True).tap(timeout=20000)
    frame = page.locator('.dress-frame')
    art = frame.locator(f'img[data-item="{item}"]')
    expect(art).to_be_visible()
    page.wait_for_function("id=>Array.from(document.querySelectorAll('.dress-frame img')).some(x=>x.dataset.item===id&&x.naturalWidth>0)",arg=item)
    bounds = art.bounding_box()
    fitted = frame.bounding_box()
    assert bounds['x']>=fitted['x'] and bounds['x']+bounds['width']<=fitted['x']+fitted['width']+1
    assert bounds['y']+bounds['height']<=fitted['y']+fitted['height']+1
    if path:=os.getenv('WM_GREAT_SHOTS'):
        frame.screenshot(path=f'{path}/{page.viewport_size["width"]}-{item}.png')
    page.get_by_role('button',name='Close inventory',exact=True).tap()
    return bounds['height']/fitted['height']


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_GREAT_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        for complete in (False,True):
            with browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
                p=ctx.new_page(); seed(p,complete)
                p.goto(base+'/shop/',wait_until='domcontentloaded',timeout=30000)
                trade=p.locator('#trade')
                if complete:
                    old_size=worn(p,'stone-sword')
                    assert old_size>=.34
                trade.tap(timeout=30000)
                stone=p.locator('.gear').filter(has=p.get_by_text('Stone greatsword',exact=True))
                iron=p.locator('.gear').filter(has=p.get_by_text('Iron greatsword',exact=True))
                if not complete:
                    for gear in (stone,iron):expect(gear.get_by_role('button',name='Repair first')).to_be_disabled()
                    continue
                stone.get_by_role('button',name=re.compile('Buy')).tap()
                p.get_by_role('button',name='Continue exploring',exact=True).tap()
                assert worn(p,'stone-greatsword')>=old_size*1.5
                trade.tap()
                iron.get_by_role('button',name=re.compile('Buy')).tap()
                p.get_by_role('button',name='Continue exploring',exact=True).tap()
                assert worn(p,'iron-greatsword')>=old_size*1.5
                p.reload(wait_until='domcontentloaded')
                state=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
                assert state['shopEquip']['weapon']=='iron-greatsword' and state['gold']==95
                assert all(state['shopOwned'].get(x) for x in ('stone-sword','stone-greatsword','iron-greatsword'))
                p.goto(base+'/combat/?villageEncounter=hound',wait_until='domcontentloaded',timeout=30000)
                expect(p.locator('#combat-question .question-label')).to_have_text('Iron greatsword',timeout=30000)
                question=p.locator('#combat-question .question').inner_text()
                a,b=map(int,re.findall(r'\d+',question))
                p.locator(f'[data-combat-answer="{a+b}"]').tap()
                p.wait_for_function('window.MQ?.battle?.hp===4 && window.MQ.battle.enemy.hp===8',timeout=16000)
                assert p.evaluate('!MQ.battleDone && MQ.s.xp===23')
                print(f'PASS {w}: repair gate, both purchases and fits, persistence, 4 damage to 8 HP Shadow Hound',flush=True)
    browser.close()
