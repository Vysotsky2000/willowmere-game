"""Disposable-phone playtest of Alden's clue, capture choices and the existing iron gate."""
import json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(16000)
        failures=[]
        page.on('pageerror',lambda e: failures.append(str(e)))
        flags=('healerDoorOpen','healerCatFreed','healerBarricadeRemoved','healerInnerLockOpened','firstNightWarningSeen')
        seed=dict(started=True,className='Fighter',level=2,weapon=2,hp=8,maxHp=10,xp=7,gold=390,horrorQuiet=True,
                  inventory={'lockpickTools':True},story={**dict.fromkeys(flags,True),'healerShades':7,'outfitterQuestComplete':True,'outfitterDoorOpen':True,'torrenNightSeen':True},
                  villagePosition={'x':438,'y':563,'face':'up'})
        page.add_init_script(f"""if(!sessionStorage.coldIronQA){{
            sessionStorage.coldIronQA=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            sessionStorage.setItem('willowmere-healer-return',JSON.stringify({{x:786,y:366}}));
        }}
        let follower;
        Object.defineProperty(window,'WillowmereRoadFollower',{{configurable:true,get:()=>follower,set(api){{
          follower={{...api,create(options){{window.qaNightCapture=options.attack;return api.create(options);}}}};
        }}}});""")
        def button(name):return page.get_by_role('button',name=name,exact=True)
        page.goto(base+'/healer/',wait_until='domcontentloaded')
        touch=page.locator('#interact')
        expect(touch).to_have_text('Inspect door',timeout=29000)
        touch.tap()
        button('What are the fae afraid of?').tap()
        expect(page.locator('#alden-line')).to_contain_text('The fae fear cold iron.')
        expect(page.locator('#alden-line')).to_contain_text('Help Torren at the Worn Shield.')
        saved=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        assert saved['weapon']==2 and saved['story']['healerRescued']
        shots=os.getenv('WM_WITNESS_SHOTS')
        if shots:page.screenshot(path=Path(shots)/f'cold-iron-clue-{w}.png')
        page.goto(base+'/combat/?villageEncounter=night-witness',wait_until='domcontentloaded')
        expect(page).to_have_url(re.compile('/village-2d/'),timeout=30000)
        page.wait_for_function('typeof window.qaNightCapture==="function"')
        page.evaluate('()=>qaNightCapture()')
        expect(page.locator('#witness-wake')).to_contain_text('Everything goes dark.')
        expect(button('Draw your sword')).not_to_be_in_viewport()
        expect(page).to_have_url(re.compile('/healer/'))
        page.goto(base+'/shop/',wait_until='domcontentloaded')
        def ask(label):
            page.locator('#trade').tap()
            button(label).tap()
        ask('Ask about cold iron')
        expect(page.locator('#speech')).to_contain_text('Help me make a hinge, a horseshoe and a lantern hook')
        expect(button('Buy and equip · 340 gold')).to_have_count(0)
        page.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));
            s.story.torrenColdIronAgreed=true;s.torrenForgeOrders={hinge:true,shoe:true};localStorage.setItem(k,JSON.stringify(s));}""",KEY)
        page.reload(wait_until='domcontentloaded')
        ask('Ask about cold iron')
        expect(page.locator('#speaker-label')).to_contain_text('2 / 3')
        expect(button('Buy and equip · 340 gold')).to_have_count(0)
        page.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));
            delete s.story.torrenColdIronAgreed;s.torrenForgeOrders.hook=true;localStorage.setItem(k,JSON.stringify(s));}""",KEY)
        page.reload(wait_until='domcontentloaded')
        ask('Hear Torren’s offer')
        expect(page.locator('#speech')).to_contain_text('I trust you with Grandfather’s blade.')
        if shots:page.screenshot(path=Path(shots)/f'cold-iron-offer-{w}.png')
        page.evaluate("""k=>{
          const original=Storage.prototype.setItem;let fail=true;
          Storage.prototype.setItem=function(key,value){
            if(fail&&key===k&&JSON.parse(value)?.shopOwned?.['cold-iron-sword']){
              fail=false;throw new Error('test: purchase write refused');
            }
            return original.apply(this,arguments);
          };
        }""",KEY)
        button('Buy and equip · 340 gold').tap()
        expect(button('Retry purchase')).to_be_visible()
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).gold',KEY)==390
        button('Retry purchase').tap()
        expect(button('Keep exploring')).to_be_visible()
        assert page.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));
            return s.gold===50&&s.shopOwned['cold-iron-sword']===true&&s.shopEquip.weapon==='cold-iron-sword';}""",KEY)
        page.reload(wait_until='domcontentloaded')
        page.locator('#trade').tap()
        expect(button('Ask about cold iron')).to_have_count(0)
        expect(button('Hear Torren’s offer')).to_have_count(0)
        expect(page.get_by_text('Cold iron sword',exact=True)).to_be_visible()
        assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).gold',KEY)==50
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        page.wait_for_function('typeof window.qaNightCapture==="function"')
        page.evaluate('()=>qaNightCapture()')
        fight=button('Draw your sword')
        expect(fight).to_be_in_viewport()
        portrait=page.locator('.witness-portrait')
        expect(portrait).to_have_attribute('src','/assets/night-witness-apparition.svg')
        page.wait_for_function("document.querySelector('.witness-portrait').naturalWidth===790")
        if shots:page.screenshot(path=Path(shots)/f'cold-iron-capture-{w}.png')
        fight.tap()
        expect(page).to_have_url(re.compile('/combat/\\?villageEncounter=night-witness'))
        expect(page.locator('#battle')).to_be_visible(timeout=39000)
        page.wait_for_function("""()=>MQ.battle?.id==='night-witness' &&
            performance.getEntriesByName(location.origin+'/assets/night-witness-apparition.svg').length>0 &&
            document.querySelector('#battle-canvas')?.width>100""")
        if shots:page.screenshot(path=Path(shots)/f'cold-iron-fight-{w}.png')
        assert not failures,failures
        print(f'PASS {w}×{h}: Alden’s clue with ordinary iron, ordinary iron blocked, legacy forge credit, locked at two jobs, refused write and single sale survive reload, cold iron opens battle and loads the softened portrait',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        url=os.getenv('WM_WITNESS_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,url,w,h)
        browser.close()
