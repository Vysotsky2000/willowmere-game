"""Walk into both forest skirmishes through the actual West Forest UI."""
import json,os,re,time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
ART_PROBE=os.getenv('WM_WEST_ROAM_ART_PROBE','')
if ART_PROBE and os.getenv('WM_WEST_ROAM_URL'):
    raise ValueError('Run simulated art faults on the local fixture only')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        art=self.path.partition('?')[0]
        if ART_PROBE=='slow' and art.endswith(('/skirmishes/rootlurker.svg','/skirmishes/lantern-thief.svg')):
            time.sleep(3.5)
        if ART_PROBE=='missing' and art.endswith('/skirmishes/lantern-thief.svg'):
            self.send_error(404)
            return
        super().do_GET()
    def copyfile(self,source,out):
        try:super().copyfile(source,out)
        except (BrokenPipeError,ConnectionResetError):pass

# Surveyed safe loop at Split Oak, both sides of the deep shadow.
route=[(970,397),(925,321),(870,293),(853,295),(840,250),(765,247),(691,284)]
loop=route+list(reversed(route[:-1]))+[(995,488)]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as p:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=p.chromium.launch(**launch)
    base=os.getenv('WM_WEST_ROAM_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        if os.getenv('WM_WEST_ROAM_URL'):
            page.on('response',lambda r:os._exit(49) if r.status==429 else None)
        old_styles=[]
        page.on('request', lambda request: old_styles.append(request.url)
                if '/skirmishes/encounter.css' in request.url else None)
        if ART_PROBE:
            page.route('**/skirmishes/encounter.css*', lambda r: r.abort())
        seed={'started':True,'hp':5,'maxHp':5,'gold':11,'xp':13,'inventory':{'riverPerch':True},
              'story':{'firstNightWarningSeen':True,'westHerd':{'started':True,'trained':True,'home':['bracken','ripple','ember']}}}
        draft={'scene':'forest','x':995,'y':488,'face':'up'}
        page.add_init_script(f"""if(!sessionStorage.roamTest){{sessionStorage.roamTest=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
          localStorage.setItem('{KEY}-west-trail-v1',{json.dumps(json.dumps(draft))});}}
          const RNG=Math.random;Math.random=()=>(new Error().stack||'').includes('roam-schedule.mjs')?.01:RNG();
          const NOW=Date.now;window.roamTestAdvance=0;Date.now=()=>NOW()+window.roamTestAdvance;""")
        page.goto(base+'/west-forest/',wait_until='domcontentloaded')
        trail=page.locator('#trail');expect(page.locator('#go')).to_be_enabled(timeout=40000)
        dialog=page.locator('.fsk-dialog')
        def coords():return list(map(int,trail.get_attribute('data-feet').split(',')))
        def shot(name):
            if out:=os.getenv('WM_WEST_ROAM_SHOTS'):
                page.screenshot(path=Path(out)/f'{w}-{name}.png')
        def walk(x,y):
            hx,hy=coords()
            z=1.05;sx=w/(2*z);sy=h/(2*z)
            cx=max(sx,min(1536-sx,hx));cy=max(sy,min(1024-sy,hy))
            xx,yy=w/2+(x-cx)*z,h/2+(y-cy)*z
            assert 8<xx<w-8 and 83<yy<h-145,(xx,yy,x,y,hx,hy)
            page.touchscreen.tap(xx,yy)
            page.wait_for_function("""([x,y])=>{const ft=document.querySelector('#trail')?.dataset.feet?.split(',').map(Number);
              return document.querySelector('.fsk-dialog[open]')||(ft&&Math.hypot(x-ft[0],y-ft[1])<8)}""",arg=[x,y],timeout=16000)
        def encounter(start_index=0,limit=50):
            for i in range(start_index,start_index+limit):
                if dialog.is_visible():return i
                walk(*loop[i%len(loop)])
                if dialog.is_visible():return i+1
                page.wait_for_timeout(140)
            raise AssertionError('No naturally encountered battle')
        def saved():return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
        expect(trail).to_have_attribute('data-feet','995,488')
        page.wait_for_timeout(450);assert not dialog.is_visible()
        i=encounter()
        expect(dialog.get_by_role('heading',name='Rootlurker')).to_be_visible()
        old=coords();page.keyboard.down('ArrowRight');page.wait_for_timeout(260);page.keyboard.up('ArrowRight')
        assert coords()==old
        first_answer=dialog.locator('.fsk-stone').first
        expect(first_answer).to_be_in_viewport()
        assert dialog.evaluate("el=>getComputedStyle(el).backgroundColor")=='rgb(16, 19, 15)'
        assert first_answer.bounding_box()['height']>=44
        assert not old_styles, old_styles
        art=dialog.locator('.fsk-art')
        caption=art.locator('figcaption')
        if ART_PROBE=='slow':
            expect(art).to_have_attribute('data-paint','pending')
            expect(caption).to_be_visible()
            shot('art-pending')
        expect(art).to_have_attribute('data-paint','ready',timeout=15000)
        expect(caption).to_be_hidden()
        shot('area')
        rounds=dialog.locator('[data-fsk-round]')
        answers=[]
        for n in (1,2):
            expect(rounds).to_have_text(f'{n} OF 2')
            dims=dialog.locator('.fsk-clearing').get_attribute('aria-label')
            a,z=map(int,re.findall(r'\d+',dims))
            answers.append(a*z)
            grid=dialog.locator('.fsk-grid')
            expect(grid).to_have_css('background-image','none')
            if n==1:
                dialog.locator(f'.fsk-stone:not([data-value="{a*z}"])').first.tap()
                expect(dialog).to_have_attribute('data-phase','miss')
                expect(rounds).to_have_text('1 OF 2')
                expect(grid).to_have_css('background-image',re.compile('linear-gradient'))
                expect(dialog.locator('.fsk-prompt')).to_contain_text('Multiply the two sides.')
                assert saved()['xp']==13
                shot('area-hint')
            dialog.get_by_role('button',name=f'Seal {a*z} square paces').tap()
        assert len(set(answers))==2
        expect(dialog.locator('.vr-numbers')).to_have_text('+3 XP')
        expect(dialog.locator('.vr-money')).to_have_count(0)
        assert saved()['xp']==16
        dialog.get_by_role('button',name='Back to the trail').tap()
        expect(dialog).to_have_count(0)
        assert saved()['xp']==16 and saved()['inventory']==seed['inventory']
        history=page.evaluate('k=>JSON.parse(localStorage.getItem(k+"-west-roam-v1"))',KEY)
        assert history['forest']['last']=='rootlurker'
        page.wait_for_timeout(450);assert not dialog.is_visible()
        page.evaluate('window.roamTestAdvance=17000')
        encounter(i)
        expect(dialog.get_by_role('heading',name='Lantern Thief')).to_be_visible()
        assert dialog.evaluate("el=>getComputedStyle(el).backgroundColor")=='rgb(16, 19, 15)'
        assert page.locator('style[data-forest-skirmish-css]').count()==1
        assert not old_styles, old_styles
        if ART_PROBE=='missing':
            expect(art).to_have_attribute('data-paint','missing',timeout=12000)
            expect(caption).to_be_visible()
            expect(caption).to_have_text('The creature stays in shadow.')
            expect(dialog.get_by_role('button',name='Raise the lantern')).to_be_enabled()
        else:
            expect(art).to_have_attribute('data-paint','ready',timeout=15000)
        shot('subtraction')
        expected_xp=16
        if not ART_PROBE:
            lantern_answers=[]
            for n in (1,2):
                expect(rounds).to_have_text(f'{n} OF 2')
                vals=dialog.locator('.fsk-history b').all_text_contents()
                answer=int(vals[0])-int(vals[1])
                lantern_answers.append(answer)
                expect(dialog.locator('[data-total]')).to_have_text('0')
                for key,count in (('tens',answer//10),('ones',answer%10)):
                    step=dialog.locator(f'[data-act="plus"][data-key="{key}"]')
                    for _ in range(count):
                        step.tap()
                dialog.get_by_role('button',name='Raise the lantern').tap()
                assert saved()['xp']==(16 if n==1 else 19)
                if n==1 and not os.getenv('WM_WEST_ROAM_FINISH_LANTERN'):
                    break
            if os.getenv('WM_WEST_ROAM_FINISH_LANTERN'):
                assert len(set(lantern_answers))==2
                expected_xp=19
        dialog.get_by_role('button',name='Back to the trail' if expected_xp==19 else 'Retreat').tap()
        expect(dialog).to_have_count(0)
        assert saved()['xp']==expected_xp and saved()['gold']==11 and saved()['hp']==5 and saved()['story']==seed['story']
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#go')).to_be_enabled(timeout=30000)
        assert not dialog.is_visible() and saved()['xp']==expected_xp
        assert not errors,errors;c.close()
        print(f'PASS {w}: real forest walking yields varied skirmishes, native modal stops travel, one XP, retreat, cooldown and reload.',flush=True)
    b.close()
