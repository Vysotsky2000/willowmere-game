"""Use the real Workshop door, solve all repairs, and verify visible settled rewards."""
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
bell=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))
shots=Path(os.environ.get('WM_REPAIR_SHOTS','/tmp'))
shots.mkdir(parents=True,exist_ok=True)
tasks=(
    ('Catch the spilled extract','catch2','The extract is saved.',3,8),
    ('Brace the attic rack','attic','Every bottle is safe.',4,10),
    ('Drain the cellar valve','cellar','The pressure falls. The pipes hold.',4,10),
    ('Fix the refuge winch','refuge','The chain runs free. The grate holds open.',7,16)
)

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce' if w==320 else 'no-preference') as ctx:
        page=ctx.new_page()
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        hero=bell['old_save']()
        hero['story'].update(compassMemoryTaken=True,alchemistSearch={'started':True,'clues':1023,'rescued':True})
        hero['villagePosition']={'x':1215,'y':354,'face':'up'}
        hero['silver']=9
        bell['seed'](page,hero)
        page.add_init_script("""(() => {
           const put=Storage.prototype.setItem;
           Storage.prototype.setItem=function(k,v){
             if(window.wmDenyRepair&&k==='math-quest-willowmere-v3'&&JSON.parse(v)?.story?.alchemistRepairs?.catch2)
               throw new DOMException('QA rejected repair commit','QuotaExceededError');
             return put.call(this,k,v);
           };
        })();""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        page.locator('#interact').tap()
        bell['button'](page,'Enter the workshop').tap()
        expect(page).to_have_url(re.compile('/alchemist-workshop/'))
        help=page.locator('#workshop-help')
        expect(help).to_be_visible(timeout=25000)
        dialog=page.locator('.ac-action')
        receipt=page.locator('#repair-receipt')
        button=lambda name:bell['button'](page,name)
        def select(n):
            dialog.locator(f'[data-value="{n}"]').tap()
        def solve(beat):
            if beat=='catch2':select(64)
            if beat=='attic':select(56)
            if beat=='cellar':select(57)
            if beat=='refuge':
                select(37);select(48)
                expect(dialog).to_have_attribute('data-kind','pour')
                for _ in range(2):button('More water').tap()
                button('Pour').tap()
                expect(dialog).to_have_attribute('data-kind','wind')
                button('4').tap();button('5').tap()
        for label,beat,done,silver,xp in tasks:
            help.tap();button(label).tap()
            expect(dialog).to_be_visible()
            before=bell['state'](page)
            if beat=='catch2':
                select(54)
                expect(dialog.locator('.ac-feedback')).to_contain_text('Add the two streams')
                assert bell['state'](page)['silver']==before['silver']
                page.evaluate('window.wmDenyRepair=true')
            solve(beat)
            if beat=='catch2':
                expect(button('Try saving again')).to_be_visible()
                expect(receipt).to_be_hidden()
                assert bell['state'](page)['silver']==before['silver']
                assert bell['state'](page).get('story',{}).get('alchemistRepairs') is None
                page.evaluate('window.wmDenyRepair=false')
                button('Try saving again').tap()
            expect(dialog.locator('.ac-result')).to_have_text(done)
            expect(receipt).to_be_visible()
            expect(receipt.locator('.vr-money.silver')).to_contain_text(str(silver))
            expect(receipt.locator('.vr-numbers')).to_contain_text(f'+{xp} XP')
            expect(button('Back to the workshop')).to_be_in_viewport()
            latest=bell['state'](page)
            assert latest['silver']==before['silver']+silver and latest['xp']==before['xp']+xp
            assert latest['story']['alchemistRepairs'][beat]
            assert latest['inventory']==before['inventory'] and latest['gold']==before['gold']
            if w==393 and beat=='catch2':
                assert receipt.locator('.vr-coin.silver').count()>0
                assert receipt.locator('.vr-coin.silver').first.evaluate("n=>getComputedStyle(n).animationName")=='vr-drop'
            page.screenshot(path=shots/f'workshop-{beat}-{w}.png')
            button('Back to the workshop').tap()
        settled=bell['state'](page)
        page.reload(wait_until='domcontentloaded')
        expect(help).to_be_visible(timeout=25000)
        for label,beat,*_ in tasks: 
            help.tap();expect(button(label+' · Practice')).to_be_visible()
            if beat!='catch2':
                button('Close').tap();continue
            button(label+' · Practice').tap()
            solve(beat)
            expect(page.locator('#description')).to_have_text('Already repaired. No extra reward for practice.')
            expect(receipt).to_be_hidden()
            button('Back to the workshop').tap()
        latest=bell['state'](page)
        for key in ('gold','silver','xp','inventory'):assert settled[key]==latest[key]
        assert latest['silver']==27 and latest['xp']==61 and latest['story']['girlTrail']['workshopHelp']
        assert not errors,errors
        print(f'PASS {w}: door, all four results, silver/XP, denied write retry, repeat and reload',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options={'executable_path':os.environ.get('WM_CHROME'),'args':['--mute-audio']}
        if os.environ.get('WM_REPAIR_BASE'):options['proxy']={'server':os.environ['HTTPS_PROXY']}
        browser=pw.chromium.launch(**options)
        for w,h in ((393,852),(320,680)):
            if os.environ.get('WM_REPAIR_SIZE',str(w))==str(w):
                play(browser,os.environ.get('WM_REPAIR_BASE',f'http://127.0.0.1:{host.server_port}'),w,h)
        browser.close()
