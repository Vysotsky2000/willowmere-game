"""Reach a real veteran pack; let a telegraphed Pale Fang bite land."""
import json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs,urlparse
from playwright.sync_api import expect,sync_playwright
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(14000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        flags=('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete','firstBattleLootClaimed')
        doses=1 if w==393 else 0
        hero=dict(started=True,className='Fighter',level=6,hp=40,maxHp=40,xp=0,gold=22,weapon=2,
                  horrorQuiet=True,roamWins=7,story=dict.fromkeys(flags,True),alchemy={'antidoteQuest':'learned','bottles':{'antidote':doses}},
                  inventory={'bellkeeperCharm':True},villagePosition={'x':992,'y':544,'face':'right'})
        page.add_init_script(f"""if(!sessionStorage.venomQA) {{
          sessionStorage.venomQA=1; localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(hero))});
        }}
        const put=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){{
          if(window.wmDenyAntidote && k==='{KEY}' && !JSON.parse(v)?.poisonTurns)
            throw new DOMException('QA declined antidote save','QuotaExceededError');
          return put.call(this,k,v);
        }};
        """)
        def read():return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        page.goto(base+'/village-2d/?route=alchemist-workshop',wait_until='domcontentloaded')
        page.get_by_role('button',name='Follow road to Alchemist’s Workshop',exact=True).tap(timeout=35000)
        page.wait_for_url(re.compile(r'/combat/\?villageEncounter=rat(?:&|$)'),timeout=35000)
        assert parse_qs(urlparse(page.url).query).get('ratPack')==['4']
        expect(page.locator('[data-rat-target]:visible')).to_have_count(4,timeout=20000)
        page.wait_for_function("MQ.battle.pack.members.some(r=>r.name==='Pale Fang'&&r.role==='sickly')")
        # Control just the d20 in this disposable harness, never the math or counters.
        page.evaluate("()=>{const roll=MQ.dice;MQ.dice=n=>n===20?1:roll.call(MQ,n);}")
        def attack():
            ans=page.wait_for_function("()=>MQ.battle&&!MQ.battle.busy&&document.querySelector('[data-combat-answer]:enabled')?MQ.battle.answer:false").json_value()
            page.locator(f'[data-combat-answer="{ans}"]:enabled').tap()
        attack()
        page.wait_for_function("MQ.battle.pack.round===2 && MQ.battle.pack.chargeId==='brute'")
        attack()
        defense=page.locator('[data-attack="venom"]')
        expect(defense).to_be_visible(timeout=16000)
        equation=defense.locator('p').first.inner_text()
        a,b=map(int,re.findall(r'\d+',equation))
        answer=a-b
        wrong=defense.locator(f'[data-shield-value]:not([data-shield-value="{answer}"])').first
        wrong.tap()
        treat=page.get_by_role('region',name='Poison treatment')
        expect(treat).to_contain_text('5 turns',timeout=20000)
        bitten=read()
        assert bitten['poisonTurns']==5 and bitten['hp']<40
        onward=page.get_by_role('button',name='Fight on',exact=True)
        expect(onward).to_be_in_viewport()
        if path:=os.getenv('WM_VENOM_SHOTS'):
            out=Path(path);out.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=out/f'pale-fang-{w}.png')
        if doses:
            cure=treat.get_by_role('button',name='Drink Antidote (1)',exact=True)
            expect(cure).to_be_in_viewport()
            page.evaluate("window.wmDenyAntidote=true")
            cure.tap()
            expect(treat).to_contain_text('Try again')
            assert read()['alchemy']['bottles']['antidote']==1 and read()['poisonTurns']==5
            page.evaluate("window.wmDenyAntidote=false")
            cure.tap()
            expect(treat).to_contain_text('Poison cleared')
            cured=read()
            assert 'poisonTurns' not in cured and cured['hp']==bitten['hp']
            assert cured['alchemy']['bottles']['antidote']==0
            onward.tap()
            expect(page.locator('[data-combat-answer]').first).to_be_visible()
            assert 'poisonTurns' not in read()
        else:
            expect(treat).to_contain_text('Ask the Alchemist for an Antidote')
            expect(treat.get_by_role('button')).to_have_count(0)
            onward.tap();attack()
            assert read()['poisonTurns']==4 and read()['hp']<=bitten['hp']-1
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
            page.reload(wait_until='domcontentloaded')
            assert read()['poisonTurns']==4
            page.get_by_role('button',name='Open hero collection and equipment').tap()
            page.get_by_role('button',name='Potions',exact=True).tap()
            expect(page.locator('.wmi-scroll')).to_contain_text('Poisoned · 4 combat turns left.')
        assert not errors,errors
        print(f'PASS {w}: real four-pack, failed Constitution save; '+('one antidote with retry, bite damage stays' if doses else 'no dose cue, persists, next turn costs health'),flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options={'executable_path':os.environ.get('WM_CHROME'),'args':['--mute-audio']}
        if os.environ.get('WM_VENOM_BASE'):options['proxy']={'server':os.environ['HTTPS_PROXY']}
        browser=pw.chromium.launch(**options)
        for w,h in ((393,852),(320,680)):
            if os.environ.get('WM_VENOM_SIZE',str(w))==str(w):
                play(browser,os.environ.get('WM_VENOM_BASE',f'http://127.0.0.1:{host.server_port}'),w,h)
        browser.close()
