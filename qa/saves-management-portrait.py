"""Use the actual Saves panel with disposable characters at both phone sizes."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
SELECT='willowmere-selected-character-v1'
NAMES='willowmere-character-names-v1'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_SAVES_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        ctx=browser.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce')
        p=ctx.new_page()
        errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        legacy=dict(started=True,level=3,xp=219,hp=4,maxHp=4,gold=44,className='Fighter')
        seed={KEY:json.dumps(legacy),SELECT:'1',NAMES:json.dumps({'1':'Legacy Rowan','2':'Second Ash','3':'Third Fern'}),
              KEY+'-slot-2':json.dumps({**legacy,'gold':32}),KEY+'-slot-3':json.dumps({**legacy,'gold':33}),
              KEY+'-slot-2-west-trail-v1':'keep',KEY+'-slot-4-west-trail-v1':'remove'}
        p.add_init_script(f"""if(!sessionStorage.wmSeed){{
          sessionStorage.wmSeed=1;
          for(const [k,v] of Object.entries({json.dumps(seed)}))localStorage.setItem(k,v);
        }}""")
        p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=50000)
        saves=p.get_by_role('button',name='Choose saved character')
        title=p.get_by_role('heading',name='Your characters',exact=True)
        def ctl(text):
            return p.get_by_role('button',name=text,exact=True)
        def card(slot):
            return p.locator('.save-card').filter(has=p.get_by_role('heading',name=re.compile(r'^Slot '+str(slot)+r'(?:$| )')))
        def value(k): return p.evaluate('key=>localStorage.getItem(key)',k)
        def view():
            saves.tap();expect(title).to_be_visible()
        def reload_character(slot):
            p.wait_for_function('n=>window.WillowmereProfiles?.activeSlot()===n',arg=slot,timeout=30000)
            expect(p.locator('#world')).to_be_visible(timeout=25000)
            expect(title).to_be_hidden(timeout=25000)
        def create(slot,name):
            c=card(slot)
            c.locator('[data-new-name]').fill(name)
            c.get_by_role('button',name='Create and play').tap()
            reload_character(slot)
        view()
        expect(card(4)).to_contain_text('Empty')
        first=card(1)
        delete=ctl('Delete save in slot 1')
        expect(delete).to_be_in_viewport()
        assert delete.bounding_box()['y'] < first.locator('input').bounding_box()['y']
        assert first.get_by_role('button',name='Continue').bounding_box()['y']==delete.bounding_box()['y']
        create(4,'Fourth Alder')
        view()
        expect(card(4)).to_contain_text('Fourth Alder')
        expect(card(5)).to_contain_text('Empty')
        old_key=p.evaluate('()=>WillowmereProfiles.saveKey()')
        ctl('Delete save in slot 4').tap()
        expect(p.get_by_role('heading',name='Delete this save?')).to_be_visible()
        expect(p.get_by_text('Fourth Alder',exact=True)).to_be_visible()
        expect(ctl('Keep save')).to_be_focused()
        for b in (ctl('Keep save'),ctl('Permanently delete')):
            assert b.bounding_box()['height']>=44
        if folder:=os.getenv('WM_SAVES_SHOTS'):
            p.screenshot(path=Path(folder)/f'{w}-confirm.png')
        before=value(old_key)
        p.keyboard.press('Escape')
        expect(title).to_be_visible()
        assert value(old_key)==before
        expect(ctl('Delete save in slot 4')).to_be_focused()
        expect(ctl('Delete save in slot 4')).to_be_in_viewport()
        ctl('Delete save in slot 4').tap()
        ctl('Keep save').tap()
        assert value(old_key)==before
        expect(ctl('Delete save in slot 4')).to_be_focused()
        expect(ctl('Delete save in slot 4')).to_be_in_viewport()
        expect(card(5)).to_be_visible()
        ctl('Delete save in slot 4').tap()
        ctl('Permanently delete').tap()
        expect(title).to_be_visible(timeout=35000)
        expect(card(4)).to_contain_text('Empty')
        assert value(old_key) is None and value(old_key+'-west-trail-v1') is None
        assert value(KEY+'-slot-2-west-trail-v1')=='keep'
        assert json.loads(value(KEY))['xp']==219
        assert value(KEY+'-slot-2')==seed[KEY+'-slot-2']
        p.evaluate("([key,data])=>localStorage.setItem(key,data)",[old_key,before])
        p.reload(wait_until='domcontentloaded',timeout=50000)
        expect(card(4)).to_contain_text('Empty')
        create(4,'Fresh Oak')
        p.reload(wait_until='domcontentloaded',timeout=50000)
        reload_character(4)
        assert p.evaluate('()=>WillowmereProfiles.saveKey()')!=old_key
        assert p.evaluate('()=>WillowmereProfiles.readSlot(4).xp')==0
        # A real same-origin room must use the generated key, not the legacy hero key.
        p.evaluate('''()=>{const k=WillowmereProfiles.saveKey(),s=WillowmereProfiles.readSlot(4);
            s.story.healerDoorOpen=true;localStorage.setItem(k,JSON.stringify(s));}''')
        p.goto(base+'/healer/',wait_until='domcontentloaded',timeout=50000)
        expect(p).to_have_url(re.compile(r'/healer/'))
        assert p.evaluate('()=>WillowmereProfiles.activeSlot()')==4
        assert p.evaluate('()=>WillowmereProfiles.displayName(4)')=='Fresh Oak'
        assert json.loads(value(KEY))['gold']==44
        assert not errors,errors
        print(f'PASS {w}: fourth and fifth slots, cancel, isolated active deletion, stale write, fresh reuse and room transition',flush=True)
        ctx.close()
    browser.close()
