"""Trace actual enemy draws from the first canvas clear, using real village and library controls.

CHROMIUM=/path/to/chromium python qa/combat-first-sprite-portrait.py /tmp/willowmere-sprites
Use --root and --baseline with an unmodified checkout to reproduce the old draw sequence.
--check-tables exercises the ordinary crow fight and the separate Clarity Potion route.
"""
import argparse
import asyncio
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SAVE = 'math-quest-willowmere-v3'
ATLAS = '/assets/asset-bfaaf01d04c7676e.webp'
ART = {'crow': '/assets/creature-dusk-crow-v1.webp', 'hound': '/assets/creature-shadow-hound-v1.webp',
       'shelf': '/house-books/shelf-shade-v1.svg', 'book': '/assets/moon-shade-hollow-choir-v1.webp', 'slime': ATLAS, 'pack': '/combat/road-rat-v1.svg'}
EXPECTED = {'crow': ART['crow'], 'hound': ART['hound'], 'shelf': ART['shelf'], 'book': ART['book'],
            'slime': 'atlas:0,190,420,370', 'pack': 'cropped road rat'}
OLD = {'crow': 'atlas:385,250,465,310', 'hound': 'atlas:385,250,465,310',
       'shelf': '/assets/moon-shade-hollow-choir-v1.webp'}
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 6) AppleWebKit/537.36 Chrome/144.0.0.0 Mobile Safari/537.36'

