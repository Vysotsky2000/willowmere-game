"""Use actual doors, campsite and Listening Stones; each sample teaches one potion."""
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
shots=Path(os.environ.get('WM_FOREST_BREW_SHOTS','/tmp'))
shots.mkdir(parents=True,exist_ok=True)

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
        page=context.new_page()
        page.set_default_timeout(12000)
        issues=[]
        page.on('pageerror',lambda e:issues.append(str(e)))
        hero=bell['old_save']()
        hero['story'].update(compassMemoryTaken=True,alchemistSearch={'started':True,'clues':1023,'rescued':True})
        if w==320:hero['alchemy']={'taught':True,'antidoteQuest':'learned','bottles':{'antidote':1}}
        hero['villagePosition']={'x':1215,'y':354,'face':'up'}
        bell['seed'](page,hero)
        button=lambda name:bell['button'](page,name)
        def checkpoint(x,y):
            # Disposable travel checkpoint only: quest, ingredients and rewards
            # below still go through their real UI and documented save paths.
            page.goto(base+"/assets/cutout-review.json",wait_until="domcontentloaded")
            page.evaluate("""([key,x,y])=>{
              const s=JSON.parse(localStorage.getItem(key));
              s.villagePosition={x,y,face:'up'};
              delete s.alchemistWorkshopPosition;
              localStorage.setItem(key,JSON.stringify(s));
              sessionStorage.removeItem('willowmere-workshop-return');
            }""",[bell['KEY'],x,y])
            page.goto(base+'/village-2d/',wait_until='domcontentloaded')
            page.wait_for_function("document.querySelector('#world')?.dataset.hero")
        def workshop():
            page.locator('#interact').tap()
            button('Enter the workshop').tap()
            expect(page).to_have_url(re.compile('/alchemist-workshop/'))
            page.locator('#brew-potion').tap()
            button('Ask about forest ingredients').tap()
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        workshop()
        menu=page.get_by_role('dialog',name='Forest ingredients')
        expect(menu).to_contain_text('Burdock root')
        expect(menu).to_contain_text('Pine resin')
        expect(button('Show him the pine resin')).to_have_count(0)
        expect(button('Brew Barkskin Potion')).to_have_count(0)
        button('Take request: Burdock root').tap()
        button('Take request: Pine resin').tap()
        expect(menu).to_contain_text('Take the path below the Gear sign.')
        expect(menu).to_contain_text('abandoned campsite')
        expect(menu).to_contain_text('Dig burdock root.')
        expect(menu).to_contain_text('Listening Stones')
        assert bell['state'](page)['alchemy']['forestFinds']=={'bitterroot':'gathering','barkskin':'gathering'}
        page.screenshot(path=shots/f'forest-ingredients-{w}.png')
        checkpoint(534,921)
        expect(page.locator('#interact')).to_have_text('Search the campsite')
        page.locator('#interact').tap()
        button('Dig burdock root').tap()
        assert bell['state'](page)['inventory']['burdockRoot']==1
        checkpoint(709,943)
        expect(page.locator('#interact')).to_have_text('Explore the stones')
        page.locator('#interact').tap()
        button('Collect pine resin').tap()
        assert bell['state'](page)['inventory']['pineResin']==1
        checkpoint(1215,354)
        workshop()
        expect(menu).to_contain_text('1/1')
        id,ingredient,recipe=('bitterroot','burdock root','Bitterroot Tonic') if w==393 else ('barkskin','pine resin','Barkskin Potion')
        other='barkskin' if w==393 else 'bitterroot'
        button('Show him the '+ingredient).tap()
        expect(page.get_by_role('dialog',name='Recipe learned')).to_contain_text(recipe+' learned.')
        assert bell['state'](page)['alchemy']['forestFinds'][id]=='learned'
        assert bell['state'](page)['alchemy']['forestFinds'][other]=='gathering'
        button('Brew '+recipe).tap()
        bench=page.get_by_role('dialog',name=recipe)
        expect(bench).to_be_visible()
        target=int(re.search(r'Make (\d+) mL',bench.locator('.brew-question').inner_text())[1])
        used=int(re.search(r'\d+',bench.locator('.brew-measure.first strong').inner_text())[0])
        button(f'{target-used} mL').tap()
        expect(bench).to_contain_text(recipe+' bottled.')
        button('Open Pack · Potions').tap()
        button('Drink').last.tap()
        expect(page.locator('.wmi-scroll')).to_contain_text(recipe)
        saved=bell['state'](page)
        assert saved['alchemy'][id] is True and saved['alchemy']['bottles'][id]==0
        assert saved['inventory'].get('burdockRoot' if w==393 else 'pineResin',0)==0
        assert saved['inventory']['pineResin' if w==393 else 'burdockRoot']==1
        if w==320: assert saved['alchemy']['antidoteQuest']=='learned' and saved['alchemy']['bottles']['antidote']==1
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#brew-potion')).to_be_visible()
        assert bell['state'](page)['alchemy']['forestFinds'][id]=='learned'
        assert bell['state'](page)['alchemy'][id] is True
        assert not issues,issues
        print(f'PASS {w}: two requests, real forest gathering, teach only {recipe}, brew, drink and reload',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        options={'executable_path':os.environ.get('WM_CHROME'),'args':['--mute-audio']}
        if os.environ.get('WM_FOREST_BREW_BASE'):options['proxy']={'server':os.environ['HTTPS_PROXY']}
        browser=pw.chromium.launch(**options)
        for w,h in ((393,852),(320,680)):
            if os.environ.get('WM_FOREST_BREW_SIZE',str(w))==str(w):
                play(browser,os.environ.get('WM_FOREST_BREW_BASE',f'http://127.0.0.1:{host.server_port}'),w,h)
        browser.close()
