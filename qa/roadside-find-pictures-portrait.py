"""Use ordinary Search to see painted finds and a real letter, then open Pack."""
import json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

cases=(
  (393,852,520,573,'Healer’s roadside verge','searchCopperButton','fox-button',2),
  (320,680,1080,345,'Library lane','searchBookClasp','book-clasp',3),
  (393,852,1240,584,'Riverside reeds','searchRiverglass','riverglass',4),
  (320,680,520,573,'Healer’s roadside verge','searchAldenNote',None,2),
)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as p:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=p.chromium.launch(**launch)
    base=os.getenv('WM_ROADSIDE_FINDS_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h,x,y,site,item,art,gold in cases:
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=ctx.new_page(); errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('response',lambda r:os._exit(49) if r.status==429 else None)
        seed={'started':True,'className':'Fighter','hp':7,'maxHp':7,'gold':11,'xp':7,'horrorQuiet':True,
            'skills':{'Spot':5},'story':{'firstNightWarningSeen':True},
            'villagePosition':{'x':x,'y':y,'face':'up'}}
        page.add_init_script(f"""if(!sessionStorage.wmPaintedFind){{
            sessionStorage.wmPaintedFind=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        search=page.get_by_role('button',name=re.compile('Search '+re.escape(site)))
        search.tap(timeout=35000)
        check=page.get_by_role('dialog',name='Search · '+site)
        a,b=map(int,re.findall(r'\d+',check.locator('.wm-quick-equation').inner_text()))
        page.evaluate("""art=>{
          const original=window.WillowmereHiddenSearch;
          window.WillowmereHiddenSearch={...original,award:(s,id,success)=>original.award(s,id,success,()=>art?.98:.02)};
          window.Math.random=()=>.98;
        }""",bool(art))
        check.get_by_role('button',name=str(a*b),exact=True).tap()
        expect(page.locator('.letter-pickup-badge')).to_contain_text('Collectible found')
        record=page.locator('.letter-pickup')
        expect(record.get_by_text('Added to Pack → Finds')).to_be_visible()
        expect(record.get_by_text(f'+2 XP · +{gold} gold',exact=True)).to_be_visible()
        saved=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        assert saved['inventory'][item] and saved['gold']==11+gold and saved['xp']==9, saved
        keep=record.get_by_role('button',name='Keep exploring',exact=True)
        expect(keep).to_be_in_viewport()
        if art:
            portrait=record.locator('.pocket-portrait')
            expect(portrait).to_be_visible()
            expect(portrait).to_have_attribute('src',f'/assets/pocket-finds/{art}.svg')
            portrait.evaluate('img=>img.decode()')
            assert portrait.bounding_box()['width']>=128
            assert keep.get_attribute('class')=='primary'
            if out:=os.getenv('WM_ROADSIDE_FINDS_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-{art}.png')
        else:
            expect(record.locator('.letter-scroll-paper')).to_be_visible()
            expect(record.locator('.pocket-portrait')).to_have_count(0)
        keep.tap()
        if art:
            page.get_by_role('button',name='Open hero collection and equipment').tap()
            page.get_by_role('button',name='Finds',exact=True).tap()
            tile=page.locator(f'[data-wc-id="{item}"] img')
            expect(tile).to_be_visible()
            expect(tile).to_have_attribute('src',f'/assets/pocket-finds/{art}.svg')
            tile.evaluate('img=>img.decode()')
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'))
        expect(search).to_have_count(0)
        assert not errors,errors
        ctx.close()
        print(f'PASS {w}x{h}: {item}, painted preview or original letter, same rewards, persistent one-time find.')
    browser.close()
