"""Walk to Blackwater Row’s culvert, see the passing Shade, and restore the light."""
import io, math, os, re, runpy
from PIL import Image
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
route=runpy.run_path(str(Path(__file__).with_name('sister-route.py')))
story,bell=route['story'],route['bell']
shot=story['shots']

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
                             reduced_motion='reduce' if w==320 else 'no-preference') as ctx:
        page=ctx.new_page()
        page.set_default_timeout(12000)
        route['route_draft'](page)
        art_mode=os.getenv('WM_SHADE_TEST','normal')
        held=[]
        if art_mode in ('delay','missing'):
            page.route('**/east-village/art/canal-shade.svg',lambda r:held.append(r) if '/east-village/' in r.request.frame.url else r.continue_())
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        save=story['fresh']()
        save['villagePosition']={'x':1215,'y':354,'face':'up'}
        save['story'].update(eastSunriseFreed=True,memoryRoadPace={'walked':24000,'after':96000})
        save['inventory']['eastSoundingPlate']=True
        mixed=os.getenv('WM_CULVERT_MIXED')=='1'
        if mixed:save['story'].update(eastHouses={'dog':'crossing'},eastSearchFocus='dog')
        bell['seed'](page,save)
        bell['instrument_battles'](page)
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        story['road'](page,'eastVillage',wait_until='domcontentloaded')
        scene=page.locator('#east-scene')
        route['show'](page,'street')
        expect(scene).to_have_attribute('data-bakery-lights','2')
        if os.getenv('WM_RAIL')=='1':expect(scene).to_have_attribute('data-foreground-ready','7')
        expect(scene).to_have_attribute('data-culvert-lamp','lit')
        touch=ctx.new_cdp_session(page)
        battles=[]
        def walk(points,end=lambda:False):
            for tx,ty in points:
                for _ in range(22):
                    if end():return True
                    if page.locator('#east-combat:visible').is_visible():
                        retreat=page.get_by_role('button',name='Step back',exact=True)
                        if retreat.is_visible():
                            retreat.tap()
                            expect(page.locator('#east-combat')).not_to_be_visible()
                        else:bell['battle'](page,'street',battles)
                    hx,hy=route['show'](page,'street')
                    span=math.hypot(tx-hx,ty-hy)
                    if span<12:break
                    box=page.locator('#east-stick').bounding_box()
                    x,y=box['x']+box['width']/2,box['y']+box['height']/2
                    reach=box['width']*.38
                    touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
                    touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(tx-hx)*reach/span,'y':y+(ty-hy)*reach/span}]})
                    page.wait_for_timeout(min(230,max(85,span*4)))
                    touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            return end()
        passing=lambda: scene.get_attribute('data-culvert-lamp')=='passing'
        approach=route['bridge']+route['well']+[(570,330),(625,334),(690,348),(745,340),(818,325),(865,326),(905,341)]
        if art_mode in ('delay','missing'):
            expect(scene).to_have_attribute('data-culvert-art','loading')
            walk(approach[:-2])
            expect(scene).to_have_attribute('data-culvert-lamp','lit')
            assert held, 'art must already be loading at street entry'
            # Hold the cold request beyond the old beat's entire 2.4 s.
            page.wait_for_timeout(3100)
            expect(scene).to_have_attribute('data-culvert-lamp','lit')
            assert scene.get_attribute('data-culvert-shade') is None
            if art_mode=='missing':
                held[0].abort('failed')
                expect(scene).to_have_attribute('data-culvert-art','missing')
                walk(approach[-2:])
                expect(scene).to_have_attribute('data-culvert-lamp','lit')
                assert route['show'](page,'street')[0]>865
                page.locator('#east-leave').tap()
                page.wait_for_url('**/village-2d/**')
                assert not errors,errors
                print(f'PASS {w}: failed Shade leaves wick lit, path and exit usable',flush=True)
                return
            held[0].continue_()
            expect(scene).to_have_attribute('data-culvert-art','ready')
            approach=approach[-2:]
        assert walk(approach,passing),route['show'](page,'street')
        expect(scene).to_have_attribute('data-culvert-shade','visible')
        # Freeze the camera by standing still, not by moving the player or
        # overriding state. The culvert effect is allowed to play normally.
        if art_mode=='interrupt':
            # Turn around on the real road, past the point where the lamp
            # leaves the camera. The story beat cannot play offscreen.
            off=lambda:scene.get_attribute('data-culvert-shade') is None
            assert walk([(745,340),(695,345),(625,334)],off)
            expect(scene).to_have_attribute('data-culvert-lamp','passing')
            page.wait_for_timeout(3100)
            expect(scene).to_have_attribute('data-culvert-lamp','passing')
            assert off()
            assert walk([(690,348),(745,340),(818,325)],lambda:not off())
            expect(scene).to_have_attribute('data-culvert-shade','visible')
        page.wait_for_timeout(100)
        camera=scene.get_attribute('data-camera')
        warm=Image.open(io.BytesIO(scene.screenshot())).convert('RGB')
        page.wait_for_timeout(560)
        page.screenshot(path=shot/f'culvert-passing-{w}.png')
        expect(scene).to_have_attribute('data-culvert-lamp','snuffed')
        expect(scene).to_have_attribute('data-bakery-lights','2')
        assert scene.get_attribute('data-camera')==camera,(w,camera,scene.get_attribute('data-camera'))
        left,top,scale=map(float,camera.split(','))
        lamp=(round((1398*1000/1536-left)*scale),round((519*1000/1536-top)*scale))
        dark=Image.open(io.BytesIO(scene.screenshot())).convert('RGB')
        x,y=lamp
        assert 0<=x<dark.width and 0<=y<dark.height,(w,lamp,dark.size)
        wick=[(u,v) for u in range(max(0,x-6),min(dark.width,x+7))
                     for v in range(max(0,y-6),min(dark.height,y+7))]
        if art_mode!='interrupt' and not mixed:
            assert max(warm.getpixel(p)[0]-dark.getpixel(p)[0] for p in wick)>28,(w,lamp)
        marker=page.locator('[data-place=culvertLamp]')
        page.screenshot(path=shot/f'culvert-dark-{w}.png')
        def target():
            return marker.is_visible() and marker.evaluate('''b=>{
              const r=b.getBoundingClientRect();
              return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }''')
        assert walk([(818,325),(862,326),(892,338),(905,345)],target),route['show'](page,'street')
        if mixed:
            plank=page.locator('[data-place=pipPlank]')
            path=page.locator('[data-place=towpath]')
            walk([(904,344),(937,363)])
            for label in ('pipPlank','towpath','culvertLamp'):
                mark=page.locator(f'[data-place={label}]')
                expect(mark).to_be_visible()
                result=mark.evaluate("""b=>{
                    const r=b.getBoundingClientRect();
                    const at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                    return {rect:[r.x,r.y,r.width,r.height],hit:at?.closest('[data-place]')?.dataset.place};
                }""")
                assert result['hit']==label,(label,result)
                assert result['rect'][2]>=44 and result['rect'][3]>=44
                print(label,result,flush=True)
            b=plank.bounding_box()
            page.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
            expect(page.get_by_role('button',name='8 feet',exact=True)).to_be_visible()
            assert scene.get_attribute('data-culvert-lamp')=='snuffed'
            page.get_by_role('button',name='8 feet',exact=True).tap()
            assert bell['state'](page)['story']['eastHouses']['dog']=='return'
            page.locator('#east-hush').tap()
            expect(page.locator('#east-speech')).to_be_hidden()
            path.tap()
            expect(page).to_have_url(re.compile('/country/'))
            expect(page.locator('#area')).to_have_text('Millstream Towpath')
            assert bell['state'](page)['story']['eastHouses']['dog']=='return'
            assert not errors,errors
            print(f'PASS {w}: Pip’s plank opens at real touch centre in darkness, and completes.',flush=True)
            return
        before=bell['state'](page)
        bell['viewport'](page,marker)
        marker.tap()
        expect(scene).to_have_attribute('data-culvert-lamp','relit')
        expect(marker).to_be_hidden()
        page.wait_for_timeout(450)
        expect(scene).to_have_attribute('data-bakery-lights','2')
        page.screenshot(path=shot/f'culvert-relit-{w}.png')
        if os.getenv('WM_RAIL')=='1':
            expect(scene).to_have_attribute('data-foreground',re.compile('culvert-post'))
            # Move north away from all foreground before approaching again.
            assert walk([(887,311),(856,304),(852,279)],
                lambda:not scene.get_attribute('data-foreground')),route['show'](page,'street')
            assert walk([(859,318),(879,335),(907,347)],
                lambda:'culvert-post' in (scene.get_attribute('data-foreground') or '')),route['show'](page,'street')
            page.screenshot(path=shot/f'culvert-foreground-crossing-{w}.png')
        after=bell['state'](page)
        assert not errors,errors
        assert all(before[k]==after[k] for k in ('gold','xp','inventory'))
        # The few footsteps from the on-map button are real movement and
        # can increment pacing. The lamp must not alter any story progress.
        assert before['story']['outdoorLamps']['east-culvert']=='out'
        assert after['story']['outdoorLamps']['east-culvert']=='relit'
        prior={**before['story']['outdoorLamps'],'east-culvert':'relit'}
        assert after['story']['outdoorLamps']==prior,(prior,after['story']['outdoorLamps'])
        progress=lambda s:{k:v for k,v in s['story'].items() if k not in ('memoryRoadPace','outdoorLamps')}
        assert progress(before)==progress(after),(progress(before),progress(after))
        page.reload(wait_until='networkidle')
        route['show'](page,'street')
        expect(scene).to_have_attribute('data-culvert-lamp','relit')
        expect(scene).to_have_attribute('data-bakery-lights','2')
        print(f'PASS {w}×{h} {art_mode}: road, visible Shade, touch relight, rescued bakery unchanged',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.getenv('WM_WIDTH'))==w:
                play(browser,f'http://127.0.0.1:{host.server_port}',w,h)
        browser.close()
