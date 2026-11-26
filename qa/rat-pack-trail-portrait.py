"""Walk the real western lane with mobile touch and the game's native RNG.

Run with Python Playwright and Chromium, e.g.
CHROMIUM=/usr/bin/chromium python qa/rat-pack-trail-portrait.py /tmp/rat-trail
The output includes disposable saves, travel coordinates, rewards and screenshots.
"""
import argparse
import json
import math
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAVE = 'math-quest-willowmere-v3'
SELECTED = 'willowmere-selected-character-v1'
TICKET = 'willowmere-first-battle-origin'
AGENT = 'Mozilla/5.0 (Linux; Android 14; Pixel 6) AppleWebKit/537.36 Chrome/144.0.0.0 Mobile Safari/537.36'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (BrokenPipeError, ConnectionResetError):
            pass


def write(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')


def value(question):
    left, right = question.split('=')
    numbers = list(map(int, re.findall(r'\d+', left)))
    if '?' in left:
        return int(right) // numbers[0]
    if '×' in left:
        return math.prod(numbers)
    return numbers[0] - numbers[1] if '−' in left else sum(numbers)


def run(host, out, width, case):
    tag = f'{width}-{case}'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
                                     args=['--disable-dev-shm-usage', '--disable-gpu'])
        ctx = browser.new_context(viewport={'width': width, 'height': 680 if width == 320 else 852},
                                  device_scale_factor=1, has_touch=True, is_mobile=True, user_agent=AGENT)
        page = ctx.new_page()
        page.set_default_timeout(15000)
        js_errors = []
        page.on('pageerror', lambda error: js_errors.append(str(error)))
        records = []
        track = page.get_by_role('button', name='Track rat packs · Western lane')
        base_fixture = out / 'fixtures' / f'{width}-post-first.json'
        if case not in ('fresh', 'fresh-walk'):
            state = json.loads(base_fixture.read_text())
            if case in ('rat', 'other', 'far', 'cancel', 'natural-contract', 'ambush', 'tavern'):
                job = (0 if width == 320 else 2) if case in ('other', 'natural-contract') else 1
                state.update(level=2, hp=7, maxHp=7, questStage=job, activeJob=job, jobProgress=0,
                             roamWins=6, streetWins=6, winCount=6, xp=0)
                # Simulate old-format saves with no modern first-loot markers.
                state['story'].pop('firstBattleLootClaimed', None)
                state['inventory'].pop('healerCottageMap', None)
                if case == 'rat' and width == 320:
                    state['story']['healerRescued'] = False
                else:
                    state['story'].update(healerRescued=True, healerDoorOpen=True)
                state['villagePosition'] = {'x': 787, 'y': 544, 'face': 'left'}
                if case == 'far':
                    state['story'].update(tavernQuestComplete=True, libraryQuestComplete=True,
                                          outfitterQuestComplete=True, cottageComplete=True)
                    x, y = (397, 970) if width == 320 else (1215, 354)
                    state['villagePosition'] = {'x': x, 'y': y, 'face': 'down'}
                if case == 'natural-contract':
                    state['villagePosition'] = {'x': 303, 'y': 578, 'face': 'left'}
                if case == 'ambush':
                    state['story'].update(healerRescued=False, healerDoorOpen=False,
                                          healerLockAmbush='pending', healerLockFailures=2)
                elif case == 'tavern':
                    state['story'].update(tavernDoorOpen=True, tavernVisited=True)
                    state['tavernPosition'] = {'x': 455, 'y': 310, 'face': 'up'}
            write(out / 'fixtures' / f'{tag}.json', state)
            page.add_init_script(
                f"if(!localStorage.getItem('{SAVE}')){{localStorage.setItem('{SAVE}',"
                f"{json.dumps(json.dumps(state))});localStorage.setItem('{SELECTED}','1');}}")
        # Observe diagnostic coordinates and session tickets. No game controls or random overrides.
        page.add_init_script("""if(location.pathname==='/village-2d/'){
          const path=[]; let last='';
          function sample(){const w=document.querySelector('#world'),p=w?.dataset.hero;
            if(p&&p!==last){last=p;path.push([p,Number(w.dataset.encounterDistance)||0]);}}
          const timer=setInterval(sample,90);
          addEventListener('pagehide',()=>{clearInterval(timer);sample();sessionStorage.setItem('qa-walk-trace',JSON.stringify(path));});
        }""")

        def save():
            return page.evaluate('(k)=>JSON.parse(localStorage.getItem(k))', SAVE)

        def shot(name):
            page.screenshot(path=out / f'{tag}-{name}.png', timeout=20000)

        def village():
            expect(page.locator('#village-map')).to_be_enabled(timeout=35000)
            expect(page.locator('#world')).to_have_attribute('data-hero', re.compile(r'\d+,\d+'), timeout=35000)

        def open_map():
            village()
            page.locator('#village-map').tap()

        track_goal = None

        def launch_tracks():
            nonlocal track_goal
            open_map()
            pin = page.locator('[data-western-hunt]').get_attribute('transform')
            track_goal = list(map(float, re.findall(r'[\d.]+', pin)))
            rect = track.bounding_box()
            assert rect and rect['height'] >= 44 and rect['y'] + rect['height'] <= page.viewport_size['height']
            shot('map')
            track.tap()
            expect(page.locator('#sheet-shade')).to_be_hidden()

        def fight(size, foe=None, reload_reward=False):
            nonlocal track_goal
            page.wait_for_url(re.compile('/combat/\\?villageEncounter='), timeout=45000)
            page.wait_for_function('window.MQ?.battle && !MQ.battle.busy', timeout=25000)
            q = page.evaluate("""() => ({id:MQ.battle.id, size:MQ.battle.pack?.members.length||1,
                source:MQ.battle.source, testKit:!!MQ.s.testKit, key:MQ.KEY,
                url:location.search, arrival:JSON.parse(sessionStorage.getItem('willowmere-2d-encounter-return')), ticket:JSON.parse(sessionStorage.getItem('willowmere-first-battle-origin')),
                walk:JSON.parse(sessionStorage.getItem('qa-walk-trace')||'[]')})""")
            assert q['size'] == size and (foe is None or q['id'] == foe), q
            assert q['source'] == 'roam' and not q['testKit'] and q['key'] == SAVE
            assert q['ticket'] == [SAVE, q['id'], q['ticket'][2], True] and q['ticket'][2] in q['url'], q
            assert len(q['walk']) >= 3, q
            if track_goal is not None:
                last = q['arrival']
                assert math.dist(track_goal, [last['x'], last['y']]) < 1, (track_goal, last)
                path = [tuple(map(int, pos.split(','))) for pos, _ in q['walk']]
                assert sum(math.dist(a,b) for a,b in zip(path,path[1:])) > 75, path
                assert max(math.dist(a,b) for a,b in zip(path,path[1:])) < 130, path
                q['markedGoal'] = track_goal
                track_goal = None
            if size == 2:
                assert 'ratPack=2' in q['url']
                expect(page.locator('[data-rat-target]:visible')).to_have_count(2)
                page.wait_for_function('MQ.BattleArt.images.foes?.naturalWidth>0')
                page.wait_for_timeout(550)
            shot(f'battle-{len(records)}')
            before = save()
            buttons = page.locator('[data-combat-answer]:enabled')
            for turn in range(35):
                if page.evaluate('MQ.battleDone'):
                    break
                answer = value(page.locator('#combat-question .question').inner_text())
                if page.locator('#cn-src').is_visible():
                    for _ in range(answer):
                        page.locator('#cn-src').tap()
                    page.locator('#cn-feed').tap()
                else:
                    buttons.filter(has_text=re.compile(rf'^\s*{answer}\s*$')).tap()
                page.wait_for_function('MQ.battleDone || !MQ.battle.busy')
            end = page.locator('[data-action=end-battle]').first
            expect(end).to_contain_text('Continue')
            after = save()
            job = before.get('activeJob')
            credit = int(job is not None and job == before['questStage'] and before['jobProgress'] < 1
                         and q['id'] == ['slime', 'rat', 'beetle'][job])
            for field, earned in [('roamWins', 1), ('winCount', 1), ('jobProgress', credit),
                                  ('questWins', credit), ('gold', 34 if credit else 10)]:
                assert after[field] == before[field] + earned, (field, before, after)
            first_bow = size == 2 and not before.get('shopOwned', {}).get('shortbow')
            assert ('Found: Field shortbow' in page.locator('#overlay').inner_text()) == first_bow
            if size == 2:
                assert after['shopOwned']['shortbow']
            q.update(turns=turn, credit=credit, gold=after['gold']-before['gold'], firstBow=first_bow,
                     xpBefore=before['xp'], xpAfter=after['xp'])
            records.append(q)
            if reload_reward:
                page.reload(wait_until='commit')
                q['reloadedVictory'] = True
            else:
                end.tap()
            page.wait_for_url(re.compile('/village-2d/'), timeout=30000)
            village()
            for field in ['roamWins', 'winCount', 'jobProgress', 'questWins', 'gold', 'xp']:
                assert save()[field] == after[field]
            assert page.evaluate('(k)=>sessionStorage.getItem(k)', TICKET) is None

        def stick(x, y, seconds):
            box = page.locator('#joystick').bounding_box()
            cx, cy = box['x'] + box['width']/2, box['y'] + box['height']/2
            cdp = ctx.new_cdp_session(page)
            try:
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx, 'y': cy}]})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [
                    {'x': cx + x*box['width']*.38, 'y': cy + y*box['height']*.38}]})
                page.wait_for_timeout(seconds*1000)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            finally:
                cdp.detach()

        def walk_from_square():
            # The painted westbound street bends below the plaza and the healer's door.
            bends = [(787,544),(701,559),(640,545),(570,549),(508,573),
                     (470,579),(437,577),(406,587),(372,600),(337,598),(303,578)]
            deadline = time.monotonic() + 45
            while '/village-2d/' in page.url and time.monotonic() < deadline:
                x, y = map(int, page.locator('#world').get_attribute('data-hero').split(','))
                ahead = max(303, x - 28)
                goal_y = 578
                for (east, ey), (west, wy) in zip(bends, bends[1:]):
                    if west <= ahead <= east:
                        goal_y = wy + (ey-wy)*(ahead-west)/(east-west)
                        break
                stick(-1, max(-.8, min(.8, (goal_y-y)/28)), .22)
                if x < 294:
                    break
            if '/village-2d/' in page.url:
                patrol()

        def patrol():
            # Walk west and east along the straight, western branch past the healer.
            # Read the ordinary diagnostics only to turn the thumbstick at each end.
            west = True
            deadline = time.monotonic() + 55
            while '/village-2d/' in page.url and time.monotonic() < deadline:
                xy = page.locator('#world').get_attribute('data-hero')
                x, y = map(int, xy.split(','))
                if x <= 194:
                    west = False
                elif x >= 305:
                    west = True
                dy = max(-.7, min(.7, (575-y)/25))
                stick(-1 if west else 1, dy, .28)
            assert '/combat/' in page.url, page.url

        try:
            entry = '/tavern/' if case == 'tavern' else '/village-2d/'
            page.goto(host + entry, wait_until='domcontentloaded')
            if case in ('fresh', 'fresh-walk'):
                page.get_by_role('textbox', name='New character name for slot 1').fill('Western Trail')
                page.locator('[data-sheet-action=create-character][data-slot="1"]').tap()
                if case == 'fresh':
                    open_map()
                    expect(track).to_have_count(0)
                    shot('opening-map')
                    page.get_by_role('button', name='Find battles · Western lane').tap()
                else:
                    village()
                    walk_from_square()
                fight(1)
                state = save()
                assert state['inventory']['healerCottageMap'] and state['inventory']['lockpickTools']
                assert state['story']['firstBattleLootClaimed'] and state['roamWins'] == 1
                if case == 'fresh-walk':
                    patrol()
                    fight(2, 'rat')
                else:
                    write(base_fixture, state)
                    launch_tracks()
                    fight(2, 'rat')
                    launch_tracks()
                    fight(2, 'rat')
            elif case in ('rat', 'other', 'far'):
                launch_tracks()
                fight(2, 'rat')
            elif case in ('natural', 'natural-contract'):
                village()
                patrol()
                if case == 'natural-contract':
                    fight(1, 'slime' if width == 320 else 'beetle')
                    patrol()
                fight(2, 'rat')
            elif case == 'healer-return':
                before = save()
                open_map()
                page.get_by_role('button', name='Follow road to Healer’s Cottage').tap()
                page.wait_for_function("document.querySelector('#world')?.dataset.hero==='438,563'")
                assert save()['roamWins'] == before['roamWins'] and '/village-2d/' in page.url
                records.append({'returnedTo': [438,563], 'roamWins': before['roamWins']})
            elif case == 'reload':
                before = save()
                launch_tracks()
                page.wait_for_function('window.MQ?.battle?.pack?.members.length===2', timeout=30000)
                page.reload(wait_until='commit')
                page.wait_for_url(re.compile('/village-2d/'))
                village()
                for field in ['roamWins', 'questWins', 'gold', 'xp', 'shopOwned']:
                    assert save()[field] == before[field]
                records.append({'reloadedMidPack': True, 'gold': before['gold'], 'xp': before['xp']})
                launch_tracks()
                fight(2, 'rat', reload_reward=True)
            elif case == 'cancel':
                launch_tracks()
                page.wait_for_timeout(450)
                stick(1, 0, .16)
                expect(page.locator('#world')).to_have_attribute('data-route', '0')
                expect(page.locator('#message')).to_contain_text('stopped')
                page.wait_for_timeout(4500)
                assert '/village-2d/' in page.url and save()['roamWins'] == 6
                launch_tracks()
                page.wait_for_timeout(350)
                page.locator('#world').tap(position={'x': width//2, 'y': page.viewport_size['height']//2})
                page.wait_for_timeout(4500)
                assert '/village-2d/' in page.url and save()['roamWins'] == 6
                launch_tracks()
                page.locator('#characters').tap()
                page.get_by_role('textbox', name='New character name for slot 2').fill('Fresh slot')
                page.locator('[data-sheet-action=create-character][data-slot="2"]').tap()
                open_map()
                expect(track).to_have_count(0)
                assert page.evaluate('(k)=>localStorage.getItem(k)', SELECTED) == '2'
                assert save()['roamWins'] == 6 and page.evaluate('(k)=>sessionStorage.getItem(k)', TICKET) is None
                records.append({'canceledBy': ['thumbstick', 'new ground destination', 'switch to fresh slot 2']})
            else:
                if case == 'tavern':
                    page.get_by_role('button', name='Search the cellar door').tap()
                page.wait_for_function('!!window.MQ?.battle', timeout=30000)
                observed = page.evaluate('[MQ.battle.id,MQ.battle.source,!!MQ.battle.pack,!!MQ.s.testKit]')
                expected = ['rat', 'healer-ambush'] if case == 'ambush' else ['cellar-rats', 'tavern']
                assert observed == expected + [False, False], observed
                records.append(observed)
                shot('solo')
            assert not js_errors, js_errors
            write(out / f'{tag}.json', records)
            print(f'PASS {tag}', flush=True)
        except Exception:
            print(f'FAIL {tag} {page.url} {js_errors}', flush=True)
            if '/village-2d/' in page.url:
                print(page.evaluate('''() => ({world:{...document.querySelector('#world').dataset},
                    recentMessage:document.querySelector('#note').textContent,
                    visible:document.body.innerText.slice(-650)})'''), flush=True)
            shot('failure')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--cases', nargs='+')
    parser.add_argument('--widths', nargs='+', type=int, default=[320, 393])
    args = parser.parse_args()
    (args.out / 'fixtures').mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        with ThreadPoolExecutor(max_workers=2) as workers:
            for group in ([args.cases] if args.cases else [['fresh'], ['fresh-walk', 'rat', 'other', 'far', 'natural', 'natural-contract', 'healer-return', 'cancel', 'reload', 'ambush', 'tavern']]):
                tasks = [workers.submit(run, base, args.out, width, case) for case in group for width in args.widths]
                for task in tasks:
                    task.result()
