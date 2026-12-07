"""Verify the real uploaded cue loads and advances in Chromium (no speaker check)."""
from functools import partial
from http.server import ThreadingHTTPServer
import os,runpy
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
kit=runpy.run_path(str(ROOT/'qa/east-house-stories-portrait.py'))
walk=kit['walk']; HouseWalk=kit['HouseWalk']

def play(browser, base, w, h):
    with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,
        user_agent=walk['AGENT'],reduced_motion='reduce') as context:
        page=context.new_page()
        page.add_init_script('''
          window.qaAudio=[];
          const realAudio=window.Audio;
          window.Audio=function(...args){
            const audio=new realAudio(...args);window.qaAudio.push(audio);return audio;
          };
        ''')
        requests=[]
        page.on('request',lambda r: requests.append(r.url) if '/assets/music/' in r.url else None)
        t=HouseWalk(page,w)
        hero=walk['old_save']()
        hero['story'].update(eastBakeryLit=True,eastGrateRaised=True,eastSunriseFreed=True)
        hero['inventory']['eastRootwood']=9
        hero['eastVillagePosition']={'room':'orenHome'}
        walk['seed'](page,hero)
        def open_room():
            page.goto(base+'/east-village/',wait_until='domcontentloaded')
            walk['wait_room'](page,'orenHome')
        def ask():
            t.go('oren')
            t.say('Build with rootwood')
        open_room()
        ask()
        assert not requests
        t.say('Lay out the pieces')
        page.wait_for_function("""WillowmereBattleMusic.status().track==='puzzle1' &&
            WillowmereBattleMusic.status().unlocked &&
            qaAudio.some(a=>a.loop && !a.paused && a.currentTime>.2 && a.duration>30)""",timeout=12000)
        assert requests and all('/puzzle1' in x for x in requests),requests
        started=len(requests)
        t.say('24')
        page.wait_for_function('qaAudio.filter(a=>a.loop).length===1 && qaAudio.find(a=>a.loop).currentTime>.42')
        assert len(requests)==started
        t.close()
        page.wait_for_function("!WillowmereBattleMusic.status().battle && qaAudio.every(a=>a.paused)")
        ask()
        t.say('Lay out the pieces')
        page.wait_for_function("WillowmereBattleMusic.status().unlocked && qaAudio.some(a=>!a.paused)")
        t.say('28')
        page.wait_for_function("!WillowmereBattleMusic.status().battle && qaAudio.every(a=>a.paused)")
        t.outside()
        assert page.evaluate("!WillowmereBattleMusic.status().battle")
        assert not t.errors,t.errors
        for key in ('willowmere-overworld-music-enabled-v1','willowmere-ambient-audio-v1'):
            page.evaluate("key=>{localStorage.removeItem('willowmere-overworld-music-enabled-v1');localStorage.removeItem('willowmere-ambient-audio-v1');localStorage.setItem(key,'0')}",key)
            # Enter Oren’s cottage from the street on the first muted pass.
            if t.page.locator('#east-scene').get_attribute('data-room')=='street':
                t.go('well','orenHome')
            page.reload()
            walk['wait_room'](page,'orenHome')
            ask()
            start=len(requests)
            t.say('Lay out the pieces')
            page.wait_for_timeout(500)
            assert len(requests)==start and page.evaluate("!WillowmereBattleMusic.status().battle && qaAudio.every(a=>a.paused)")
        print(f'PASS {w}: original puzzle cue decoded/played, wrong answer continued, close/install stopped, both mutes silent after reload',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        opts=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        if home:=os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
        browser=pw.chromium.launch(**opts)
        base=os.getenv('WM_BUILD_MUSIC_BASE',f'http://127.0.0.1:{host.server_port}')
        for w,h in [(393,852),(320,680)]:
            if not os.getenv('WM_WIDTH') or int(os.environ['WM_WIDTH'])==w:play(browser,base,w,h)
        browser.close()
