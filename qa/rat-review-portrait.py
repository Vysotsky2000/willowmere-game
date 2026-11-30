"""A genuine solo village rat miss resurfaces only later, across a reload."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    base=os.getenv('WM_RAT_REVIEW_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    for w,h in ((393,852),(320,680)):
        c=browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=c.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:os._exit(49) if r.status==429 else None)
        seed=dict(started=True,className='Fighter',horrorQuiet=True,level=3,hp=8,maxHp=8,xp=1,gold=22,
                  roamWins=7,firstNightWarningSeen=True,story=dict(firstBattleLootClaimed=True,firstNightWarningSeen=True),
                  inventory={'lockpickTools':True,'healerCottageMap':True},villagePosition=dict(x=316,y=589,face='left'))
        page.add_init_script(f'''
         if(!sessionStorage.wmRatReview){{sessionStorage.wmRatReview=1;
           localStorage.setItem('willowmere-selected-character-v1','1');
           localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
         }}
         const now=Date.now;Date.now=()=>now()+Number(sessionStorage.wmRatReviewDelta||0);
         if(location.pathname==='/village-2d/'){{const rand=Math.random;
           Math.random=()=>((new Error().stack||'').includes('at encounterFoe')?.25:rand());}}
        ''')
        def village():
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        def fight():
            page.locator('#village-map').tap(timeout=35000)
            page.get_by_role('button',name='Battle now',exact=True).tap()
            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=rat&adventure='),timeout=20000)
            expect(page.locator('#combat-question .question')).to_contain_text('6 ×')
        def saved():
            return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        def review():
            return page.evaluate('window.MQ.battle.ratReviewQuestion')
        q=page.locator('#combat-question .question')
        village();fight()
        n=int(re.search(r'× (\d+)',q.inner_text())[1]); assert not review()
        page.locator(f'[data-combat-answer]:not([data-combat-answer="{6*n}"])').first.tap()
        expect(q).to_have_text(f'6 × {n} = {6*n}')
        assert saved()['ratReview']['n']==n
        expect(q).to_contain_text(re.compile('[+−]'))
        assert not review()
        village();fight()
        assert not review() and saved()['ratReview']['n']==n
        village()
        page.evaluate("sessionStorage.wmRatReviewDelta='181000'")
        page.reload(wait_until='domcontentloaded')
        fight()
        assert review() and saved()['ratReview']['n']==n
        expect(q).to_have_text(f'6 × {n} = ?')
        expect(page.locator('.battle-math-hint')).to_have_count(0)
        if path:=os.getenv('WM_RAT_REVIEW_SHOTS'):
            page.screenshot(path=f'{path}-{w}.png')
        before=saved()
        page.locator(f'[data-combat-answer="{6*n}"]').tap()
        after=saved()
        assert 'ratReview' not in after and after['xp']==before['xp']+1 and after['gold']==before['gold']
        assert not errors, errors
        c.close()
        print(f'PASS {w}x{h}: miss correction, no immediate retry, saved review after gap, normal answer XP.')
