"""Read the album clue, walk from the cottage door, and keep the search receipt."""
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

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as p:
    Thread(target=host.serve_forever,daemon=True).start()
    desktop=p.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--no-sandbox'])
    base=f'http://127.0.0.1:{host.server_port}'
    for w,h,returning in [(393,852,False),(320,680,True)]:
        context=desktop.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=context.new_page();errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        seed={'started':True,'className':'Fighter','hp':7,'maxHp':7,'gold':11,'xp':7,
            'horrorQuiet':True,'skills':{'Spot':5},'story':{'firstNightWarningSeen':True},
            'villagePosition':{'x':438,'y':563,'face':'up'}}
        if returning:
            seed.update(inventory={'searchBookClasp':True},searchFinds={'library-lane':True})
        page.add_init_script(f"""if(!sessionStorage.wmVergeClue){{
            sessionStorage.wmVergeClue=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        world=page.locator('#world')
        expect(world).to_have_attribute('data-ready-ms',re.compile(r'\d+'))
        search=page.get_by_role('button',name='Search Healer’s roadside verge')
        expect(search).not_to_be_visible()
        page.get_by_role('button',name=re.compile('View character level and skills')).tap()
        page.get_by_role('button',name='Willowmere Letters').tap()
        clue=page.get_by_text('Walk right from the healer’s door. Tap Search.',exact=True)
        expect(clue).to_be_visible()
        expect(clue).to_be_in_viewport()
        expect(page.get_by_text('2 / 3 filed.',exact=False)).not_to_be_visible()
        page.get_by_role('button',name='Keep exploring',exact=True).tap()
        # At the saved doorway the centred camera at 1.12 px/unit puts
        # the near side of the road roughly 70 map units to the right.
        world.tap(position={'x':w//2+78,'y':h//2-8})
        search.tap(timeout=30000)
        check=page.get_by_role('dialog',name='Search · Healer’s roadside verge')
        a,b=map(int,re.findall(r'\d+',check.locator('.wm-quick-equation').inner_text()))
        page.evaluate('Math.random=()=>.98')
        check.get_by_role('button',name=str(a*b),exact=True).tap()
        expect(page.get_by_text('Field copy filed in Willowmere Letters')).to_be_visible()
        page.get_by_role('button',name='Read your letters').tap()
        expect(page.get_by_text(f'{2 if returning else 1} / 3 filed.',exact=False)).to_be_visible()
        expect(clue).not_to_be_visible()
        page.reload(wait_until='domcontentloaded')
        expect(world).to_have_attribute('data-ready-ms',re.compile(r'\d+'))
        saved=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        assert saved['gold']==13 and saved['xp']==9 and saved['searchFinds']['western-verge'],saved
        assert not errors,errors
        print(f'PASS {w}x{h}: clue visible, right from cottage to Search, receipt and rewards persisted.',flush=True)
        context.close()
    desktop.close()
