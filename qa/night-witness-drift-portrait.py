"""Drifting runes refresh once, then the Witness retaliates, with or without a shield."""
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
        page=context.new_page(); errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        shield=w==393
        owned={'cold-iron-sword':True,**({'wooden-shield':True} if shield else {})}
        equip={'weapon':'cold-iron-sword',**({'shield':'wooden-shield'} if shield else {})}
        seed={'started':True,'hp':24,'maxHp':24,'level':4,'xp':0,'weapon':2,'armor':0,
              'shopOwned':owned,'shopEquip':equip,'story':{}}
        page.add_init_script(f"""if(!sessionStorage.sliceDriftQA){{
            sessionStorage.sliceDriftQA=1;localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
        page.goto(base+'/combat/?villageEncounter=night-witness',wait_until='domcontentloaded',timeout=45000)
        field=page.locator('#witness-slash-field')
        expect(field.locator('button')).to_have_count(12,timeout=30000)
        expect(field).to_have_attribute('data-wave','1')
        marks=field.locator('button')
        start=marks.all_text_contents()
        # Check actual position, not simply the presence of a CSS animation declaration.
        before=marks.first.bounding_box()
        page.wait_for_timeout(660)
        after=marks.first.bounding_box()
        assert (abs(after['x']-before['x'])>.15 or abs(after['y']-before['y'])>.15)==shield,(before,after)
        hp=lambda:page.evaluate('MQ.s.hp')
        expect(field).to_have_class(re.compile('fading'),timeout=15000)
        expect(field).to_have_attribute('data-wave','2',timeout=6000)
        second=marks.all_text_contents()
        assert second!=start and not set(n for n in second if int(n)%6==0)&set(n for n in start if int(n)%6==0)
        assert hp()==24
        battle=page.locator('#battle')
        expect(field).to_have_class(re.compile('fading'),timeout=16000)
        expect(battle).to_have_class(re.compile('witness-threat'),timeout=8000)
        block=page.locator('.regular-shield')
        shots=os.getenv('WM_DRIFT_SHOTS')
        if shield:
            expect(block).to_be_visible(timeout=5000)
            a,b=map(int,re.findall(r'\d+',block.locator('p').inner_text()))
            assert 10<=a<=99 and 1<=b<=9 and a%10>=b
            assert 'remaining' in block.locator('[data-shield-clock]').inner_text()
            assert hp()==24
            if shots:page.screenshot(path=Path(shots)/f'witness-drift-block-{w}.png')
            block.locator(f'[data-shield-value="{a-b}"]').tap()
            expect(block).to_have_attribute('data-result','blocked')
            expect(field).to_have_attribute('data-wave','1',timeout=16000)
            assert hp()==24
        else:
            expect(block).to_have_count(0)
            page.wait_for_function('MQ.s.hp<24')
            assert hp()==22
            expect(field).to_have_attribute('data-wave','1',timeout=16000)
        if shots:page.screenshot(path=Path(shots)/f'witness-new-wave-{w}.png')
        # A first-wave wrong mark still commits exactly one scary retaliation.
        page.get_by_role('button',name='Tap instead',exact=True).tap()
        next(a for a in field.locator('button').all() if int(a.inner_text())%6).tap()
        expect(battle).to_have_class(re.compile('witness-threat'),timeout=4000)
        if shield:
            expect(block).to_be_visible(timeout=4000)
            a,b=map(int,re.findall(r'\d+',block.locator('p').inner_text()))
            block.locator(f'[data-shield-value]:not([data-shield-value="{a-b}"])').first.tap()
            page.wait_for_function('MQ.s.hp<24')
            assert hp()==22
        else:
            page.wait_for_function('MQ.s.hp<22')
            assert hp()==20
        assert not errors,errors
        print(f'PASS {w}×{h}: 12 marks, refresh before attack, visible counter, '+('regular shield block and miss' if shield else 'unshielded hit and reduced motion'),flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        url=os.getenv('WM_WITNESS_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,url,w,h)
        browser.close()