TRACE = """if(location.pathname==='/combat/'){
 const painted=new WeakMap(), proto=CanvasRenderingContext2D.prototype;
 const draw=proto.drawImage, clear=proto.clearRect;
 window.combatFrames=[];
 const watch=new MutationObserver(()=>{
   const q=document.querySelector('#combat-question');
   const named=document.querySelector('#rat-pack-field .pack-target:not([hidden])');
   if(window.MQ?.battle?.pack&&q?.querySelector('[data-combat-answer]')&&named&&!q.inert){
      window.packReadyMs=performance.now()-MQ.battle.questionAt;
      watch.disconnect();
   }
 });
 watch.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['inert']});

 proto.clearRect=function(...args){
   if(this.canvas.id==='battle-canvas' && window.MQ?.battle){
     combatFrames.push({t:Math.round(performance.now()),enemy:[],name:document.querySelector('#enemy-name').textContent});
   }
   return clear.apply(this,args);
 };
 proto.drawImage=function(source,...args){
   const result=draw.call(this,source,...args);
   let id=painted.get(source);
   if(source instanceof HTMLImageElement){
     const path=new URL(source.currentSrc||source.src,location.href).pathname;
     if(path.endsWith('asset-bfaaf01d04c7676e.webp')){
       const cell=args.slice(0,4).join(',');
       if(!this.canvas.id&&cell==='375,255,478,307')painted.set(this.canvas,'cropped road rat');
       id='atlas:'+cell;
     }else if(path.endsWith('asset-7e8e866e56555c1b.webp')){
       if(args[1]>=550)id='beetle';
     }else if(path.endsWith('road-rat-v1.svg')){painted.set(this.canvas,'cropped road rat');id='cropped road rat';}
     else if(!path.includes('hero-')&&!path.includes('shortbow')&&!path.includes('dressing-room'))id=path;
   }
   if(id&&this.canvas.id==='battle-canvas'&&combatFrames.length)combatFrames.at(-1).enemy.push(id);
   return result;
 };
}"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (BrokenPipeError, ConnectionResetError):
            pass


def hero(case):
    library = case in ('shelf', 'book')
    return {'started': True, 'className': 'Fighter', 'level': 2, 'hp': 7, 'maxHp': 7,
            'xp': 5, 'gold': 22, 'roamWins': 6, 'streetWins': 6, 'questWins': 0, 'winCount': 6,
            'questStage': 1 if case == 'pack' else 0, 'activeJob': 1 if case == 'pack' else None,
            'jobProgress': 0, 'feats': [], 'shopOwned': {'shortbow': True}, 'shopEquip': {},
            'villagePosition': {'x': 923, 'y': 296, 'face': 'up'} if library else
                               {'x': 316, 'y': 589, 'face': 'left'},
            'libraryPosition': {'x': 534, 'y': 1050} if case == 'book' else {'x': 510, 'y': 610},
            'story': {'firstBattleLootClaimed': True, 'firstNightWarningSeen': True,
                      'healerRescued': library, 'tavernQuestComplete': library,
                      'libraryVisited': library, 'libraryPageRead': library,
                      'libraryScareSeen': library},
            'inventory': {'healerCottageMap': True, 'lockpickTools': True}}


async def answer(page):
    text = await page.locator('#combat-question .question').inner_text()
    left, right = text.split('=')
    values = list(map(int, re.findall(r'\d+', left)))
    if '?' in left:
        value = int(right)//values[0]
    elif '×' in left:
        value = values[0]*values[1]
    else:
        value = values[0]-values[1] if '−' in left else sum(values)
    xp = await page.evaluate('MQ.s.xp')
    if await page.locator('#cn-src').is_visible():
        for _ in range(value):
            await page.locator('#cn-src').tap()
        await page.locator('#cn-feed').tap()
    else:
        await page.locator('[data-combat-answer]').filter(has_text=re.compile(rf'^\s*{value}\s*$')).tap()
    await page.wait_for_function('(old)=>MQ.s.xp>old', arg=xp)
    return text


async def sample(browser, host, out, width, case, mode, baseline, check_tables=False, clarity=False):
    tag = f'{width}-{case}-{mode}' + ('-clarity' if clarity else '')
    expected = EXPECTED[case]
    ctx = await browser.new_context(viewport={'width': width, 'height': 680 if width == 320 else 852},
                                    has_touch=True, is_mobile=True, device_scale_factor=1, user_agent=ANDROID)
    page = await ctx.new_page()
    page.set_default_timeout(14000)
    errors, requests, library_art, nest_requests = [], [], [], []
    def record_library_art(req):
        path = urlparse(req.url).path
        if path in (ART['shelf'], ART['book']) and urlparse(req.frame.url).path == '/combat/':
            library_art.append(path)
        if path == '/crow-nest.js':
            nest_requests.append(path)
    page.on('request', record_library_art)
    page.on('pageerror', lambda error: errors.append(str(error)))
    release, intercepted = asyncio.Event(), asyncio.Event()

    async def gate(route):
        if urlparse(route.request.frame.url).path == '/combat/' and urlparse(route.request.url).path == ART[case]:
            requests.append(urlparse(route.request.url).path)
            intercepted.set()
            if mode == 'failed':
                await route.abort('failed')
                return
            if mode == 'slow':
                await release.wait()
        await route.continue_()

    if case=='pack':
        page.on('request',lambda r: requests.append(ATLAS) if urlparse(r.url).path==ATLAS and urlparse(r.frame.url).path=='/combat/' else None)
    await page.route('**/*' + ART[case], gate)
    await page.add_init_script(TRACE)
    # Only the road species and pack-size draws are fixed. Travel, tickets, combat
    # and rendering use the game as shipped. No combat URLs or debug controls.
    roll = {'crow': .57, 'hound': .97, 'slime': .01, 'pack': .25, 'shelf': 0, 'book': 0}[case]
    state = hero(case)
    if clarity:
        state['clarityPotion'] = {'bottle': True}
    await page.add_init_script(f"""if(location.pathname==='/village-2d/'){{
      if(!localStorage.getItem('{SAVE}')){{localStorage.setItem('{SAVE}',{json.dumps(json.dumps(state))});
        localStorage.setItem('willowmere-selected-character-v1','1');}}
      const rand=Math.random;Math.random=()=>{{const s=new Error().stack;
        if(s.includes('at encounterFoe'))return {roll};if(s.includes('ratPackSize'))return .74;return rand();}};
    }}""")
    frames = lambda: page.evaluate('combatFrames')
    try:
        await page.goto(host+'/village-2d/', wait_until='domcontentloaded')
        await expect(page.locator('#village-map')).to_be_enabled(timeout=35000)
        if clarity:
            await page.get_by_role('button', name='Open hero collection and equipment').tap()
            await page.get_by_role('button', name='Potions', exact=True).tap()
            await page.locator('[data-wmi-drink="clarity"]').tap()
            await page.get_by_role('button', name='Back to Potions', exact=True).tap()
            await expect(page.get_by_text('Ready for your next Dusk Crow fight.', exact=True)).to_be_visible()
            await page.get_by_role('button', name='Close inventory').tap()
        if case in ('shelf','book'):
            await page.locator('#interact').tap()
            await page.wait_for_url('**/house-books/')
            interact = page.locator('#interact')
            if case == 'shelf':
                if await interact.inner_text() != 'Listen at the whispering shelf':
                    await page.locator('#objective-marker').tap()
                await expect(interact).to_have_text('Listen at the whispering shelf')
                await interact.tap()
                await page.get_by_role('button', name='Fight the Moon Shade').tap(no_wait_after=True)
            else:
                await expect(interact).to_have_text('Chained book (optional)')
                await interact.tap()
                read = page.get_by_role('button', name='Read aloud', exact=True)
                if await read.is_visible():
                    await read.tap()
                for _ in range(5):
                    a,b = map(int,re.findall(r'\d+',await page.locator('#curse-question').inner_text()))
                    await page.locator('#curse-answer').fill(str(a*b))
                    await page.get_by_role('button', name='Read the next line').tap()
                await page.get_by_role('button',name='Skip scare').tap(no_wait_after=True)
        else:
            await page.locator('#village-map').tap()
            await page.get_by_role('button', name='Find battles · Western lane').tap()
        await page.wait_for_url('**/combat/?villageEncounter=*', wait_until='commit', timeout=40000)
        await asyncio.wait_for(intercepted.wait(), 20)
        await page.wait_for_function('window.combatFrames?.length>=6 && !!window.MQ?.battle')
        battle = await page.evaluate("""() => ({id:MQ.battle.id,shelf:!!MQ.battle.shelfShade,source:MQ.battle.source,
              size:MQ.battle.pack?.members.length||1,testKit:!!MQ.s.testKit,
              ticket:JSON.parse(sessionStorage.getItem('willowmere-first-battle-origin'))})""")
        assert not battle['testKit'] and battle['id'] == {'pack':'rat','shelf':'moonshade','book':'moonshade'}.get(case,case)
        if case in ('shelf','book'):
            assert battle['source']=='library' and battle['shelf'] == (case=='shelf')
        else:
            assert battle['source']=='roam' and battle['ticket'][0:2]==[SAVE,battle['id']] and battle['ticket'][3] is True
        if case == 'pack':
            assert battle['size']==2
        named = page.locator('#rat-pack-hud' if case=='pack' else '#enemy-name')
        await expect(named).to_be_visible()
        if case in ('crow', 'hound', 'shelf'):
            if baseline:
                # Only the older implementation requests and draws the wrong atlas.
                await page.wait_for_function('MQ.BattleArt.images.foes.complete && (!MQ.BattleArt.images.moonshade || MQ.BattleArt.images.moonshade.complete)')
            else:
                # Dedicated paintings no longer queue a competing 512 KiB atlas.
                assert await page.evaluate('!MQ.BattleArt.images.foes')
                assert not any(ATLAS in url for url in requests),requests
            await page.wait_for_timeout(180)
        before = await frames()
        rendered = {src for f in before for src in f['enemy']}
        if baseline:
            assert mode == 'slow' and OLD[case] in rendered, (tag,rendered)
        elif mode=='slow' or (mode=='failed' and case!='pack'):
            assert not rendered, (tag,rendered)
        assert before[0]['name'], (tag,before[0])
        if case == 'pack':
            await page.wait_for_function("window.packReadyMs != null",timeout=3000)
            ready=await page.evaluate('packReadyMs')
            print(f'{tag}: controls ready {ready:.0f} ms after the question was generated',flush=True)
            if not os.getenv('WM_MEASURE_BASELINE'): assert ready<400,ready
            await expect(page.locator('[data-rat-target]:visible')).to_have_count(2)
        if mode != 'fast':
            await page.screenshot(path=out / (tag+'-waiting.png'))
        if check_tables and case in ('crow','pack'):
            table=4 if case=='crow' else 6
            def factor(question):
                if case=='crow':
                    match=re.fullmatch(r'4 × \? = (\d+)',question)
                    assert match and int(match[1])%4==0,question
                    return int(match[1])//4
                match=re.fullmatch(r'6 × (\d+) = \?',question)
                assert match,question
                return int(match[1])
            seen=[]
            for turn in range(3):
                await page.wait_for_function("!MQ.battle.busy")
                current=await page.locator('#combat-question .question').inner_text()
                if case=='pack' and turn==1:
                    assert re.fullmatch(r'\d{2} [−+] \d{2} = \?', current), (tag, current)
                    await answer(page)
                    continue
                await expect(page.get_by_text(f'{table} times table',exact=True)).to_be_visible()
                multiplier=factor(current)
                assert 6<=multiplier<=9 and multiplier not in seen,(case,seen,current)
                seen.append(multiplier)
                if case=='crow' and len(seen)==1 and not baseline:
                    if clarity:
                        await expect(page.locator('#cn-src')).to_contain_text('Bundle of 4')
                        await expect(page.locator('#cn-total')).to_contain_text('Clarity')
                    else:
                        await expect(page.locator('#cn-src')).to_have_count(0)
                        choices = await page.locator('[data-combat-answer]:visible').all_text_contents()
                        options = {int(value) for value in choices}
                        assert len(choices) == len(options) == 3 and multiplier in options, (tag, choices)
                        assert all(value >= 3 and abs(value - multiplier) <= 2 for value in options), (tag, choices)
                if len(seen)==1:await page.screenshot(path=out/(tag+'-table.png'))
                if turn<2:
                    await answer(page)
                    if case=='pack' and mode=='slow' and turn==0:
                        # Verify both sprites while the rivals are still alive.
                        # The first hit above was accepted without their atlas.
                        release.set()
                        await page.wait_for_function("combatFrames.some(f=>f.enemy.filter(s=>s==='cropped road rat').length===2)")
        exercise = await answer(page)
        if mode == 'slow':
            release.set()
        if mode != 'failed' or case=='pack':
            await page.wait_for_function('(expected)=>combatFrames.some(f=>f.enemy.includes(expected))', arg=expected)
            if case == 'pack':
                await page.wait_for_function("combatFrames.some(f=>f.enemy.filter(s=>s==='cropped road rat').length===2)")
            await page.screenshot(path=out / (tag+'-painted.png'))
        else:
            await page.wait_for_timeout(450)
        after = await frames()
        if not baseline:
            assert {src for f in after for src in f['enemy']} <= {expected}, (tag,after)
            if mode=='failed' and case!='pack':
                assert not any(f['enemy'] for f in after), tag
        if case=='pack': assert (ATLAS in requests) == (mode=='failed'), (tag,requests)
        assert not errors, errors
        if case=='crow' and not baseline:
            assert nest_requests == (['/crow-nest.js'] if clarity else []), (tag, nest_requests)
        if case in ('shelf','book') and not baseline:
            assert library_art == [ART[case]], library_art
        first = next((f for f in after if expected in f['enemy']), None)
        shelf_win = None
        if case == 'shelf' and mode == 'failed':
            for _ in range(10):
                await page.wait_for_function('MQ.battleDone || !MQ.battle.busy')
                if await page.evaluate('MQ.battleDone'):
                    break
                await answer(page)
            victory = page.locator('[data-action=end-battle]').first
            await expect(victory).to_contain_text('Continue')
            await victory.tap()
            await page.wait_for_url('**/house-books/')
            shelf_win=await page.evaluate('(k)=>JSON.parse(localStorage.getItem(k)).story.libraryShadeDefeated',SAVE)
            assert shelf_win and 'archive cabinet' in await page.locator('#hint').inner_text()
        result = dict(viewport=page.viewport_size,case=case,network=mode,baseline=baseline,battle=battle,shelfWin=shelf_win,
                      actualRequests=requests,libraryArtRequests=library_art,firstFrame=before[0],beforeRelease=sorted(rendered),firstCorrect=first,
                      answered=exercise,frames=after,errors=errors)
        (out/(tag+'.json')).write_text(json.dumps(result, indent=2)+'\n')
        print('PASS',tag,'pending',sorted(rendered),'correct',bool(first),flush=True)
    except Exception:
        print('FAIL',tag,page.url,errors,flush=True)
        if '/combat/' in page.url:
            print(await page.evaluate("({name:document.querySelector('#enemy-name')?.textContent,frames:window.combatFrames?.slice(-2),body:document.body.innerText.slice(0,300)})"),flush=True)
        raise
    finally:
        release.set()
        await ctx.close()


async def main(args, base):
    async with async_playwright() as pw:
        launch=dict(executable_path=os.getenv('CHROMIUM'),args=['--disable-gpu','--disable-dev-shm-usage'])
        if trust:=os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser = await pw.chromium.launch(**launch)
        sem = asyncio.Semaphore(2)
        async def job(width, case, mode, clarity=False):
            async with sem:
                await sample(browser, base, args.out, width, case, mode, args.baseline, args.check_tables, clarity)
        try:
            jobs = [job(w,c,m) for c in args.cases for m in args.modes for w in args.widths]
            if args.check_tables and not args.baseline and 'crow' in args.cases:
                jobs.extend(job(w,'crow',m,clarity=True) for m in args.modes for w in args.widths)
            await asyncio.gather(*jobs)
        finally:
            await browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--cases', nargs='+',choices=ART,default=list(ART))
    parser.add_argument('--modes', nargs='+', choices=['slow','failed','fast'], default=['slow','failed','fast'])
    parser.add_argument('--widths',nargs='+',type=int,default=[320,393])
    parser.add_argument('--baseline',action='store_true')
    parser.add_argument('--check-tables',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(args.root))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        asyncio.run(main(args,os.getenv('WM_COMBAT_URL',f'http://127.0.0.1:{server.server_port}').rstrip('/')))
