"""A previously completed destination survives fights, reload, and arrival."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
RETURN = 'willowmere-2d-encounter-return'
RESULT = 'willowmere-2d-encounter-result'
SEED = {'started':True,'className':'Fighter','hp':12,'maxHp':12,'weapon':2,'xp':20,'level':2,
        'horrorQuiet':True,'inventory':{'riverPerch':True,'riverPerchCount':1},
        'story':{'healerRescued':True,'tavernDoorOpen':True,'tavernVisited':True,'tavernRatScoutsDefeated':True,
                 'tavernRatsCleared':True,'tavernClueRead':True,'tavernShadeCleared':True,
                 'tavernQuestComplete':True,'firstNightWarningSeen':True},
        'villagePosition':{'x':1301,'y':574,'face':'up'},'tavernPosition':{'x':646,'y':515}}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def new_hero(browser, width, height, fixture=''):
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = context.new_page()
    page.add_init_script(f"""if(!sessionStorage.wmResumeFixture){{
      sessionStorage.wmResumeFixture=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(SEED))});
      {fixture}
    }}""")
    return context, page


def win_encounter(page):
    end = button(page, 'Continue the adventure')
    question = page.locator('#combat-question .question')
    for _ in range(14):
        question.or_(end).first.wait_for()
        if end.is_visible():
            end.tap()
            for _ in range(5):
                outcome = page.wait_for_function(
                    "()=>location.pathname==='/village-2d/'?'village':"
                    "document.querySelector('[data-training-choice]')?'level':false"
                ).json_value()
                if outcome == 'village':
                    return
                page.locator('[data-training-choice]').first.tap()
            raise AssertionError('Could not return after level-up training')
        text = question.inner_text()
        numbers=list(map(int,re.findall(r'\d+',text)))
        a,b=numbers[:2]
        if '?' in text.split('=')[0] and '×' in text:
            value=b//a
        elif len(numbers)==3:
            value=a*b+(-numbers[2] if '−' in text else numbers[2])
        else:
            value=a-b if '−' in text else a+b if '+' in text else a//b if '÷' in text else a*b
        previous = question.element_handle()
        button(page, str(value)).tap()
        page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')", arg=previous)
    raise AssertionError('The road encounter did not finish')



def play(browser, base, width, height):
    ctx,p=new_hero(browser,width,height)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:os._exit(49) if r.status==429 else None)
    if os.getenv('WM_REVISIT_FIRST_FIGHT')=='1':
        # Speed up only the initial ambush in this disposable local browser.
        def first_fight(route):
            source=(ROOT/'village-2d'/'encounter-pacing.js').read_text()
            route.fulfill(content_type='application/javascript',body=source+'''
              if(!sessionStorage.wmRevisitFirstFight){
                sessionStorage.wmRevisitFirstFight=1;
                const pacing=window.WillowmereEncounterPacing;
                window.WillowmereEncounterPacing={...pacing,nextDistance:()=>140};
              }
            ''')
        p.route('**/village-2d/encounter-pacing.js*',first_fight)
    p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
    p.locator('#village-map').tap(timeout=45000)
    p.locator('[data-map-row=tavern]').tap()
    button(p,'Follow road to Lantern Tavern').tap()
    resume=button(p,'Resume to Lantern Tavern')
    encounters=0
    for _ in range(10):
        result=p.wait_for_function('''()=>{
            if(location.pathname==='/combat/')return 'battle';
            const w=document.querySelector('#world')?.dataset;
            const p=w?.hero?.split(',').map(Number);
            return w?.route==='0'&&p&&Math.hypot(p[0]-557,p[1]-308)<25?'door':false;
        }''',timeout=50000).json_value()
        if result=='door':break
        encounters+=1
        win_encounter(p)
        expect(resume).to_be_in_viewport(timeout=30000)
        if encounters==1:
            p.reload(wait_until='domcontentloaded',timeout=65000)
            expect(resume).to_be_in_viewport(timeout=30000)
        expect(p.locator('#message')).to_have_text('Road to Lantern Tavern paused.')
        assert min(resume.bounding_box()['width'],resume.bounding_box()['height'])>=44
        resume.tap()
        expect(resume).to_be_hidden()
    else:
        raise AssertionError('Tavern not reached')
    assert encounters>0
    expect(p.locator('#message')).to_have_text('Tap Enter.')
    p.reload(wait_until='domcontentloaded',timeout=65000)
    expect(p.locator('#interact')).to_be_visible(timeout=45000)
    p.locator('#interact').tap()
    expect(p).to_have_url(re.compile('/tavern/'),timeout=20000)
    expect(p.locator('#interact')).to_have_text('Speak to Mara',timeout=35000)
    p.locator('#interact').tap()
    button(p,'Mara’s counter').tap()
    p.locator('#mara-counter [data-do=tab-Sell]').tap()
    expect(p.locator('#mara-counter [data-do=sell-riverPerch]')).to_contain_text('1 in your bag')
    assert not errors,errors
    ctx.close()
    print(f'PASS {width}×{height}: {encounters} real road wins, reload, Resume, tavern arrival reloaded, catch offered to Mara.',flush=True)


def guard(browser,base,label,fixture):
    ctx,p=new_hero(browser,320,680,fixture)
    p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
    expect(p.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'[0-9]+'),timeout=45000)
    resume=p.locator('#resume-stable-road')
    if label=='voluntary walk':
        expect(resume).to_be_visible()
        p.keyboard.press('ArrowUp')
        expect(resume).to_be_hidden()
        p.reload(wait_until='domcontentloaded',timeout=65000)
        expect(p.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'[0-9]+'),timeout=45000)
    expect(resume).to_be_hidden()
    assert p.evaluate("sessionStorage.getItem('willowmere-paused-campaign-road')") is None
    ctx.close()
    print(f'PASS safeguard: {label}',flush=True)


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_REVISIT_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for width,height in ((393,852),(320,680)):
        if int(os.getenv('WM_REVISIT_WIDTH',width))==width:play(browser,base,width,height)
    if not os.getenv('WM_REVISIT_URL'):
        for label,owner,dest,age in (
            ('voluntary walk',KEY,'tavern',0),('different hero','wrong-slot','tavern',0),
            ('expired',KEY,'tavern',21*60000),('locked destination',KEY,'alchemistWorkshop',0),
        ):
            fixture=f'''sessionStorage.setItem('willowmere-paused-campaign-road', JSON.stringify({{
                save:{json.dumps(owner)},id:{json.dumps(dest)},at:Date.now()-{age},revisit:true
            }}));'''
            guard(browser,base,label,fixture)
    browser.close()
