"""Exercise the equipped regular-shield countdown from the Village Map.

Serve the repository locally on port 8794, or set WM_SHIELD_URL to a live base.
"""
import json, os, re
from playwright.sync_api import sync_playwright, expect
with sync_playwright() as pw:
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser=pw.chromium.launch(**opts)
    for w,h in [(393,852),(320,680)]:
        c=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='no-preference')
        page=c.new_page()
        state=dict(started=True,horrorQuiet=True,className='Fighter',level=3,hp=7,maxHp=7,xp=4,gold=22,weapon=0,armor=0,feats=[],roamWins=7,streetWins=7,winCount=7,questStage=1,story={'firstBattleLootClaimed':True,'firstNightWarningSeen':True},shopOwned={'wooden-shield':True,'shortbow':True},equipment={'shield':'wooden-shield'},shopEquip={'shield':'wooden-shield'},inventory={'healerCottageMap':True,'lockpickTools':True},villagePosition={'x':316,'y':589,'face':'left'})
        page.add_init_script(f"""if(!sessionStorage.shieldTestSeed){{sessionStorage.shieldTestSeed=1;
         localStorage.setItem('willowmere-selected-character-v1','1');
         localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(state))});}}
         const rand=Math.random; Math.random=()=>{{const s=new Error().stack;
           if(s.includes('at encounterFoe'))return .25;if(s.includes('ratPackSize'))return .10;
           if(s.includes('at Object.choose'))return .1;return rand();}};""")
        page.on('response',lambda r:os._exit(49) if r.status==429 else None)
        page.goto(os.environ.get('WM_SHIELD_URL','http://127.0.0.1:8794')+'/village-2d/', wait_until='domcontentloaded')
        page.locator('#village-map').tap(timeout=30000)
        page.get_by_role('button',name='Find battles · Western lane',exact=True).tap()
        expect(page).to_have_url(re.compile('/combat/\\?villageEncounter=rat'))
        attack=page.locator('#combat-question .question')
        expect(attack).to_be_visible(timeout=20000)
        a,b=map(int,re.findall(r'\d+',attack.inner_text()))
        page.locator(f'[data-combat-answer]:not([data-combat-answer="{a*b}"])').first.tap()
        shield=page.locator('.regular-shield')
        expect(shield).to_have_attribute('data-urgent','false')
        clock=shield.locator('[data-shield-clock]')
        expect(clock).to_have_text(re.compile(r'^\d+s remaining'))
        expect(shield).to_have_attribute('data-urgent','true',timeout=10000)
        expect(clock).to_have_text(re.compile(r'^\d\.\ds remaining'))
        assert clock.evaluate('(n)=>getComputedStyle(n).color')=='rgb(255, 195, 166)'
        for b in shield.locator('[data-shield-value]').all():
            box=b.bounding_box(); assert box['x']>=0 and box['x']+box['width']<=w+1 and box['height']>=44 and box['y']+box['height']<=h
        page.screenshot(path=f'/tmp/wm-shield-{w}.png',timeout=1800)
        prompt=shield.locator('.legacy-shield-frame p')
        original=prompt.inner_text()
        match=re.fullmatch(r'(\d{2}) − ([1-9]) = \?',original)
        assert match, original
        minuend, subtrahend=map(int,match.groups())
        assert minuend % 10 >= subtrahend, original
        correct=minuend-subtrahend
        options=shield.locator('[data-shield-value]').all_text_contents()
        assert len(set(options))==3 and str(correct) in options, options
        shield.locator('[data-shield-untimed]').tap()
        expect(clock).to_have_text('No time limit')
        expect(shield).to_have_attribute('data-urgent','false')
        expect(prompt).to_have_text(original)
        assert shield.locator('[data-shield-value]').all_text_contents()==options
        prior=page.evaluate('MQ.s.hp')
        if os.getenv('WM_SHIELD_MISS'):
            shield.locator(f'[data-shield-value]:not([data-shield-value="{correct}"])').first.tap()
            expect(page.locator('#battle-message')).to_have_text('Block missed · '+original.replace('?',str(correct)))
            assert page.evaluate('MQ.s.hp') < prior
        else:
            shield.locator(f'[data-shield-value="{correct}"]').tap()
            expect(page.locator('#battle-message')).to_contain_text('No damage taken')
            assert page.evaluate('MQ.s.hp') == prior
        print(w,h,'regular road rat countdown, untimed, and expected block outcome',flush=True)
        c.close()
