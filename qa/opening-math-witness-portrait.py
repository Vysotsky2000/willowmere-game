"""Follow the live opening by touch on a disposable hero; verify the Witness timeline."""
import json,os,re,runpy,time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
battle=runpy.run_path(str(ROOT/'qa/memory-trail-portrait.py'))['finish_fight']
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def pos(page):
    return tuple(map(float,page.locator('#world').get_attribute('data-hero').split(',')))

def save(page):
    return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)

def walk_tap(page,x,y):
    # With the still camera centered on the actor at these map coordinates,
    # tap the painted lane, not a QA movement hook.
    cx,cy=page.viewport_size['width']//2,page.viewport_size['height']//2
    page.touchscreen.tap(round(cx+x),round(cy+y))

def wait_world(page):
    expect(page.locator('#world')).to_have_attribute('data-hero',re.compile(r'\d+,\d+'),timeout=30000)
    expect(page.locator('#village-map')).to_be_enabled(timeout=30000)

def boot(page,base,fixture=None):
    if fixture:
        page.add_init_script(f"""if(!sessionStorage.openingWitnessFixture){{
         sessionStorage.openingWitnessFixture='1';localStorage.setItem('willowmere-selected-character-v1','1');
         localStorage.setItem('{KEY}',{json.dumps(json.dumps(fixture))});
        }}""")
    # Keep the actual fights/ticket/loot/training path natural. Fix only which
    # standard enemy the lane draws, to avoid dice-dependent test defeats.
    page.add_init_script("""if(location.pathname==='/village-2d/'){
       const original=Math.random;Math.random=()=>new Error().stack.includes('encounterFoe')?.01:original();
    }""")
    page.goto(base+'/village-2d/',wait_until='domcontentloaded')
    if not fixture:
        expect(page.get_by_role('heading',name='Your characters')).to_be_visible(timeout=30000)
        card=page.locator('[data-save-card="1"]')
        card.get_by_role('textbox').fill('Opening test')
        card.get_by_role('button',name='Create and play').tap()
        page.wait_for_function('window.WillowmereProfiles?.selectedExplicitly()')
    wait_world(page)

def pace_case(context,base,w,n,tavern,expected):
    page=context.new_page()
    seed={'started':True,'className':'Fighter','hp':8,'maxHp':8,'level':4,
          'winCount':6,'roamWins':6,'story':{
              'firstNightWarningSeen':True,'nightWitnessVisits':n,'tavernQuestComplete':tavern},
          'villagePosition':{'x':787,'y':544,'face':'down'}}
    boot(page,base,seed)
    road=page.locator('#night-witness-road')
    # Reload restores prior appearances. Route loops along the now quiet
    # starting lane without battle or touching a progression shortcut.
    for _ in range(24):
        x,y=pos(page)
        if x>855: walk_tap(page,-155,-15)
        elif x<755: walk_tap(page,168,10)
        elif _%2: walk_tap(page,-145,20)
        else: walk_tap(page,155,15)
        page.wait_for_timeout(1450)
        if road.is_visible(): break
        if '/combat/' in page.url: win_battle(page);wait_world(page)
    expect(road).to_be_visible(timeout=5000)
    expect(road).to_have_attribute('data-witness-pace',expected)
    assert save(page)['story']['nightWitnessVisits']==min(4,n+1)
    if n==0:
        for i in range(6):
            correct=road.get_by_role('button',name=re.compile(r'^Shadow number (7|14|21|28|35|42|49|56|63)$')).first
            expect(correct).to_be_in_viewport()
            correct.tap()
        expect(road).to_be_hidden()
        page.reload(wait_until='domcontentloaded');wait_world(page)
        assert save(page)['story']['nightWitnessVisits']==1
    print(f'PASS {w}: appearance {n+1}, tavern={tavern}, pace={expected}',flush=True)


def win_battle(page):
    try:
        battle(page)
    except AssertionError:
        # Continue can hand off to a pending level instead of navigating
        # immediately. Finish its real attribute/skill choices by touch.
        if 'villageLevel=1' not in page.url:
            raise
        for _ in range(8):
            if '/village-2d/' in page.url:return
            choice=page.locator('[data-training-choice]:visible').first
            if choice.is_visible(): choice.tap()
            page.wait_for_timeout(650)
        page.wait_for_url('**/village-2d/**',timeout=12000)

