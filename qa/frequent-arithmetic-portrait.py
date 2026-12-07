"""Use the real Map and roads to reach arithmetic in Willowmere."""
import os, json, re
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
def value(text):
    a,b=map(int,re.findall(r'\d+',text))
    if '×' in text:return a*b
    if '−' in text:return a-b
    if '+' in text:return a+b
    if '÷' in text:return a//b
    raise AssertionError(text)
def arithmetic(page):
    p=page.locator('#combat-question .question')
    expect(p).to_be_visible(timeout=18000)
    v=value(p.inner_text())
    button=page.locator(f'[data-combat-answer="{v}"]:enabled')
    expect(button).to_be_in_viewport()
    assert button.bounding_box()['height']>=44
    button.tap()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=pw.chromium.launch(**opts)
    base=os.getenv('WM_FREQUENT_MATH_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        for case in ('fresh','old','road','testing'):
            with b.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,reduced_motion='reduce') as ctx:
                page=ctx.new_page()
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('response',lambda r:os._exit(49) if r.status==429 else None)
                seed=dict(started=True,className='Fighter',horrorQuiet=True,level=1,hp=7,maxHp=7,
                          story=dict(firstNightWarningSeen=True),villagePosition=dict(x=787,y=544,face='left'))
                if case!='fresh':
                    seed.update(roamWins=6,weapon=1)
                    seed['story'].update(healerRescued=True,firstBattleLootClaimed=True)
                page.add_init_script(f"""if(!sessionStorage.frequencies){{sessionStorage.frequencies=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}
                if(location.pathname==='/village-2d/'){{const random=Math.random;Math.random=()=>{{
                    const stack=new Error().stack||'';if(stack.includes('encounterFoe'))return .05;
                    if(stack.includes('nextDistance'))return .01;return random();}};}}""")
                entry=base+'/village-2d/'+('?qa=1' if case=='testing' else '')
                page.goto(entry,wait_until='domcontentloaded')
                world=page.locator('#world')
                expect(world).to_have_attribute('data-hero',re.compile(r'\d+,\d+'),timeout=35000)
                if case=='road':
                    expect(world).to_have_attribute('data-encounter-zone','true')
                    page.keyboard.down('ArrowLeft')
                    try:page.wait_for_url('**/combat/**',timeout=6500)
                    finally:page.keyboard.up('ArrowLeft')
                    arithmetic(page)
                else:
                    page.locator('#village-map').tap()
                    start=page.get_by_role('button',name='Battle now',exact=True)
                    if case=='testing':
                        expect(start).to_have_count(0)
                        page.locator('#sheet-close').tap()
                        page.keyboard.down('ArrowLeft')
                        page.wait_for_timeout(1900)
                        page.keyboard.up('ArrowLeft')
                        expect(page).to_have_url(entry)
                    else:
                        expect(start).to_be_in_viewport()
                        start.tap()
                        page.wait_for_url('**/combat/**',timeout=15000)
                        if case=='old':arithmetic(page)
                        else:
                            win=page.get_by_role('button',name='Continue the adventure')
                            for _ in range(18):
                                answer=page.locator('[data-combat-answer]:enabled').first
                                win.or_(answer).first.wait_for(timeout=14000)
                                if win.is_visible():break
                                arithmetic(page)
                            else:raise AssertionError('Failed to finish first battle')
                            save=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
                            assert save['story']['healerRescueLetter'] and save['inventory']['healerCottageMap'] and not save['inventory'].get('lockpickTools')
                            win.tap()
                            page.wait_for_url('**/village-2d/',timeout=15000)
                assert not errors,errors
                print(f'PASS {w} {case}',flush=True)
    b.close()
