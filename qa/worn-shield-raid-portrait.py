"""Exercise the shop raid through actual portrait controls on disposable saves."""
import json,os,re
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def check(browser,base,width,height,bow=False):
    c=browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,reduced_motion='reduce')
    p=c.new_page();errors=[];p.on('pageerror',lambda error:errors.append(str(error)))
    story=dict.fromkeys(('healerRescued','tavernQuestComplete','tavernRatsCleared','tavernRatScoutsDefeated','libraryQuestComplete','shopDoorOpen','torrenNightSeen'),True)
    if bow: story.pop('tavernRatScoutsDefeated');story.pop('tavernRatsCleared')
    if width==320 and not bow:story.update(outfitterQuest='active',outfitterStage=1)
    s={'started':True,'hp':1 if not bow else 4,'maxHp':4,'level':3,'xp':51,'gold':100,'armor':0,'weapon':0,
       'horrorQuiet':True,'story':story,'inventory':{'libraryRootMap':True},'villagePosition':{'x':602,'y':803,'face':'up'}}
    s['shopOwned']={'patched-boots':True}
    if bow:s['shopOwned']['shortbow']=True;s['shopEquip']={'weapon':'shortbow'}
    p.add_init_script(f"""if(!sessionStorage.raidSeed){{sessionStorage.raidSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});}}""")
    p.add_init_script("""if(location.pathname==='/shop/'){
      const observe=new MutationObserver(()=>{
        const guide=document.querySelector('#repair-guide'), objective=document.querySelector('#objective');
        if(!guide || !objective)return;
        if(!guide.textContent.trim())window.emptyGuideHidden=objective.hidden;
        observe.disconnect();
      });
      observe.observe(document,{subtree:true,childList:true});
    }""")
    p.goto(base+'/village-2d/',wait_until='domcontentloaded')
    expect(p.locator('#world')).to_have_attribute('data-hero','602,803',timeout=45000)
    p.locator('#interact').tap()
    expect(p).to_have_url(base+'/shop/')
    guide=p.locator('#repair-guide');bubble=p.locator('#forge-speech')
    expect(guide).to_have_text('Face the raiders');expect(p.locator('#trade')).to_be_hidden()
    expect(bubble).to_contain_text('Help! By the forge!',timeout=18000)
    if not bow:
        expect(bubble).to_contain_text('Rat King',timeout=18000)
        tail=bubble.locator('path'); before=tail.get_attribute('d');p.wait_for_timeout(300)
        assert before!=tail.get_attribute('d'),'mouth tail did not track motion'
        expect(bubble).to_contain_text('That twig’s your sword?',timeout=18000)
    def saved():return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
    def shot(tag):
        if d:=os.getenv('WM_WORN_RAID_SHOTS'):p.screenshot(path=Path(d)/f'{width}-{tag}.png')
    shot('taunt')
    def enter():
        expect(guide).to_have_text('Face the raiders')
        assert p.evaluate('window.emptyGuideHidden') is True, 'blank raid action exposed before setup'
        guide.tap();expect(p).to_have_url(re.compile(r'/combat/\?villageEncounter=forge-raiders'),timeout=25000)
        stage=p.locator('.forge-fight');expect(stage).to_be_visible(timeout=30000)
        p.wait_for_function("Array.from(document.querySelectorAll('.forge-fight img')).every(i=>i.naturalWidth>0)",timeout=20000)
        return stage
    stage=enter()
    wheel=p.locator('.forge-wheel')
    def choose(wrong=False,drag=False):
        a,b=map(int,re.findall(r'\d+',p.locator('.forge-fact strong').inner_text()))
        assert 10<=a<=99 and 1<=b<=9
        answer=a-b
        tiles=p.locator('.forge-choices button')
        assert all(0 < int(option) < a for option in tiles.all_inner_texts()), 'all teeth choices must be plausible'
        if 0 < a % 10 < b:
            expect(p.locator(f'[data-teeth="{a-a%10}"]')).to_be_visible()
        tile=(tiles.filter(has_not_text=re.compile('^'+str(answer)+'$')).first if wrong else p.locator(f'[data-teeth="{answer}"]'))
        box=tile.bounding_box()
        assert box['height']>=43 and box['width']>=43 and box['y']+box['height']<=height,(answer,box)
        if not drag:tile.tap();wheel.tap()
        else:
            target=wheel.bounding_box();sx,sy=box['x']+box['width']/2,box['y']+box['height']/2;tx,ty=target['x']+target['width']/2,target['y']+target['height']/2
            touch=c.new_cdp_session(p)
            touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':sx,'y':sy,'id':1}]})
            for i in range(1,17):
                t=i/16;touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':sx+(tx-sx)*t,'y':sy+(ty-sy)*t,'id':1}]})
            touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});touch.detach()
    if bow:
        p.get_by_role('button',name='Shoot Hook',exact=True).tap()
        p.wait_for_function("document.querySelector('.forge-fight').classList.contains('hook-gone')")
        assert not errors,errors
        print(f'PASS {width} bow can reach Hook behind the bench',flush=True);c.close();return
    expect(p.get_by_role('button',name='Shoot Hook',exact=True)).to_be_hidden()
    choose(wrong=True)
    expect(stage).to_have_attribute('data-effect','counter')
    p.get_by_role('button',name='Return to the shop and retry',exact=True).tap(timeout=12000)
    expect(p).to_have_url(base+'/shop/')
    assert saved()['lossCount']==1 and saved()['hp']==4 and not saved()['story'].get('forgeRescue')
    stage=enter()
    choose(wrong=True);expect(p.locator('.forge-line')).to_have_text('The wheel slipped. Try again.',timeout=10000)
    for idx in range(3):
        expect(stage).to_have_attribute('data-state','wheel',timeout=12000)
        choose(drag=(idx==0));expect(stage).to_have_attribute('data-effect','shield' if idx<2 else 'rack')
        if not idx:shot('shield')
        if idx==2:shot('rack')
        p.get_by_role('button',name='Strike Bristle' if idx<2 else 'Strike Hook',exact=True).tap(timeout=12000)
    p.get_by_role('button',name='Return to Torren',exact=True).tap(timeout=12000)
    expect(p).to_have_url(base+'/shop/')
    expect(p.locator('#trade')).to_be_hidden()
    assert saved()['story']['forgeRescue']=='ropes' and saved()['winCount']==1
    p.reload(wait_until='domcontentloaded')
    rope=p.get_by_role('button',name='Untie Torren’s ropes',exact=True)
    if not rope.is_visible():guide.tap()
    rope.tap(timeout=12000)
    expect(p.locator('#trade')).to_be_visible(timeout=10000)
    assert saved()['story']['forgeRescue']=='free' and saved()['winCount']==1
    p.locator('#trade').tap();expect(p.get_by_text('Secondhand arms and armour',exact=True)).to_be_visible()
    stone=p.locator('.gear').filter(has_text='Stone sword');stone.get_by_role('button',name=re.compile('Buy')).tap()
    assert saved()['shopOwned']['stone-sword']
    p.get_by_role('button',name=re.compile('Sell Patched boots')).tap()
    assert not saved()['shopOwned'].get('patched-boots') and saved()['gold']==47
    p.reload(wait_until='domcontentloaded')
    expect(p.locator('#trade')).to_be_visible(timeout=12000)
    assert saved()['story']['forgeRescue']=='free' and saved()['winCount']==1 and saved()['xp']==s['xp']
    if width==320:
        assert saved()['story']['outfitterStage']==1
        expect(guide).to_have_text('Inspect the old armour on the right.')
        guide.tap()
        expect(p.get_by_role('heading',name='Mend the chain shirt',exact=True)).to_be_visible(timeout=15000)
    assert not errors,errors
    print(f'PASS {width} village entry, taunts, defeat/retry, drag and tap, no-bow save, ropes, trade and reload',flush=True);c.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    opts=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    b=pw.chromium.launch(**opts);base=os.getenv('WM_WORN_RAID_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    check(b,base,393,852);check(b,base,320,680);check(b,base,393,852,bow=True)
    b.close()
