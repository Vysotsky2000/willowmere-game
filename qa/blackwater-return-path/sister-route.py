"""Follow a returning hero's real sister investigation on the surveyed east bank."""
import math, os, re, runpy
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
story=runpy.run_path(str(ROOT/'qa/memory-trail-portrait.py'))
bell=story['bell']
bridge=[(226,425),(295,419),(368,391)]
well=[(425,373),(461,343),(514,335)]
watch=[(555,327),(582,278),(568,245),(549,218),(584,188),(617,149),(646,173),(700,166)]
cottage=[(575,329),(602,317),(622,333),(715,335)]

def route_draft(page):
    if os.getenv('WM_BLACKWATER_NATIVE')=='1':return
    art=Path(os.environ['WM_BLACKWATER_UNLIT'])
    script=(Path(__file__).parent/'street-layout.js').read_text()
    def layout(route):
        response=route.fetch()
        route.fulfill(response=response,body=response.text()+'\nwindow.WillowmereBlackwaterUnlit=true;\n'+script)
    page.route(re.compile(r'/east-village/layout[.]js(?:[?].*)?$'),layout)
    page.route(re.compile(r'/east-village/art/district[.]svg(?:[?].*)?$'),
               lambda route:route.fulfill(path=art,content_type='image/webp'))

def show(page,room):
    bell['wait_room'](page,room)
    return tuple(map(float,page.locator('#east-scene').get_attribute('data-hero').split(',')))

def play(browser,base,w,h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
        page=ctx.new_page()
        route_draft(page)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        save=story['fresh']()
        save['villagePosition']={'x':1215,'y':354,'face':'up'}
        save['story'].update(compassMemoryTaken=True,eastSunriseFreed=True,
            girlTrail={'alchemist':True,'brina':True,'oren':True,'edra':True})
        save['inventory']['eastSoundingPlate']=True
        bell['seed'](page,save)
        bell['instrument_battles'](page)
        page.goto(base+'/village-2d/',wait_until='domcontentloaded')
        story['road'](page,'eastVillage')
        show(page,'street')
        if os.getenv('WM_BLACKWATER_NATIVE')=='1':
            expect(page.locator('#east-name')).to_have_text('Blackwater Row')
        go=bell['go']
        paths=bell['APPROACH']
        paths['street','bakery']=bridge
        paths['street','well']=well+cottage
        paths['street','gate']=list(reversed(cottage[:-1]))+watch
        obj=page.locator('#east-objective')
        records=[]
        touch=ctx.new_cdp_session(page)
        advance=go.__globals__['advance']
        def stick(page, points, index):
            if page.locator('#east-scene').get_attribute('data-room')!='street':
                return advance(page,points,index)
            hx,hy=show(page,'street')
            while index<len(points) and math.dist((hx,hy),points[index])<22:index+=1
            if index==len(points):return index
            tx,ty=points[index]; span=math.hypot(tx-hx,ty-hy)
            box=page.locator('#east-stick').bounding_box()
            x,y=box['x']+box['width']/2,box['y']+box['height']/2
            reach=box['width']*.37
            touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(tx-hx)*reach/span,'y':y+(ty-hy)*reach/span}]})
            page.wait_for_timeout(min(230,max(110,span*4)))
            touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            return index
        go.__globals__['advance']=stick
        try:
            for witness,door,room,landmark in [
                ('brina','bakery','bakery','Brina'),('oren','well','orenHome','Oren'),('edra','gate','street','watch shelter')
            ]:
                expect(obj).to_contain_text(landmark)
                if room!='street':
                    go(page,door,records,room)
                    show(page,room)
                else:
                    page.reload(wait_until='domcontentloaded')
                    show(page,room)
                    expect(obj).to_contain_text('watch shelter')
                    expect(obj).not_to_contain_text('East Gate')
                go(page,door if room=='street' else witness,records,'speech')
                story['button'](page,'Have you seen my sister?').tap()
                story['sister_charisma'](page)
                story['picture'](page,'#east-memory')
                expect(page.locator('#east-memory')).to_have_attribute('src',re.compile(f'/{witness}[.]svg$'))
                clue=story['button'](page,'Keep the clue')
                bell['viewport'](page,clue)
                assert not bell['state'](page)['story']['girlTrail'].get('evidence',{}).get(witness)
                if witness=='edra':
                    page.screenshot(path=story['shots']/f'blackwater-edra-clue-{w}.png')
                clue.tap()
                assert bell['state'](page)['story']['girlTrail']['evidence'][witness]
                page.locator('#east-hush').tap()
                if room!='street':
                    page.locator('#east-leave').tap()
                    show(page,'street')
                print(f'{w}: saved {witness} clue',flush=True)
            expect(obj).to_contain_text('Alchemist')
            page.locator('#east-leave').tap()
            page.wait_for_url('**/village-2d/**')
            story['cure_and_descend'](page, public_well_route=list(reversed(watch))+well)
            page.screenshot(path=story['shots']/f'blackwater-cure-below-{w}.png')
            assert not errors,errors
            print(f'PASS {w}×{h}: older confession, all 3 real witnesses, reload, cure, well descent',flush=True)
        except Exception:
            page.screenshot(path=story['shots']/f'blackwater-failure-{w}.png')
            raise
        finally:
            go.__globals__['advance']=advance

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.getenv('WM_WIDTH'))==w:
                play(browser,f'http://127.0.0.1:{host.server_port}',w,h)
        browser.close()
