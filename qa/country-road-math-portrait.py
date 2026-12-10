"""Travel through a real village gate, find a roadside problem, and reload after earning silver."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json,os,re
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},
            is_mobile=True,has_touch=True,reduced_motion='reduce') as context:
        page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        go='Old Orchard' if w==393 else 'Hay Meadow'
        x,y=(729,169) if w==393 else (519,932)
        side='north' if w==393 else 'south'
        job='orchard' if w==393 else 'meadow'
        seed={'started':True,'hp':20,'maxHp':20,'level':4,'xp':7,'gold':14,'weapon':2,'horrorQuiet':True,
              'inventory':{'riverPerch':True},'story':{'healerRescued':True,'firstNightWarningSeen':True},
              'villagePosition':{'x':x,'y':y,'face':'up'}}
        page.add_init_script(f"""if(!sessionStorage.countryRoadQA){{
            sessionStorage.countryRoadQA=1;localStorage.setItem('willowmere-selected-character-v1','1');
            sessionStorage.setItem('willowmere-paused-campaign-road',JSON.stringify({{
                save:'{KEY}',id:'country-road-{side}',at:Date.now()
            }}));
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=45000)
        expect(page.get_by_role('button',name='Resume to '+go,exact=True)).to_be_visible(timeout=25000)
        page.get_by_role('button',name='Walk to '+go,exact=True).tap(timeout=25000)
        expect(page).to_have_url(re.compile('/country/'))
        expect(page.locator('#area')).to_have_text(go)
        assert page.evaluate("sessionStorage.getItem('willowmere-paused-campaign-road')") is None
        read=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        before=read()
        stick=page.locator('#stick').bounding_box()
        cx,cy=stick['x']+stick['width']/2,stick['y']+stick['height']/2
        cdp=context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx,'y':cy+(-32 if w==393 else 32)}]})
        panel=page.locator('#country-math')
        expect(panel).to_be_visible(timeout=14000)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        expect(panel).to_have_attribute('data-job',job)
        expect(panel.locator('.country-answers button')).to_have_count(3)
        if job=='orchard':
            cards=panel.locator('.country-math-art span')
            assert [(card.locator('b').inner_text(),card.locator('em').inner_text()) for card in cards.all()] == [
                ('▤','baskets'),('🍎','apples per basket')]

        assert panel.bounding_box()['height'] < h-10
        a,b=map(int,re.findall(r'\d+',panel.locator('.country-equation').inner_text()))
        if path:=os.getenv('WM_COUNTRY_ROAD_SHOTS'):
            page.screenshot(path=Path(path)/f'road-{job}-{w}.png')
        panel.locator(f'[data-answer]:not([data-answer="{a*b}"])').first.tap()
        expect(panel.locator('.country-math-status')).to_contain_text('Not quite')
        assert read()['gold']==14
        panel.locator(f'[data-answer="{a*b}"]').tap()
        expect(panel.locator('.country-math-status')).to_contain_text('+3 silver.')
        assert read()['gold']==17 and read()['countryRoadMath']=={job:True}
        panel.get_by_role('button',name='Continue',exact=True).tap()
        expect(panel).to_have_count(0)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#area')).to_have_text(go,timeout=14000)
        expect(panel).to_have_count(0)
        after=read()
        assert after['gold']==17 and after['inventory']==before['inventory'] and after['story']==before['story'] and after['xp']==before['xp']
        assert not errors,errors
        print(f'PASS {w}×{h}: real {go} gate, walked to a roadside problem, wrong answer safe, +3 persisted through reload',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        url=os.getenv('WM_COUNTRY_ROAD_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,url,w,h)
        browser.close()