def opening(context,base,w,starter_only=False):
    page=context.new_page();failures=[];page.on('pageerror',lambda e:failures.append(str(e)))
    boot(page,base)
    start=pos(page)
    assert (747<=start[0]<=807),start
    page.wait_for_timeout(650)
    assert '/village-2d/' in page.url
    # A short tap on the visible road, not a menu or a battle link.
    started=time.monotonic()
    walk_tap(page,32,-14)
    page.wait_for_url('**/combat/?villageEncounter=rat**',timeout=8000)
    print(f'{w}: opening walk reached one rat in {time.monotonic()-started:.2f}s',flush=True)
    expect(page.locator('#combat-question .question')).to_have_text('6 × 3 = ?')
    expect(page.locator('#enemy-name')).to_have_text('RAT')
    page.locator('[data-combat-answer="18"]:visible').tap()
    letter=page.get_by_role('article',name='Letter from Alden')
    expect(letter).to_be_visible()
    expect(letter).to_contain_text('The sun never rose.')
    expect(letter).to_contain_text('Alden’s cottage')
    page.wait_for_function("document.querySelector('.alden-letter-chart img')?.naturalWidth > 0")
    if folder:=os.getenv('WM_LETTER_SHOTS'):
        Path(folder).mkdir(parents=True,exist_ok=True)
        page.screenshot(path=Path(folder)/f'alden-letter-{w}.png')
    page.get_by_role('button',name='Continue the adventure',exact=True).tap()
    page.wait_for_url('**/village-2d/**');wait_world(page)
    first=save(page)
    assert first['winCount']==1 and first['inventory']['healerCottageMap'] and not first['inventory'].get('lockpickTools')
    assert first['story']['healerRescueLetter']
    assert not first['story'].get('nightWitnessVisits')
    expect(page.locator('#night-witness-road')).to_be_hidden()
    if starter_only:
        page.reload(wait_until='domcontentloaded');wait_world(page)
        assert save(page)['winCount']==1 and save(page)['story']['healerRescueLetter']
        print(f'PASS {w}: one answer defeats the rat; Alden’s illustrated letter and map persist before lockpicks',flush=True)
        return
    page.reload(wait_until='domcontentloaded');wait_world(page)
    page.locator('#village-map').tap()
    page.get_by_role('button',name='Read Alden’s letter',exact=True).tap()
    expect(page.get_by_role('article',name='Letter from Alden')).to_be_visible()
    page.get_by_role('button',name='Open Village Map',exact=True).tap()
    expect(page.get_by_label('Current objective')).to_contain_text('Win one more battle')
    page.get_by_role('button',name='Battle now',exact=True).tap()
    page.wait_for_url('**/combat/**',timeout=15000)
    assert 'villageEncounter=rat' not in page.url, 'starter rat repeated after a win'
    for count in range(2,7):
        win_battle(page);wait_world(page)
        state=save(page)
        print(f'{w}: saved victory {count}',flush=True)
        assert state['winCount']==count,(count,state['winCount'])
        assert state['inventory']['lockpickTools'] and state['story']['healerRescueLetter']
        assert not state['story'].get('nightWitnessVisits')
        expect(page.locator('#night-witness-road')).to_be_hidden()
        expect(page.locator('.wm-scare:visible')).to_have_count(0)
        if count<6:
            page.locator('#village-map').tap()
            page.get_by_role('button',name='Battle now',exact=True).tap()
            page.wait_for_url('**/combat/**',timeout=15000)
    assert not failures,failures
    print(f'PASS {w}: played six real battles; none were preceded by the Witness',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'))
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        url=os.getenv('WM_OPENING_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        cases={'opening':None,'starter':None,'first':(0,False,'learning'),'third':(2,True,'learning'),
               'before-tavern':(3,False,'gentle'),'after-tavern':(3,True,'normal')}
        for w,h in ((393,852),(320,680)):
            if os.getenv('WM_WIDTH') and int(os.environ['WM_WIDTH'])!=w: continue
            for name,args in cases.items():
                if os.getenv('WM_CASE') and os.environ['WM_CASE']!=name: continue
                if name=='starter' and os.getenv('WM_CASE')!='starter':continue
                with browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce') as context:
                    context.set_default_timeout(16000)
                    if args: pace_case(context,url,w,*args)
                    else: opening(context,url,w,starter_only=name=='starter')
        browser.close()
