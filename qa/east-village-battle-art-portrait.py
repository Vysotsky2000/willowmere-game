"""Review the actual East combat renderer on phones without touching a played save."""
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
            is_mobile=True,has_touch=True,reduced_motion='no-preference' if w==393 else 'reduce') as context:
        page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        flags=('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete','alchemistWorkshopComplete','gardenRootsComplete','sluiceWardenDefeated','eastVillageVisited')
        seed={'started':True,'hp':20,'maxHp':20,'level':4,'xp':0,'weapon':2,'horrorQuiet':True,
              'shopOwned':{'wooden-shield':True},'shopEquip':{'shield':'wooden-shield'},'story':dict.fromkeys(flags,True)}
        page.add_init_script(f"""if(!sessionStorage.eastArtQA){{
            sessionStorage.eastArtQA=1;localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/east-village/',wait_until='domcontentloaded',timeout=45000)
        page.wait_for_function('Boolean(window.WillowmereEastCombat?.open)')
        valid_save=json.dumps(seed)
        scenarios=[
          ('street','lane',['fight-oven-briar','fight-wellroot']),
          ('oven','bakery',['fight-oven-briar']),
          ('guardian','cistern',['fight-bellbound'])
        ]
        for kind,arena,actors in scenarios:
            page.evaluate("""([kind,s])=>WillowmereEastCombat.open({kind,save:JSON.parse(s),
                streetIndex:1,onWin:()=>({silver:8}),onLeave:()=>{}})""",[kind,valid_save])
            stage=page.locator('#east-combat')
            expect(stage).to_be_visible(timeout=14000)
            expect(stage.locator('.east-foe-paint img')).to_have_count(len(actors))
            supplied=stage.locator('.east-foe-paint img').evaluate_all("imgs=>imgs.map(im=>im.src.split('/').pop().split('.')[0])")
            assert supplied==actors,(kind,supplied)
            page.wait_for_function("""()=>[...document.querySelectorAll('#east-combat .east-foe-paint img')].every(im=>im.complete&&im.naturalWidth>100)""")
            assert 'fight-'+arena+'.svg' in stage.evaluate("e=>getComputedStyle(e).backgroundImage")
            stage.evaluate(r"""async (e)=>{const src=getComputedStyle(e).backgroundImage.match(/fight-[^\s"')]+\.svg/)[0];const im=new Image();im.src='/east-village/art/'+src;await im.decode();}""")
            page.wait_for_function("""()=>{const c=document.querySelector('#east-combat canvas');
              return c&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>128);}""")
            controls=stage.locator('.east-fight-controls').bounding_box()
            assert controls['y']+controls['height']<=h+1,(kind,w,controls)
            ground=stage.locator('.east-fighter').bounding_box()
            assert ground['height']>90 and ground['y']+ground['height']<=controls['y']+7,(kind,w,ground,controls)
            if shots:=os.getenv('WM_EAST_ART_SHOTS'):
                page.screenshot(path=Path(shots)/f'east-{kind}-{w}.png')
            ex=stage.locator('.east-equation')
            a,b=map(int,re.findall(r'\d+',ex.inner_text()))
            stage.locator(f'[data-east-value="{a*b}"]').tap()
            expect(stage.locator('.east-impact:visible')).to_contain_text('−')
            assert stage.get_attribute('data-move')=='strike'
            if shots and w==393:page.screenshot(path=Path(shots)/f'east-impact-{kind}-{w}.png')
            stage.get_by_role('button',name='Step back',exact=True).tap()
            expect(stage).to_have_count(0)
        assert not errors,errors
        print(f'PASS {w}×{h}: three distinctive backdrops, correct painted enemies and grounded hero, visible impacts, readable controls',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        url=os.getenv('WM_EAST_ART_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,url,w,h)
        browser.close()
