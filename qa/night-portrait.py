"""Play the night after Pip's rescue with real controls in isolated storage.

WM_CHROME selects the local browser. WM_NIGHT_BASE selects a deployed build.
No test kit, player profiles, import links or quest writes after initial seeding.
"""
import argparse
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
pip = runpy.run_path(str(ROOT / 'qa/pip-grate-portrait.py'))
walk = pip['basewalk']
out = Path(os.getenv('WM_NIGHT_SHOTS', '/tmp/pip-night'))
out.mkdir(exist_ok=True, parents=True)


def play(browser, base, width, mode):
    h = 852 if width == 393 else 680
    with browser.new_context(viewport=dict(width=width, height=h), has_touch=True, is_mobile=True,
        user_agent=walk['AGENT'], reduced_motion='reduce' if width == 320 else 'no-preference') as ct:
        p = ct.new_page()
        p.set_default_timeout(60000 if mode=='smoke' else 15000)
        t = pip['GrateWalk'](p, width)
        s = walk['old_save']()
        s.update(silver=19, villagePosition=dict(x=1512, y=653, face='up'),
                 shopOwned={'wooden-shield':True}, shopEquip={'shield':'wooden-shield'})
        s['story'].update(eastBakeryLit=True, eastVisited=True, eastArrivalSeen=True, eastGrateRaised=True,
            eastGuardianDefeated=True, eastSunriseFreed=True, eastWaterRestored=True, eastWellThanksSeen=True,
            outdoorLamps={'east-bridge-ne':'relit'}, compassMemoryTaken=True,
            girlTrail=dict(alchemist=True, evidence=dict(brina=True)), sisterCompass=True)
        s['inventory'].update(eastSoundingPlate=True, sisterCompass=True)
        if mode == 'fresh':
            s['eastVillagePosition']=dict(room='orenHome')
        else:
            s['story'].update(eastHouses=dict(dog='home',bread='fed'), eastSearchFocus='compass',
                              eastNera=dict(met=True, heard=7, sent=True))
            s['eastVillagePosition']=dict(room='street',x=858,y=329,streetVersion='blackwater-row-v1')
        walk['seed'](p,s)
        p.add_init_script("localStorage.setItem('willowmere-ambient-audio-v1','0');localStorage.setItem('willowmere-overworld-music-enabled-v1','0');")
        p.on('pageerror',lambda e:print('PAGE ERROR',str(e),flush=True))
        p.on('response',lambda r:print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None)
        obj=p.locator('#east-objective')
        scene=p.locator('#east-scene')
        combat=p.locator('#east-combat')
        def room_ready(name):
            expect(scene).to_have_attribute('data-room',name,timeout=60000 if mode=='smoke' else 18000)
            expect(scene).to_have_attribute('data-hero',re.compile(r'.+,.+'),timeout=60000 if mode=='smoke' else 10000)
            expect(obj).to_be_in_viewport()
        def shot(name):
            if p.locator('.pip-painting .pip-picture').count():
                p.wait_for_function("document.querySelector('.pip-painting .pip-picture')?.naturalWidth > 0")
            p.screenshot(path=out/f'{mode}-{width}-{name}.png')
        def stage():
            return t.state()['story'].get('pipNight',{}).get('stage','bakery')
        def tap(name):
            b=p.get_by_role('button',name=name,exact=True)
            expect(b).to_be_in_viewport(timeout=4500)
            b.tap()
        def go(room=None,dialog=None,speech=False):
            t.close()
            print(stage(),scene.get_attribute('data-room'),scene.get_attribute('data-hero'),obj.inner_text(),flush=True)
            obj.tap()
            if room:
                room_ready(room)
            if dialog:
                expect(p.locator(dialog)).to_be_visible(timeout=13000)
            if speech:
                expect(t.speech).to_be_visible(timeout=10500)
        def load(room):
            expected=stage()
            p.reload(wait_until='domcontentloaded')
            room_ready(room)
            assert stage()==expected and t.houses()['dog']=='home'
        def win(kind):
            go(dialog='#east-combat')
            assert combat.get_attribute('data-kind')==kind
            if mode!='smoke':
                for i in range(3):
                    a,b=map(int,re.findall(r'\d+',combat.locator('.east-equation').inner_text()))
                    combat.locator(f'[data-east-value]:not([data-east-value="{a*b}"])').first.tap()
                    tap('Try again' if i==2 else 'Steady yourself')
                tap('Step back')
                expect(combat).to_have_count(0)
                assert stage()==kind
                load('lampBend' if kind=='toad' else 'lampHouse')
                go(dialog='#east-combat')
            p.wait_for_timeout(470)
            shot(kind)
            for i in range(24):
                if combat.get_attribute('data-trap-beat')=='won':
                    tap('Continue' if kind=='toad' else 'Catch the memory')
                    return
                if combat.locator('.legacy-shield-frame p').is_visible():
                    q=combat.locator('.legacy-shield-frame p').inner_text()
                    a,b=map(int,re.findall(r'\d+',q))
                    assert 10<=a<100 and 0<b<10 and a%10>=b
                    if i==1:
                        combat.locator('[data-shield-untimed]').tap()
                        assert q==combat.locator('.legacy-shield-frame p').inner_text()
                    combat.locator(f'[data-shield-value="{a-b}"]').tap()
                elif combat.locator('.pip-shutters').is_visible():
                    tap('Shutter 39')
                    shot('shutters')
                    tap('Shutter 33')
                    shot('sunbeam')
                    tap('Cut the cord')
                elif combat.get_by_role('button',name='High boards').is_visible():
                    tap('High boards')
                    tap('Turn and strike')
                else:
                    numbers=list(map(int,re.findall(r'\d+',combat.locator('.east-equation').inner_text())))
                    answer=numbers[0]*numbers[1]-sum(numbers[2:])
                    combat.locator(f'[data-east-value="{answer}"]').tap()
                p.wait_for_timeout(470)
            raise AssertionError('Fight did not settle')
        try:
            p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=120000)
            p.locator('#village-map').tap(timeout=60000)
            if mode!='fresh':
                expect(p.get_by_label('Current objective')).to_contain_text('Brina’s bakery')
                shot('map')
            p.locator('#sheet-close').tap()
            tap('Enter East Village')
            room_ready(s['eastVillagePosition']['room'])
            if mode=='fresh':
                t.go('oren');t.say('Find Pip');t.say('What happened?');t.say('I’ll follow the pawprints')
                t.outside()
                t.go('pipTracks');t.say('56 feet');t.go('pipWheel');t.say('25 more')
                pip['shadow'](t);t.say('Throw Pip’s lead');t.say('Stone 8');t.go('pipPlank');t.say('8 feet')
                t.go('well','orenHome')
                silver=t.state()['silver']
                t.go('dogBed')
                assert t.houses()['dog']=='home' and t.state()['silver']==silver+4
                load('orenHome')
                go('street')
            before=t.state()
            shot('before')
            go(dialog='[data-beat=homecoming]')
            p.wait_for_timeout(710)
            shot('running')
            p.wait_for_timeout(1240)
            shot('reunion')
            tap('Talk to Brina')
            tap('Take Pip’s supper')
            load('street')
            go('orenHome')
            shot('supper')
            go(dialog='[data-beat=forgotten]')
            p.wait_for_timeout(2510)
            shot('forgotten')
            expect(p.locator('.pip-scene')).to_contain_text('Why is there a dog in my house?')
            load('orenHome')
            expect(p.locator('#east-purpose')).to_have_text('Find what stole Oren’s memory.')
            shot('clues')
            for name in ['bed','lead','scratches']:
                go(speech=True)
                shot(name)
                t.outside()
                go('orenHome')
                load('orenHome')
            go(dialog='[data-beat=glimpse]')
            shot('glimpse')
            tap('Follow the thread')
            go('street')
            shot('thread')
            go('lampBend')
            p.wait_for_timeout(540)
            shot('dark')
            t.move_stick((968,159))
            assert walk['read_hero'](p)[0]<999, 'Joystick did not move on lower lane'
            shot('post')
            obj.tap()
            if mode!='smoke':
                for frame in range(3):
                    p.wait_for_timeout(85)
                    shot('post-'+str(frame))
            expect(p.locator('.pip-work')).to_be_visible()
            tap('27');tap('37')
            tap('Lamp 3 pour 5')
            load('lampBend')
            go(dialog='.pip-work')
            shot('oil')
            for i in range(4,8):tap(f'Lamp {i} pour 8')
            p.wait_for_timeout(1840)
            t.close()
            shot('lights')
            assert stage()=='boards'
            tap('Back to the upper lane')
            room_ready('street')
            go('lampBend')
            go(dialog='.pip-work')
            if mode!='smoke':
                tap('Step back')
                for _ in range(3):t.move_stick((500,312))
                x,y=walk['read_hero'](p)
                assert 570<=x<599,('Unrepaired edge',x,y)
                shot('flood')
                go(dialog='.pip-work')
            tap('28');tap('18')
            tap('Lay 7 feet');tap('Lay 9 feet')
            tap('Lift planks')
            for n in (6,5,7):tap('Lay '+str(n)+' feet')
            t.close()
            load('lampBend')
            shot('bridge')
            win('toad')
            if mode!='smoke':
                obj.tap()
                for frame in range(3):
                    p.wait_for_timeout(225)
                    shot('cross-'+str(frame))
                room_ready('lampHouse')
            else:go('lampHouse')
            shot('room')
            for name in ['tools','drawer']:
                go(speech=True)
                load('lampHouse')
            go(dialog='.pip-ledger')
            tap('Turn the page')
            shot('ledger')
            tap('Keep the page')
            tap('Back to the ferry steps')
            room_ready('lampBend')
            shot('door')
            go('lampHouse')
            win('thief')
            expect(p.locator('[data-beat=released]')).to_be_visible()
            p.wait_for_timeout(1740)
            shot('freed')
            if width==393 and mode!='smoke':
                p.wait_for_timeout(3100)
                assert p.locator('.pip-painting .pip-picture').evaluate('i=>getComputedStyle(i).opacity')=='0'
                shot('afterglow')
            load('lampHouse')
            go('lampBend')
            go('street')
            go('orenHome')
            go(dialog='[data-beat=remembered]')
            p.wait_for_timeout(1850)
            shot('remembered')
            load('orenHome')
            p.wait_for_timeout(750)
            shot('reunited')
            p.locator('[data-place=oren]').tap()
            expect(t.speech).to_contain_text('Pip! Come sit by the fire.')
            t.close()
            go('street')
            go(speech=True)
            tap('Listen')
            shot('sella')
            t.close()
            load('street')
            assert stage()=='sounding'
            # Follow the fork to the actual plate. Resume ordinary encounters
            # if one interrupts the return to the public well.
            obj.tap()
            for i in range(120):
                if scene.get_attribute('data-room')=='well':break
                if combat.is_visible():tap('Step back')
                p.wait_for_timeout(150)
            room_ready('well')
            go('depth')
            go(speech=True)
            expect(t.speech).to_contain_text('below the Third Arch')
            shot('sounding')
            t.close()
            load('depth')
            assert stage()=='finished'
            tap('Journal')
            p.wait_for_timeout(300)
            shot('journal')
            tap('Bakery');tap('Skip');tap('Close journal')
            final=t.state()
            for key in ('xp','silver','gold','inventory','shopEquip','shopOwned','hp'):
                assert before.get(key)==final.get(key),key
            # Other outdoor Shades can snuff previously untouched lamps in this
            # district. Verify every existing receipt, and allow only real outages.
            lamps=final['story']['outdoorLamps']
            prior=before['story']['outdoorLamps']
            print('Street lamps',prior,'->',lamps,flush=True)
            assert all(lamps.get(k)==v for k,v in prior.items())
            assert all(k.startswith('east-') and lamps[k]=='out' for k in lamps.keys()-prior.keys())
            for key in ('girlTrail','compassMemoryTaken','eastNera','eastHouses','eastSunriseFreed','eastWaterRestored'):
                assert before['story'].get(key)==final['story'].get(key),key
            assert not t.errors,t.errors
            print('PASS',mode,width,base,final['story']['pipNight'],flush=True)
        except Exception:
            shot('failure')
            print(p.url,p.locator('body').inner_text()[:1200],t.errors,flush=True)
            raise


if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('width',type=int,choices=(393,320))
    a.add_argument('mode',choices=('legacy','fresh','smoke'))
    args=a.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        url=os.environ.get('WM_NIGHT_BASE')
        if url and os.getenv('HTTPS_PROXY'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']})
        b=pw.chromium.launch(**opts)
        play(b,url or f'http://127.0.0.1:{server.server_port}',args.width,args.mode)
        b.close()
