"""Owned mill returns follow its riverside doorway; ordinary positions stay where they were."""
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
MARKER = 'willowmere-sluice-return'
BATTLE_MARKER = 'willowmere-2d-encounter-return'
OLD_DOOR = [978, 554]
MILL_DOOR = [1472, 646]
FLAGS = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
         'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete',
         'gardenRootsComplete', 'sluiceWardenDefeated')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check(browser, base, size, switch):
    w, h = size
    ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
    with ctx:
        first = dict(started=True, hp=4, maxHp=4, horrorQuiet=True, story=dict.fromkeys(FLAGS, True),
                     villagePosition=dict(x=OLD_DOOR[0], y=OLD_DOOR[1], face='up'))
        second = dict(started=True, hp=4, maxHp=4, horrorQuiet=True,
                      villagePosition=dict(x=787, y=544, face='down'))
        page = ctx.new_page()
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        page.add_init_script(f"""if (!sessionStorage.wmMillReturnFixture){{
          sessionStorage.wmMillReturnFixture=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(first))});
          localStorage.setItem('{KEY}-slot-2',{json.dumps(json.dumps(second))});
        }}""")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        world = page.locator('#world')
        expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        expect(page.get_by_role('button', name='Inspect the Old Mill')).to_be_hidden()
        assert page.evaluate('()=>[willowmereDiagnostics.heroX,willowmereDiagnostics.heroY]') == OLD_DOOR
        # The previous release wrote the coordinates of the inland house.
        page.evaluate("k=>sessionStorage.setItem(k,JSON.stringify({save:WillowmereProfiles.saveKey(),x:978,y:554,at:Date.now()}))", MARKER)
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_role('button', name='Inspect the Old Mill')).to_be_in_viewport(timeout=30000)
        assert page.evaluate('()=>[willowmereDiagnostics.heroX,willowmereDiagnostics.heroY]') == MILL_DOOR
        page.locator('#interact').tap()
        page.get_by_role('button', name='Practice the Warden duel · Optional').tap()
        expect(page).to_have_url(base + '/sluice-warden/')
        owner = page.evaluate('key=>JSON.parse(sessionStorage.getItem(key)).save', MARKER)
        assert owner == KEY, owner
        if switch:
            other = ctx.new_page()
            other.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            other.goto(base + '/village-2d/', wait_until='domcontentloaded')
            assert other.evaluate('WillowmereProfiles.activate(2)')
            other.close()
        else:
            # A resumed indoor tab or a bookmarked room may lack its old entrance marker.
            page.evaluate("""([marker,key])=>{
                sessionStorage.removeItem(marker);
                const save=JSON.parse(localStorage.getItem(key));
                save.villagePosition={x:978,y:554,face:'up'};
                localStorage.setItem(key,JSON.stringify(save));
            }""", [MARKER, KEY])
        page.get_by_role('button', name='Leave', exact=True).tap()
        expect(page).to_have_url(base + '/village-2d/')
        expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
        pos = page.evaluate('()=>[willowmereDiagnostics.heroX,willowmereDiagnostics.heroY]')
        assert pos == ([787, 544] if switch else MILL_DOOR), pos
        assert page.evaluate('key=>sessionStorage.getItem(key)', MARKER) is None
        if switch:
            # Consuming another hero's shutter victory must also leave this slot in place.
            page.evaluate("""([key,marker])=>{
                sessionStorage.setItem(marker,JSON.stringify({save:key,returnDoor:'mill',x:978,y:554,at:Date.now()}));
                sessionStorage.setItem('willowmere-2d-encounter-result','victory');
            }""", [KEY, BATTLE_MARKER])
            page.reload(wait_until='domcontentloaded')
            expect(world).to_have_attribute('data-ready-ms', re.compile(r'\d+'), timeout=45000)
            assert page.evaluate('()=>[willowmereDiagnostics.heroX,willowmereDiagnostics.heroY]') == [787, 544]
        print(f'PASS {w}: saved inland position, legacy duel return and switch={switch}.', flush=True)


def shutter_return(browser, base):
    with browser.new_context(viewport={'width': 393, 'height': 852}, is_mobile=True,
                             has_touch=True, reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        state = dict(started=True, className='Fighter', hp=12, maxHp=12, gold=12, weapon=2,
                     horrorQuiet=True, story={'candlegrinSeen': True}, inventory={},
                     villagePosition=dict(x=MILL_DOOR[0], y=MILL_DOOR[1], face='up'))
        page.add_init_script(f"""if (!sessionStorage.checkShutters){{
          sessionStorage.checkShutters=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }}""")
        page.goto(base + '/village-2d/')
        page.get_by_role('button', name='Inspect the Old Mill').tap()
        page.get_by_role('button', name='Call to the stranger', exact=True).tap()
        page.get_by_role('button', name='Stand your ground').tap()
        page.wait_for_url('**/combat/**')
        marker = page.evaluate('k=>JSON.parse(sessionStorage.getItem(k))', BATTLE_MARKER)
        assert marker['save'] == KEY and marker['returnDoor'] == 'mill', marker
        question = page.locator('#combat-question .question:visible')
        done = page.locator('[data-action="end-battle"]:visible')
        for _ in range(12):
            question.or_(done).first.wait_for()
            if done.is_visible():
                break
            missing = re.fullmatch(r'(\d+|\?) × (\d+|\?) = (\d+|\?)', ' '.join(question.inner_text().split()))
            assert missing, question.inner_text()
            a, b, result = missing.groups()
            correct = int(a)*int(b) if result == '?' else int(result)//int(b if a == '?' else a)
            old = question.element_handle()
            page.get_by_role('button', name=str(correct), exact=True).tap()
            page.wait_for_function("old=>!old.isConnected||!!document.querySelector('[data-action=end-battle]')", arg=old)
        done.tap()
        page.wait_for_url(base + '/village-2d/')
        page.get_by_role('button', name='Inspect the Old Mill').tap()
        page.get_by_role('button', name='Pick up the cracked bell').tap()
        after = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        assert after['story']['candlegrinDefeated'] and after['story']['millBellFound']
        assert not after['story'].get('sluiceWardenDefeated')
        print('PASS shutter encounter returns to riverside mill and awards its own bell.', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        opts = dict(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        if trust := os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
        browser = pw.chromium.launch(**opts)
        base = os.getenv('WM_MILL_RETURN_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
        check(browser, base, (393, 852), True)
        check(browser, base, (320, 680), False)
        shutter_return(browser, base)
        browser.close()
