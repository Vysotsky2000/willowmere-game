"""Pay for Mara's soup, eat at full health, and use it in a real CON save."""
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
        flags=('healerRescued','tavernVisited','tavernDoorOpen','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete','firstBattleLootClaimed','compassMemoryTaken')
        hero=dict(started=True,className='Fighter',level=6,hp=40,maxHp=40,xp=0,gold=22,weapon=2,
                  horrorQuiet=True,roamWins=7,stats={'CON':10},story=dict.fromkeys(flags,True),inventory={},
                  villagePosition={'x':557,'y':308,'face':'up'},tavernPosition={'x':646,'y':515,'face':'up'})
        page.add_init_script(f"""if(!sessionStorage.mealQA) {{
          sessionStorage.mealQA=1; localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(hero))});
        }}""")
        def read():return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        def button(name):return page.get_by_role('button',name=name,exact=True)
        def act(id):return page.locator('#mara-counter [data-do="'+id+'"]')
        def counter():
            page.locator('#interact').tap()
            button('Mara’s counter').tap()
            if not page.locator('#mara-counter').is_visible():button('Mara’s counter').tap()
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        page.locator('#interact').tap()
        expect(page).to_have_url(re.compile('/tavern/'))
        counter()
        expect(act('cook-heartyMeat')).to_contain_text('Beef and barley soup')
        expect(act('cook-heartyFish')).to_contain_text('River fish chowder')
        expect(act('cook-heartyMeat')).to_contain_text('+2 on your next 3 Constitution saves')
        expect(act('cook-soup')).to_contain_text('Delivery')
        id='heartyMeat' if w==393 else 'heartyFish'
        kind='beef' if w==393 else 'fish'
        pre=read()
        act('cook-'+id).tap()
        for _ in range(6 if w==393 else 5):act('add-1').tap()
        act('confirm').tap()
        eat=act('eat-'+id)
        expect(eat).to_be_in_viewport(timeout=22000)
        assert page.locator('.mc-result .mc-art').get_attribute('data-soup')==kind
        page.locator('.mc-result .mc-art').evaluate("e=>new Promise((res,rej)=>{const a=new Image();a.onload=res;a.onerror=rej;a.src=getComputedStyle(e).backgroundImage.slice(5,-2);})")
        if folder:=os.getenv('WM_SOUP_SHOTS'):
            path=Path(folder);path.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=path/f'soup-served-{w}.png')
        paid=read()
        assert paid['maraCounter']['servings'][id]==1 and not paid.get('heartyMeal')
        assert paid['inventory']==pre['inventory']
        eat.tap()
        expect(page.locator('.mc-hearty')).to_contain_text('3 Constitution saves')
        fed=read()
        assert fed['hp']==fed['maxHp']==40 and fed['stats']['CON']==10 and fed['heartyMeal']['left']==3
        assert fed['maraCounter']['servings'][id]==0
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#interact')).to_be_visible(timeout=25000)
        counter()
        expect(page.locator('.mc-hearty')).to_contain_text('3 Constitution saves')
        # Only reposition this disposable hero between the two tested normal routes.
        page.goto(base+'/assets/cutout-review.json',wait_until='domcontentloaded')
        page.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));
          s.villagePosition={x:992,y:544,face:'right'};localStorage.setItem(k,JSON.stringify(s));
          sessionStorage.removeItem('willowmere-tavern-village-return');}""",KEY)
        page.goto(base+'/village-2d/?route=alchemist-workshop',wait_until='domcontentloaded')
        button('Follow road to Alchemist’s Workshop').tap(timeout=35000)
        page.wait_for_url(re.compile(r'/combat/\?villageEncounter=rat(?:&|$)'),timeout=35000)
        assert parse_qs(urlparse(page.url).query).get('ratPack')==['4']
        expect(page.locator('[data-rat-target]:visible')).to_have_count(4,timeout=20000)
        # 9 + 0 base CON is a failure; the soup's +2 makes it pass.
        page.evaluate("()=>{const roll=MQ.dice;MQ.dice=n=>n===20?9:roll.call(MQ,n);}")
        def attack():
            ans=page.wait_for_function("()=>MQ.battle&&!MQ.battle.busy&&document.querySelector('[data-combat-answer]:enabled')?MQ.battle.answer:false").json_value()
            page.locator(f'[data-combat-answer="{ans}"]:enabled').tap()
        attack()
        page.wait_for_function("MQ.battle.pack.round===2 && MQ.battle.pack.chargeId==='brute'")
        assert read()['heartyMeal']['left']==3
        attack()
        defense=page.locator('[data-attack="venom"]')
        expect(defense).to_be_visible(timeout=16000)
        a,b=map(int,re.findall(r'\d+',defense.locator('p').first.inner_text()))
        defense.locator(f'[data-shield-value]:not([data-shield-value="{a-b}"])').first.tap()
        expect(page.locator('[data-con-result]')).to_contain_text('9 + 2 CON = 11 · Resisted',timeout=20000)
        expect(page.locator('.hearty-save-note')).to_contain_text('+2 to this save')
        expect(button('Fight on')).to_be_in_viewport()
        saved=read()
        assert saved['heartyMeal']['left']==2 and saved['hp']<40 and not saved.get('poisonTurns')
        button('Fight on').tap()
        expect(page.locator('[data-combat-answer]').first).to_be_visible()
        assert read()['heartyMeal']['left']==2 and not errors,errors
        print(f'PASS {w}: paid for {kind}, ate at full HP, reload retained 3 saves, soup turned 9 into passing 11, one use spent',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options={'executable_path':os.environ.get('WM_CHROME'),'args':['--mute-audio']}
        if os.environ.get('WM_SOUP_BASE'):options['proxy']={'server':os.environ['HTTPS_PROXY']}
        browser=pw.chromium.launch(**options)
        for w,h in ((393,852),(320,680)):
            if os.environ.get('WM_SOUP_SIZE',str(w))==str(w):
                play(browser,os.environ.get('WM_SOUP_BASE',f'http://127.0.0.1:{host.server_port}'),w,h)
        browser.close()
