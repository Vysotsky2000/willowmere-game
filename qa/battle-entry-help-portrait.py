"""Exercise a genuinely missing battle script and the navigation recovery UI."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAVE = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_BATTLE_BASE', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    for width, height in ((393, 852), (320, 680)):
        for action in ('retry', 'return', 'ambush-return'):
            ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True)
            page = ctx.new_page()
            s = dict(started=True, level=6, xp=72, hp=5, gold=14, horrorQuiet=True,
                     story={'healerRescued': True, 'firstNightWarningSeen': True},
                     villagePosition={'x': 13, 'y': 781, 'face': 'left'})
            if action == 'ambush-return':
                s.update(level=1, xp=0, story={'healerLockAmbush':'pending', 'healerLockFailures':2},
                         inventory={'lockpickTools':True, 'healerCottageMap':True},
                         villagePosition={'x':438, 'y':563, 'face':'up'})
            page.add_init_script(f"""Math.random=()=>.13;if(!sessionStorage.wmEntrySeed){{
                sessionStorage.wmEntrySeed='1';
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('{SAVE}',{json.dumps(json.dumps(s))});
            }}""")
            if action != 'ambush-return':
                page.goto(base+'/village-2d/',wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#world').dataset.hero")
                page.wait_for_timeout(500)
            page.route('**/profile-saves.js*', lambda route: route.abort() if '/combat/' in route.request.frame.url else route.continue_())
            combat = base+'/combat/?villageEncounter=crow'
            if action == 'ambush-return':
                combat=base+'/combat/?villageEncounter=rat&healerAmbush=1'
            if action == 'retry':
                # Travel in the actual map and capture its pending message.
                page.keyboard.down('ArrowDown')
                page.wait_for_timeout(225)
                page.keyboard.up('ArrowDown')
                page.evaluate("""new MutationObserver(()=>{
                    const status=document.querySelector('.encounter-progress');
                    if(status?.getBoundingClientRect().width&&status.textContent==='Opening battle…')
                        sessionStorage.setItem('wmSawEntry','yes');
                }).observe(document.body,{attributes:true,attributeFilter:['class']})""")
                page.keyboard.down('ArrowRight')
                page.wait_for_url('**/combat/**',timeout=20000)
                page.keyboard.up('ArrowRight')
                assert page.evaluate("sessionStorage.getItem('wmSawEntry')")=='yes'
            else:
                page.goto(combat,wait_until='domcontentloaded')
            fail = page.get_by_role('heading', name='Battle didn’t open', exact=True)
            expect(fail).to_be_in_viewport(timeout=16000)
            assert page.evaluate("key=>JSON.parse(localStorage.getItem(key)).gold",SAVE)==14
            page.unroute('**/profile-saves.js*')
            if action == 'retry':
                page.get_by_role('button',name='Retry battle',exact=True).tap()
                expect(page.locator('#combat-question .question')).to_be_visible(timeout=20000)
                expect(fail).to_be_hidden()
            else:
                page.get_by_role('link',name='Return to Willowmere',exact=True).tap()
                page.wait_for_url('**/village-2d/**')
                page.wait_for_function("document.querySelector('#world').dataset.hero")
                assert not page.locator('body').evaluate("el=>el.classList.contains('encountering')")
                if action=='ambush-return':
                    assert 'battle-return=1' in page.url
                    assert page.evaluate("key=>JSON.parse(localStorage.getItem(key)).story.healerLockAmbush",SAVE)=='pending'
                    expect(page.locator('#message')).to_have_text('Tap Inspect the Healer’s Cottage door to face the Forest Rat.', timeout=3500)
                    expect(page.locator('#interact')).to_be_visible()
                    expect(page.locator('#interact')).to_have_text('Inspect')
                    page.locator('#interact').tap()
                    page.wait_for_url('**/combat/?villageEncounter=rat&healerAmbush=1')
                    expect(page.locator('#combat-question .question')).to_be_visible(timeout=20000)
            assert page.evaluate("key=>JSON.parse(localStorage.getItem(key)).gold",SAVE)==14
            print(f'PASS {width} {action}: pending message or missing-script screen, usable next action, save intact',flush=True)
            ctx.close()
    browser.close()
