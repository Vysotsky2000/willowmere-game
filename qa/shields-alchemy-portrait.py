"""Play the production controls with isolated returning heroes at both phone sizes."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

def hero(**changes):
    return dict(dict(started=True,className='Fighter',level=3,hp=5,maxHp=10,
                     xp=3,gold=120,weapon=0,armor=0,stats={},skills={},feats=[],
                     roamWins=7,streetWins=7,winCount=7,questStage=1,horrorQuiet=True,
                     inventory={'gardenSurveySketch':True},story={
                         'healerRescued':True,'outfitterQuestComplete':True,'cottageComplete':True,
                         'alchemistWorkshopComplete':True,'alchemistSearch':{'rescued':True},
                         'firstBattleLootClaimed':True,'firstNightWarningSeen':True},
                     villagePosition={'x':534,'y':921,'face':'up'}), **changes)

def run(browser,base,width,height):
    ctx = browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True)
    s = hero()
    ctx.add_init_script(f"""if(!sessionStorage.alchemyQA){{
      sessionStorage.alchemyQA=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});
    }}
    const random=Math.random;Math.random=()=>new Error().stack.includes('at Object.choose')?.12:random();""")
    p=ctx.new_page()
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def goto(path): p.goto(base+path,wait_until='domcontentloaded')
    def state(): return p.evaluate("k=>JSON.parse(localStorage.getItem(k))",KEY)
    def bt(name): return p.get_by_role('button',name=name,exact=True)
    def tap(name): bt(name).tap()
    def fit(loc):
        box=loc.bounding_box()
        assert box and 0<=box['x'] and box['x']+box['width']<=width+1 and box['y']+box['height']<=height+1 and box['height']>=44,(loc,box)
    def shot(name):
        if folder:=os.getenv('WM_QA_SHOTS'):
            path=Path(folder);path.mkdir(parents=True,exist_ok=True)
            p.screenshot(path=str(path/f'{width}-{name}.png'))
    def pack(tab):
        if not p.locator('.wmi-veil:visible').count(): p.locator('.wmi-open').tap()
        p.locator('.wmi-tabs').get_by_role('button',name=tab,exact=True).tap()
    def close_pack(): p.locator('.wmi-close').tap()
    def open_bench():
        p.locator('#brew-potion').tap()
        expect(p.locator('.brew-book')).to_be_visible(timeout=18000)
    def pour(value):
        b=bt(str(value)+' mL');fit(b);b.tap()
    def fight(id,tag):
        if id=='crow':
            p.evaluate('([k,t])=>sessionStorage.setItem("willowmere-first-battle-origin",JSON.stringify([k,"crow",t,true]))',[KEY,tag])
        goto('/combat/?villageEncounter='+id+'&adventure='+tag)
        expect(p.locator('#combat-question .question')).to_be_visible()
    def wrong_attack():
        answer=p.evaluate('MQ.battle.answer')
        p.locator(f'[data-combat-answer]:not([data-combat-answer="{answer}"])').first.tap()
    def block():
        panel=p.locator('.regular-shield')
        expect(panel).to_be_visible()
        question=panel.locator('.legacy-shield-frame p').inner_text()
        match=re.fullmatch(r'(\d{2}) − ([1-9]) = \?',question)
        assert match,question
        a,b=map(int,match.groups())
        assert a%10>=b,question
        answer=a-b
        btn=panel.locator(f'[data-shield-value="{answer}"]')
        fit(btn);btn.tap()
    try:
        goto('/village-2d/')
        for label in ('Pick wild mint','Pick chamomile'):
            p.get_by_text('Search the campsite',exact=True).tap()
            p.get_by_role('button',name=re.compile(label,re.I)).tap()
        assert state()['inventory']['wildMint']==state()['inventory']['chamomile']==1
        goto('/alchemist-workshop/')
        open_bench()
        before=state()
        pour(28)
        expect(p.locator('.brew-feedback')).to_contain_text('foams')
        assert state()['inventory']==before['inventory'] and 'alchemy' not in state()
        shot('guide');pour(18)
        expect(p.locator('.brew-feedback')).to_contain_text('One dose')
        assert state()['alchemy']['batches']==1 and state()['inventory']==before['inventory']
        tap('Open Pack · Potions')
        p.locator('[data-wmi-drink=mending]').tap()
        expect(bt('Back to Potions')).to_be_visible()
        assert state()['hp']==before['hp']+2
        p.reload();open_bench()
        assert bt('18 mL').count()==0
        expect(p.locator('.brew-recipe').filter(has_text='Mending Potion')).to_contain_text('Garrick')
        p.locator('.brew-recipe').filter(has_text='Frostward Potion').tap()
        pour(26)
        assert state()['inventory']['wildMint']==1
        pour(34)
        expect(bt('Open Pack · Potions')).to_be_visible()
        assert 'wildMint' not in state()['inventory'] and state()['alchemy']['bottles']['frostward']==1
        p.reload();pack('Potions')
        p.locator('[data-wmi-drink=frostward]').tap();tap('Back to Potions')
        expect(p.get_by_text('Active until one magic hit.')).to_be_visible()
        p.reload()
        a=state()['alchemy'];assert a['frostward'] and a['bottles']['frostward']==0 and a['batches']==2
        hp=state()['hp'];fight('veilmoth','forest-1');wrong_attack()
        expect(p.locator('#battle-message')).to_contain_text('Ward spent.')
        assert state()['hp']==hp and not state()['alchemy']['frostward']
        shot('spent');p.reload()
        expect(p.locator('#combat-question .question')).to_be_visible();wrong_attack()
        p.wait_for_function('MQ.s.hp < '+str(hp))
        paid=state()['hp'];assert paid<hp and not state()['alchemy']['frostward']
        goto('/alchemist-workshop/');open_bench()
        p.locator('.brew-recipe').filter(has_text='Clarity Potion').tap()
        text=p.locator('.brew-question').inner_text();total,vials=map(int,re.findall(r'\d+',text))
        pour(total//vials);tap('Open Pack · Potions')
        assert 'chamomile' not in state()['inventory'] and state()['clarityPotion']['bottle']
        p.locator('[data-wmi-drink=clarity]').tap();tap('Back to Potions');close_pack()
        fight('crow','forest-crow')
        expect(p.locator('#cn-nest')).to_be_visible()
        p.locator('#cn-src').tap()
        expect(p.locator('#cn-total')).to_contain_text('Clarity')
        p.reload();expect(p.locator('#cn-nest')).to_be_visible()
        assert not state()['clarityPotion']['primed']
        goto('/shop/');p.locator('#trade').tap()
        for id,name,price in [('wooden-shield','Wooden shield',12),('buckler','Buckler',28),('runed-shield','Runed Shield',46)]:
            row=p.locator('.gear[data-slot=shield]').filter(has_text=name)
            row.get_by_role('button',name=re.compile('Buy')).tap()
            assert state()['shopOwned'][id] and not state()['shopEquip'].get('shield')
            expect(row.get_by_role('button',name='Equip',exact=True)).to_be_enabled()
        assert state()['gold']==s['gold']-86
        p.locator('#close').tap()
        fight('rat','stored-only')
        assert not p.evaluate('MQ.battle.regularShieldSelected')
        wrong_attack();expect(p.locator('.regular-shield')).to_have_count(0)
        for id,name in [('wooden-shield','Wooden shield'),('buckler','Buckler'),('runed-shield','Runed Shield')]:
            goto('/shop/');pack('Gear')
            p.locator('[data-wmi-equip="'+id+'"]').tap()
            assert state()['shopEquip']['shield']==id
            close_pack()
            fight('veilmoth' if id=='runed-shield' else 'rat','shield-'+id)
            wrong_attack()
            expect(p.locator('.regular-shield strong')).to_contain_text(name)
            shot(id)
            block()
            feedback=p.locator('#battle-message')
            if id=='buckler':
                expect(feedback).to_contain_text('Quick parry')
                assert p.evaluate('MQ.battle.riposte')
            elif id=='runed-shield':
                expect(feedback).to_contain_text('Runes lit')
                old=state()['hp']
                p.wait_for_function('!MQ.battle.busy');wrong_attack()
                expect(feedback).to_contain_text('Runes softened')
                assert state()['hp']==old
            else: expect(feedback).to_contain_text('No damage')
        goto('/alchemist-workshop/')
        p.locator('#workshop-help').tap()
        tap('Brace the attic rack')
        expect(p.locator('.ac-title')).to_have_text('Brace the falling rack')
        tap('Step back')
        p.locator('#replay-chase').tap();p.wait_for_url('**/*replay=1')
        expect(p.locator('#brew-potion')).to_be_hidden();expect(p.locator('.wmi-open')).to_have_count(0)
        real=state()
        tap('Go to the glass room →')
        expect(p.locator('#ac-combat')).to_be_visible(timeout=35000)
        expect(p.locator('#ac-combat')).to_have_attribute('data-shield','runed-shield')
        p.locator('#ac-combat [data-value="34"]').tap()
        expect(p.locator('#ac-combat')).to_have_attribute('data-phase','hit')
        p.locator('#ac-combat [data-value="44"]').tap()
        p.wait_for_timeout(1200)
        assert state()==real
        p.locator('#replay-chase').tap();expect(p.locator('#brew-potion')).to_be_visible()
        assert state()['alchemy']==real['alchemy'] and state()['gold']==real['gold']
        assert not errors,errors
        print(f'PASS {width}×{height}: gathering, guided + paid brews, wrong pours, Pack, reloads, real Veilmoth and Crow, shield purchases and blocks, repairs and isolated replay.',flush=True)
    except Exception:
        print(p.url, p.locator('body').inner_text()[-1900:],errors,flush=True)
        shot('failure')
        raise
    finally:
        ctx.close()


def test_garden_and_runes(browser,base,width,height):
    # Separate old slots start at Garrick's flower bed and at the first potion attack.
    for garden in (True,False):
        with browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True) as ctx:
            state=hero()
            if garden:
                state['villagePosition']={'x':926,'y':721,'face':'up'}
                state['alchemy']={'taught':True,'batches':1}
            else:
                state['story'].pop('alchemistWorkshopComplete')
                state['story'].pop('alchemistSearch')
                state['story']['alchemistChase']={'beat':'catch1','step':0}
                state['shopOwned']={'runed-shield':True}
                state['shopEquip']={'shield':'runed-shield'}
            ctx.add_init_script(f"""if(!sessionStorage.startedQA){{
              sessionStorage.startedQA=1;localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
              localStorage.setItem('willowmere-selected-character-v1','1');
            }}""")
            page=ctx.new_page()
            read=lambda:page.evaluate("k=>JSON.parse(localStorage.getItem(k))",KEY)
            button=lambda label:page.get_by_role('button',name=label,exact=True)
            if garden:
                page.goto(base+'/village-2d/')
                page.locator('#interact').tap()
                button('Talk to Garrick').tap()
                button('Visit the flower bed · Optional').tap()
                button('Gather garden vegetables').tap()
                assert read()['inventory']['gardenVegetables']==1
                page.goto(base+'/alchemist-workshop/')
                page.locator('#brew-potion').tap()
                page.locator('.brew-recipe').filter(has_text='Mending Potion').tap()
                first=int(re.search(r'\d+',page.locator('.first strong').inner_text())[0])
                button(str(85-first)+' mL').tap()
                button('Open Pack · Potions').tap()
                assert 'gardenVegetables' not in read()['inventory']
                page.locator('[data-wmi-drink=mending]').tap()
                button('Back to Potions').tap()
                page.reload()
                assert read()['hp']==state['hp']+2 and read()['alchemy']['bottles']['mending']==0
            else:
                page.goto(base+'/alchemist-workshop/?room=glass')
                expect(page.locator('#ac-combat')).to_have_attribute('data-shield','runed-shield',timeout=20000)
                page.locator('[data-value="44"]').tap()
                expect(page.locator('.ac-feedback')).to_contain_text('Runes lit')
                expect(page.locator('#scene')).to_have_attribute('data-beat','catch2')
                page.goto(base+'/alchemist-workshop/')
                expect(page.locator('#brew-potion')).to_be_hidden()
                def engage():
                    target=page.wait_for_function("""() => {
                      if(document.querySelector('#ac-combat'))return 'started';
                      const mark=[...document.querySelectorAll('button[data-place="catch2"]')].find(b=>b.offsetWidth);
                      if(!mark)return false;
                      const box=mark.getBoundingClientRect();return [box.x+box.width/2,box.y+box.height/2];
                    }""").json_value()
                    if target!='started':page.touchscreen.tap(*target)
                    expect(page.locator('#ac-combat')).to_be_visible(timeout=20000)
                engage()
                page.locator('[data-value="50"]').tap();page.locator('[data-value="4"]').tap()
                expect(page.locator('#ac-combat')).to_have_attribute('data-phase','hit')
                expect(page.locator('.ac-feedback')).to_contain_text('Runes softened')
                assert read()['hp']==state['hp'] and not read()['potionGuard']['charged']
                page.reload();engage()
                page.locator('[data-value="50"]').tap();page.locator('[data-value="4"]').tap()
                expect(page.locator('#ac-combat')).to_have_attribute('data-phase','hit')
                assert read()['hp']==state['hp'] and read()['story']['alchemistChase']['beat']=='catch2'
                page.locator('[data-value="60"]').tap();page.locator('[data-value="4"]').tap()
                expect(page.locator('#scene')).to_have_attribute('data-beat','attic')
                assert read()['potionGuard']['charged']
    print(f'PASS {width}×{height}: garden harvest to paid Mending, correct Runed Shield blocks soften one real potion hit and preserve retries across reload.',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
        for w,h in ((393,852),(320,680)):
            run(browser,f'http://127.0.0.1:{host.server_port}',w,h)
            test_garden_and_runes(browser,f'http://127.0.0.1:{host.server_port}',w,h)
        browser.close()
