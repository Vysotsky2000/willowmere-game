"""Full ordinary touch journey through the new workshop search. Never uses player saves."""
import json
import os
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def run(browser, base, w, h):
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
    page=ctx.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    seed={'started':True,'story':{k:True for k in ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete')},'inventory':{'gardenRoot':True},'gold':17,'xp':14}
    if w==320:
        seed['story'].update(alchemistWorkshopComplete=True,gardenRootsComplete=True)
        seed['inventory']['gardenSurveySketch']=True
    page.add_init_script(f"""if(!sessionStorage.alchemistSeed){{
        sessionStorage.alchemistSeed=1;
        localStorage.setItem('willowmere-selected-character-v1','1');
        localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
    }}""")
    def b(label): return page.get_by_role('button',name=label,exact=True)
    def touch(label):
        btn=b(label); expect(btn).to_be_visible(timeout=20000)
        box=btn.bounding_box(); assert box and box['height']>=43 and box['x']>=-1 and box['x']+box['width']<=w+1,(label,box,w)
        btn.tap()
    def save(): return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    def screen(name):
        if out:=os.getenv('WM_ALCHEMIST_SEARCH_SCREEN'):
            page.evaluate('Promise.all([...document.querySelectorAll("#mechanism img")].map(img=>img.decode().catch(()=>{})))')
            page.screenshot(path=f'{out}/{w}-{name}.png')
    def walk(label):
        button=b(label)
        if not button.is_visible(): touch('Walk there')
        touch(label)
    def next_task(): touch('Continue exploring')
    def open_room(room):
        search_label='Find the alchemist'
        touch(search_label)
        touch('Walk to the '+room+' door')
        touch('Climb to the attic' if room=='attic' else 'Go down to the cellar')
        expect(page.locator('#room-name')).to_contain_text(room,timeout=20000)
        page.wait_for_function("document.querySelector('#scene').dataset.hero")
        expect(page.locator('.wm-joystick')).to_be_visible();screen(room+'-floor')
    def attic():
        open_room('attic'); walk('Crate ledger'); screen('attic');
        touch('38');touch('43');touch('Set')
        expect(page.locator('#feedback')).to_contain_text('add to 83')
        assert save()['story']['alchemistSearch']['clues']==0 or w==320
        touch('Clear');touch('45');touch('38');touch('Set');next_task()
        # The battle needs 3 hits, and a wrong attempt gives measured feedback.
        walk('Ink Moth'); screen('moth')
        touch('35');expect(page.locator('#feedback')).to_contain_text('pushes back')
        for n in ['42','56','63']:touch(n)
        expect(page.get_by_role('heading',name='The Ink Moth flees')).to_be_visible();next_task()
        walk('Roof shutters')
        for s in ['6 × 7','5 × 9','8 × 7','Set']:touch(s)
        next_task()
        walk('Star lens');touch('Next value for dial 1');touch('Next value for dial 1');touch('Set')
        expect(page.get_by_text('He marked a room behind the basement wall.')).to_be_visible()
        next_task();touch('Back to workshop')
    def cellar():
        open_room('cellar');walk('Water valves');screen('cellar');touch('28 L')
        for i in range(1,4):touch(f'Pipe {i} empty')
        touch('Set');next_task()
        walk('Valve Gnawer');screen('gnawer')
        for i in ['56','40','39']:touch(i)
        next_task();walk('Lock drums')
        for i in ['Dial 1: 35','Dial 2: 8','Set']:touch(i)
        next_task();walk('Sluice door')
        for i in ['12','6','18','Set']:touch(i)
        next_task()
    # URL cannot bypass the door or initialize a search in any save.
    page.goto(base+'/alchemist-workshop/search.html?room=refuge')
    expect(page).to_have_url(base+'/alchemist-workshop/')
    expect(b('Search for the alchemist')).to_be_visible(timeout=20000)
    touch('Search for the alchemist');touch('Start the search')
    expect(page.get_by_text('Choose either room first.',exact=False)).to_be_visible()
    touch('Keep exploring')
    if w==320:
        cellar();expect(b('Enter hidden refuge')).to_be_hidden()
        touch('Back to workshop');attic();open_room('cellar')
    else:
        attic();cellar()
    # Leave and reload mid-story to exercise storage, location and gated exits.
    page.reload()
    expect(page.locator('#objective')).to_contain_text('sluice door',timeout=15000)
    if not b('Enter hidden refuge').is_visible():touch('Walk there')
    touch('Enter hidden refuge');expect(page.locator('#room-name')).to_have_text('Hidden refuge')
    page.wait_for_function("document.querySelector('#scene').dataset.hero");screen('refuge-floor')
    walk('Call to him');screen('refuge-vials')
    for i in ['44','39','35']:touch(i)
    expect(page.get_by_role('heading',name='He runs',exact=True)).to_be_visible();next_task()
    walk('Follow him');screen('refuge-chain')
    touch('Dial 1: 48');touch('Set')
    expect(page.get_by_role('heading',name='He runs again')).to_be_visible();next_task()
    walk('Ring Ilya’s bell')
    expect(page.locator('#instruction')).to_contain_text('Ilya’s bell rings')
    screen('alchemist');touch('Help him out');expect(page.get_by_role('heading',name='The alchemist is safe')).to_be_visible();next_task()
    result=save()
    assert result['gold']==25 and result['xp']==26
    assert result['story']['alchemistSearch']['rescued'] is True
    assert result['story']['alchemistSearch']['clues']==1023
    assert result['inventory']==seed['inventory']
    assert all(result['story'].get(k)==v for k,v in seed['story'].items())
    page.reload();expect(page.locator('#objective')).to_have_text('The alchemist is safe.')
    assert save()==result and not errors,errors
    ctx.close()
    print(f'PASS: {w}×{h} workshop search, both wings, all ten encounters, retreat twice, rescue, and save/award isolation.',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=os.getenv('WM_ALCHEMIST_SEARCH_URL',f'http://127.0.0.1:{server.server_port}').rstrip('/')
    opts={'executable_path':os.getenv('WM_CHROME')}
    if trust:=os.getenv('WM_TRUST_HOME'):opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opts)
    for w,h in ((393,852),(320,680)):run(browser,base,w,h)
    browser.close()
