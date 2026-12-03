"""Follow the real Workshop road and play the first level-five pack."""
import json
import math
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            pass

def check(browser, base, width, height):
    with browser.new_context(viewport=dict(width=width, height=height), is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as context:
        page = context.new_page()
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        flags = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
                 'outfitterQuestComplete', 'cottageComplete', 'firstBattleLootClaimed')
        state = dict(started=True, className='Fighter', level=6, hp=40, maxHp=40, xp=0,
                     gold=22, weapon=2, horrorQuiet=True, roamWins=7, story=dict.fromkeys(flags, True),
                     inventory=dict(bellkeeperCharm=True), villagePosition=dict(x=992, y=544, face='right'))
        page.add_init_script(f"""if(!sessionStorage.workshopRoadPackFixture){{
          sessionStorage.workshopRoadPackFixture=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }}""")
        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
        page.goto(base+'/village-2d/?route=alchemist-workshop',wait_until='domcontentloaded')
        road = page.get_by_role('button', name='Follow road to Alchemist’s Workshop', exact=True)
        expect(road).to_be_visible(timeout=35000)
        road.tap()
        page.wait_for_url(re.compile(r'/combat/\?villageEncounter=rat(?:&|$)'),timeout=35000)
        assert parse_qs(urlparse(page.url).query).get('ratPack')==['4'],page.url
        assert read()['story']['alchemistRoadPackSeen']
        targets=page.locator('[data-rat-target]:visible')
        expect(targets).to_have_count(4,timeout=20000)
        if folder := os.getenv('WM_WORKSHOP_PACK_SHOTS'):
            page.screenshot(path=Path(folder)/f'{width}-workshop-pack.png')
        pace=page.locator('[data-rat-pace]')
        if pace.inner_text()=='Use untimed':
            pace.tap()
        for _ in range(85):
            selector=page.wait_for_function("""() => {
              if (MQ.battleDone) return 'done';
              if (document.querySelector('[data-shield-value]:enabled')) return 'defense';
              if (!MQ.battle?.busy && document.querySelector('[data-combat-answer]:enabled')) return 'strike';
              return false;
            }""").json_value()
            if selector=='done':
                break
            defense=selector=='defense'
            question='.legacy-shield-frame p' if defense else '#combat-question .question'
            answers='data-shield-value' if defense else 'data-combat-answer'
            q=page.locator(question).inner_text()
            a,b=map(int,re.findall(r'\d+',q))
            num=math.prod([a,b]) if '×' in q else a-b if '−' in q or '-' in q else a+b
            page.locator(f'[{answers}="{num}"]:enabled').tap()
        expect(page.locator('[data-action=end-battle]').first).to_contain_text('Continue')
        assert read()['sixWinStreak']['victories']==4
        page.locator('[data-action=end-battle]').first.tap()
        page.wait_for_url(re.compile('/village-2d/'))
        resume=page.locator('#resume-stable-road')
        expect(resume).to_contain_text('Alchemist’s Workshop',timeout=20000)
        page.reload(wait_until='domcontentloaded')
        expect(resume).to_be_visible(timeout=25000)
        resume.tap()
        page.wait_for_function('window.willowmereDiagnostics.routePoints > 0')
        page.wait_for_function("""() => location.pathname==='/combat/' ||
          (window.willowmereDiagnostics && Math.hypot(willowmereDiagnostics.heroX-1215,
                                                      willowmereDiagnostics.heroY-354)<6)""",
          timeout=30000)
        if '/village-2d/' in page.url:
            page.locator('#interact').tap()
            expect(page.get_by_text('Alchemist’s Workshop',exact=True)).to_be_visible()
        else:
            assert parse_qs(urlparse(page.url).query).get('ratPack')!=['4'],page.url
        assert read()['story']['alchemistRoadPackSeen'] and not read()['story'].get('alchemistWorkshopComplete')
        assert read()['sixWinStreak']['victories']==4 and not errors,errors
        print(f'PASS {width}×{height}: real four-rat victory, reload and continued Workshop road',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        launch=dict(executable_path=os.getenv('WM_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage'])
        if trust:=os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser=pw.chromium.launch(**launch)
        base=os.getenv('WM_WORKSHOP_PACK_URL',f'http://127.0.0.1:{host.server_port}')
        for width,height in ((393,852),(320,680)):
            check(browser,base,width,height)
        browser.close()
