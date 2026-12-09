"""Arm one existing save; use the real lane and check story flags stay intact."""
import json
import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
suite=runpy.run_path(str(ROOT/'qa/memory-trail-portrait.py'))
bell=suite['bell']
OTHER='math-quest-willowmere-v3'
HERO=OTHER+'-slot-2'
PENDING='willowmere-memory-surprise-v1:'+HERO
SETUP='/save-tools/memory-thief/'

def play(browser, base, w, h):
    with browser.new_context(viewport={'width': w, 'height': h},is_mobile=True,has_touch=True,
                             user_agent=bell['AGENT'],reduced_motion='reduce') as context:
        page=context.new_page();errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        old=suite['fresh']()
        old['story'].update(compassMemoryTaken=True,girlTrail={'alden':True,'torren':True},eastBakeryLit=True)
        old.update(xp=43,gold=21,hp=9,maxHp=13)
        old['villagePosition']={'x':303,'y':578,'face':'down'}
        old['eastVillagePosition']={'room':'street','x':490,'y':460}
        if w==320:
            old['story']['girlTrail']['roadSpell']='left-old-fight'
            old['shopOwned']={'wooden-shield':True}
            old['shopEquip']={'shield':'wooden-shield'}
        keys={'willowmere-selected-character-v1':'1','willowmere-character-names-v1':json.dumps({1:'Other hero',2:'Platon QA'}),
              HERO:json.dumps(old),OTHER:json.dumps({**old,'gold':102})}
        page.add_init_script(f"""if(!sessionStorage.setupFixture) {{
            sessionStorage.setupFixture=1;
            for(const [k,v] of Object.entries({json.dumps(keys)}))localStorage.setItem(k,v);
        }}""")
        bell['instrument_battles'](page)
        # Pause the thief atlas long enough to expose bootstrap-vs-image races.
        page.route('**/combat/memory-thief-v1.svg',lambda route: (page.wait_for_timeout(650),route.continue_()))
        page.add_init_script("""if(location.pathname==='/combat/'){
          window.thiefPaint={opening:{},fight:{},block:{}};
          const original=CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
            const result=original.call(this,image,...args);
            if(this.canvas.id!=='battle-canvas')return result;
            const source=image.currentSrc||image.src||'';
            const role=/memory-thief-v1/.test(source)?'thief':
                /hero-combat-unshielded-v1|asset-7e8e866e56555c1b/.test(source)?'hero':null;
            if(!role)return result;
            const phase=window.MQ?.s?.story?.memoryThief?.phase;
            if(thiefPaint[phase])thiefPaint[phase][role]=true;
            if(window.MQ?.battle?.anim==='hero-block')thiefPaint.block[role]=true;
            return result;
          };
          addEventListener('pagehide',()=>sessionStorage.setItem('thiefPaint',JSON.stringify(thiefPaint)));
        }""")
        raw=lambda key:page.evaluate('key=>localStorage.getItem(key)',key)
        current=lambda: raw('willowmere-selected-character-v1')
        action=page.get_by_role('button',name='Arm the road surprise',exact=True)
        page.goto(base+SETUP,wait_until='domcontentloaded')
        expect(action).to_be_disabled()
        page.get_by_label('Choose a saved hero').select_option('2')
        expect(action).to_be_in_viewport()
        action.tap()
        expect(page.get_by_role('status')).to_contain_text('Ready.')
        assert current()=='1' and raw(HERO)==keys[HERO] and raw(OTHER)==keys[OTHER]
        armed=json.loads(raw(PENDING))
        assert 14000<=armed['left']<=21999 and raw('willowmere-memory-surprise-v1:'+OTHER) is None
        page.evaluate("()=>localStorage.setItem('willowmere-selected-character-v1','2')")
        start='/village-2d/' if w==393 else '/east-village/'
        page.goto(base+start,wait_until='domcontentloaded')
        expect(page.locator('#world' if w==393 else '#east-scene')).to_be_visible(timeout=20000)
        page.wait_for_timeout(2400)
        assert json.loads(raw(PENDING))['left']==armed['left']
        # Shorten just the remaining delay only to exercise the real lane
        # handoff without making the turn depend on random road monsters.
        page.evaluate("""k=>{const s=JSON.parse(localStorage.getItem(k));
          s.left=120;localStorage.setItem(k,JSON.stringify(s));}""",PENDING)
        page.reload(wait_until='domcontentloaded')
        for key in ('ArrowDown','ArrowUp','ArrowLeft','ArrowRight')*5:
            if 'memorySurprise=' in page.url:break
            page.keyboard.down(key);page.wait_for_timeout(1050);page.keyboard.up(key)
            if '/combat/' in page.url and 'memorySurprise=' not in page.url:
                suite['finish_fight'](page)
            step_back=page.get_by_role('button',name='Step back',exact=True)
            if step_back.is_visible():step_back.tap()
        expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=memory-thief&memorySurprise='))
        pause_url=page.url
        expect(page.locator('#battle')).to_have_attribute('data-foe','memory-thief')
        expect(page.get_by_role('button',name='Leave replay')).to_have_count(0)
        before=json.loads(raw(HERO))
        assert before['story']['girlTrail']==old['story']['girlTrail']
        def same_progress():
            s=json.loads(raw(HERO))
            assert all(s[k]==before[k] for k in ('gold','xp','inventory','story','hp','maxHp')),s
        same_progress()
        def during_fight(p,beat):
            same_progress()
            if beat=='attack':
                p.wait_for_function("""()=>{
                  const phase=window.MQ.s.story.memoryThief.phase;
                  const seen=window.thiefPaint[phase],c=document.querySelector('#battle-canvas');
                  return seen?.hero&&seen?.thief&&c.width>1&&c.height>1&&
                    getComputedStyle(c).visibility==='visible';
                }""",timeout=12000)
        suite['finish_thief'](page,replay=True,on_beat=during_fight)
        expect(page).to_have_url(base+start)
        paint=page.evaluate("JSON.parse(sessionStorage.getItem('thiefPaint'))")
        assert paint['opening']==paint['fight']=={'hero':True,'thief':True},paint
        if w==320:assert paint['block']=={'hero':True,'thief':True},paint
        assert raw(PENDING) is None and raw(OTHER)==keys[OTHER] and current()=='2'
        same_progress()
        page.goto(pause_url,wait_until='domcontentloaded')
        expect(page).to_have_url(base+'/village-2d/')
        same_progress()
        assert not errors,errors
        print(f'PASS {w}: armed only selected setup hero without switching; stationary none; road surprise, both actors before/after theft, shield art, no duplicate, original progress intact.',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        if trust:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**opts)
        base=os.getenv('WM_SURPRISE_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
        for w,h in ((393,852),(320,680)):play(browser,base,w,h)
        browser.close()
