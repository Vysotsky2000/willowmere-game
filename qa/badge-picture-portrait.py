"""A dedicated earned badge keeps its real illustration and existing save state."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SAVE='math-quest-willowmere-v3'
PICTURE='/badges/west-trail-rider.svg'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def copyfile(self,source,out):
        try: super().copyfile(source,out)
        except (BrokenPipeError,ConnectionResetError): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    base=os.getenv('WM_BADGE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width,height in ((320,680),(393,852)):
        ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,reduced_motion='reduce')
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        seed={'started':True,'xp':23,'horrorQuiet':True,'inventory':{'riverPerch':True},
              'story':{'westHerd':{'started':True,'trained':True,'home':['bracken','ripple','ember']}}}
        page.add_init_script(f"""if(!sessionStorage.badgeQaSeed){{
          sessionStorage.badgeQaSeed='1';localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{SAVE}',{json.dumps(json.dumps(seed))});}}""")
        def open_book():
            page.locator('#character').tap(timeout=20000)
            page.locator('[data-sheet-action="show-badge-book"]').tap()
            expect(page.get_by_role('heading',name='Badge Book')).to_be_visible()
        def picture_in(parent):
            picture=parent.locator(f'img.badge-study-image[src="{PICTURE}"]')
            expect(picture).to_be_visible()
            expect(picture).to_have_js_property('complete',True)
            assert picture.evaluate('img=>img.naturalWidth')>0
            assert picture.evaluate('img=>getComputedStyle(img).backgroundImage')=='none'
        page.goto(base+'/village-2d/?qa=trail-medal-'+str(width),wait_until='domcontentloaded')
        hero=page.locator('#character')
        expect(hero).to_have_text('✦ Lv 1 · New badge')
        expect(hero).to_have_attribute('aria-label', 'View character level and skills, new badge available')
        assert hero.bounding_box()['height'] >= 44
        if target:=os.getenv('WM_BADGE_SHOTS'):
            page.screenshot(path=Path(target)/f'new-badge-hud-{width}.png')
        open_book()
        reveal=page.locator('.badge-reveal');row=page.locator('[data-badge-id="west-trail-rider"]')
        picture_in(reveal);picture_in(row)
        if target:=os.getenv('WM_BADGE_SHOTS'):
            page.screenshot(path=Path(target)/f'trail-medal-{width}.png')
        reveal.get_by_role('button',name='Keep exploring').tap()
        expect(reveal).to_have_count(0)
        expect(hero).to_have_text('✦ Lv 1')
        row.get_by_role('button',name='Pin as favorite').tap()
        expect(page.get_by_label('Favorite badge: West Trail Rider')).to_be_visible()
        page.reload(wait_until='domcontentloaded')
        expect(hero).to_have_text('✦ Lv 1')
        expect(hero).to_have_attribute('aria-label', 'View character level and skills')
        open_book();expect(reveal).to_have_count(0);picture_in(row)
        expect(page.get_by_label('Favorite badge: West Trail Rider')).to_be_visible()
        state=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',SAVE)
        assert state['xp']==23 and state['inventory']['riverPerch'] and state['westTrailRiderBadge']=={'seen':True,'pinned':True}
        assert not errors,errors
        print(f'PASS {width}: new badge shows actual horse medal, not a misplaced atlas tile; pin and reveal survive reload.',flush=True)
        ctx.close()
    browser.close()
