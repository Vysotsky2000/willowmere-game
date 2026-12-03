"""Play real shared victories on two phones and reconcile each receipt with the active slot."""
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
SHOTS = Path(os.environ['WM_VICTORY_SHOTS']) if os.getenv('WM_VICTORY_SHOTS') else None


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (BrokenPipeError, ConnectionResetError):
            pass


def solve(question):
    values = list(map(int, re.findall(r'\d+', question)))
    if '?' in question.split('=')[0]:
        return values[1] // values[0]
    a, b = values
    return a * b if '×' in question else a - b if '−' in question else a + b


def exercise(browser, base, width, case):
    bell = case == 'story'
    pack = case == 'pack'
    level = case == 'level'
    mill = case == 'mill'
    reduced = case == 'road'
    height = 680 if width == 320 else 852
    errors = []
    story = dict(firstBattleLootClaimed=True, firstNightWarningSeen=True, healerRescued=bell,
                 tavernQuestComplete=bell, libraryQuestComplete=bell, outfitterQuestComplete=bell,
                 candlegrinSeen=mill, cottageVisited=bell, cottageJournalRead=bell, cottageClockSet=bell,
                 cottageMirrorHeard=bell, cottageBellTuned=bell)
    state = dict(started=True, horrorQuiet=True, className='Fighter', level=2, xp=124 if level else 44,
                 gold=22, silver=5, copper=7, hp=1 if case=='defeat' else 10, maxHp=10, weapon=3 if bell else 2,
                 armor=1, shopOwned=dict(shortbow=not pack), feats=[], roamWins=7, streetWins=7, winCount=7, questStage=1,
                 activeJob=1 if pack else None, jobProgress=0, story=story,
                 inventory=dict(lockpickTools=True, healerCottageMap=True),
                 villagePosition=dict(x=1472 if mill else 316, y=646 if mill else 589, face='left'),
                 cottagePosition=dict(x=176, y=1298, face='up'))
    if mill and width == 320:
        state['story'].update(dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete',
            'outfitterQuestComplete','cottageComplete','alchemistWorkshopComplete','gardenRootsComplete'),True))
        state['inventory']['millRootToken'] = True
    with browser.new_context(viewport={'width': width, 'height': height}, has_touch=True,
                             is_mobile=True, reduced_motion='reduce' if reduced else 'no-preference') as ctx:
        page = ctx.new_page()
        page.set_default_timeout(18000)
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.add_init_script(f"""if(!sessionStorage.receiptSeed){{
          sessionStorage.receiptSeed='1';
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }}
        if(location.pathname==='/village-2d/'){{
          const rand=Math.random;Math.random=()=>{{const stack=new Error().stack;
            if(stack.includes('at encounterFoe'))return .02;
            if(stack.includes('ratPackSize'))return {'.74' if pack else '0'};
            return rand();}};
        }}""")
        page.add_init_script("""window.victoryTicks=[];
        new MutationObserver(()=>{const n=document.querySelector('.vr-numbers strong');
          if(!n)return;const value=parseInt(n.textContent.slice(1),10);
          if(window.victoryTicks.at(-1)!==value)window.victoryTicks.push(value);
        }).observe(document,{subtree:true,childList:true});
        """)
        save = lambda: page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        page.goto(base+('/forest-cottage/' if bell else '/village-2d/'), wait_until='domcontentloaded')
        if bell:
            page.get_by_role('button', name='Examine the blue handbell', exact=True).tap()
            confront=page.get_by_role('button', name='Confront the Bellwraith', exact=True)
            confront.tap()
            if confront.is_visible():
                confront.tap()
        elif mill:
            page.locator('#interact').tap()
            page.get_by_role('button', name='Call to the stranger').tap()
            page.get_by_role('button', name='Stand your ground').tap()
        else:
            page.locator('#village-map').tap()
            page.get_by_role('button', name='Find battles · Western lane', exact=True).tap()
        page.wait_for_url('**/combat/**',timeout=45000)
        page.wait_for_function('window.MQ?.battle && !MQ.battle.busy', timeout=45000)
        observed = page.evaluate('({id:MQ.battle.id, pack:MQ.battle.pack?.members.length||0})')
        expected = 'candlegrin' if mill else 'bellwraith' if bell else 'rat' if pack else 'slime'
        assert observed == {'id': expected, 'pack': 2 if pack else 0}, observed
        prior = save()
        if case == 'defeat':
            retreat=page.locator('[data-action=end-battle]').first
            for _ in range(30):
                wrong=page.locator('[data-combat-answer]:enabled')
                expect(wrong.first.or_(retreat).first).to_be_visible()
                if retreat.is_visible():
                    break
                n=solve(page.locator('#combat-question .question').inner_text())
                page.locator(f'[data-combat-answer]:enabled:not([data-combat-answer="{n}"])').first.tap()
            expect(retreat).to_be_visible()
            assert not page.locator('.vr-card').count()
            retreat.tap()
            page.wait_for_url('**/village-2d/')
            after=save()
            assert after['winCount']==prior['winCount'] and after['lossCount']==prior.get('lossCount',0)+1
            assert after['xp']==prior['xp'] and after['gold']<prior['gold']
            print(f'PASS {width} defeat: no reward panel or payout',flush=True)
            return
        if case == 'retry':
            page.evaluate('''() => {
              const write=Storage.prototype.setItem;
              Storage.prototype.setItem=function(k,v){
                if(k===MQ.KEY && JSON.parse(v).winCount>MQ.s.winCount-1 && MQ.battleDone){
                  Storage.prototype.setItem=write;
                  throw new DOMException('Simulated full storage','QuotaExceededError');
                }
                return write.call(this,k,v);
              };
            }''')
        if case == 'abandon':
            question = page.locator('#combat-question .question')
            n = solve(question.inner_text())
            page.locator(f'[data-combat-answer="{n}"]').tap()
            page.go_back(wait_until='domcontentloaded')
            page.wait_for_url('**/village-2d/')
            after = save()
            assert after['xp'] == prior['xp'] + 1 and after['gold'] == prior['gold']
            assert after['winCount'] == prior['winCount'] and not page.locator('.vr-card').count()
            print(f'PASS {width} abandon: only the answered question earned XP', flush=True)
            return
        gained_from_answers = 0
        panel = page.locator('.vr-card')
        for _ in range(40):
            attack = page.locator('[data-combat-answer]:enabled')
            shield = page.locator('[data-shield-value]:enabled')
            retry=page.locator('[data-retry-win]')
            expect(attack.first.or_(shield.first).or_(retry).or_(panel).first).to_be_visible()
            if retry.is_visible():
                assert case=='retry' and not panel.is_visible() and save()['gold']==prior['gold']
                retry.tap()
            if panel.is_visible():
                break
            if shield.count():
                n = solve(page.locator('.legacy-shield-frame p').inner_text())
                page.locator(f'[data-shield-value="{n}"]').tap()
            else:
                n = solve(page.locator('#combat-question .question').inner_text())
                page.locator(f'[data-combat-answer="{n}"]:enabled').tap()
                gained_from_answers += 1
        expect(panel).to_be_visible()
        if case == 'quick':
            # Inspect the first receipt mutations and tap without awaiting the tally.
            assert page.evaluate('victoryTicks[0]') == 0
            assert panel.locator('[data-action="end-battle"]').is_enabled()
            panel.locator('[data-action="end-battle"]').tap()
            page.wait_for_url('**/village-2d/')
            assert save()['gold'] == prior['gold'] + 10
            assert save()['winCount'] == prior['winCount'] + 1 and not errors, errors
            print(f'PASS {width} {case}: Continue does not wait for the tally', flush=True)
            return
        settled = save()
        xp = (17 if mill else 18 if bell else 9) + gained_from_answers
        gold = 4 if bell else 34 if pack else 10
        expect(panel.locator('.vr-money')).to_have_text(f'+{gold} gold')
        expect(panel.locator('.vr-numbers strong')).to_have_text(f'+{xp} XP')
        assert settled['xp'] - prior['xp'] == xp and settled['gold'] - prior['gold'] == gold
        assert settled['winCount'] == prior['winCount'] + 1
        assert [settled[m] for m in ('silver','copper')] == [prior[m] for m in ('silver','copper')]
        if bell:
            assert settled['story']['cottageShadeDefeated'] and not settled['inventory'].get('bellkeeperCharm')
            expect(panel.locator('figcaption')).to_contain_text('Talk to him')
        elif mill:
            assert settled['story']['candlegrinDefeated'] and not settled['inventory'].get('crackedMillBell')
            expect(panel.locator('figcaption')).to_have_text('A cracked bell lies at the Old Mill door.')
        elif pack:
            expect(panel.locator('figcaption')).to_contain_text('notice board')
        else:
            expect(panel.locator('figcaption')).to_have_count(0)
        con = panel.get_by_role('button', name='Continue the adventure')
        expect(con).to_be_in_viewport()
        assert con.bounding_box()['height'] >= 44, (con.bounding_box(),page.evaluate('({width:innerWidth,scale:visualViewport.scale})'))
        target = 160 if level else 130
        balance = settled['xp'] - 130 if level else settled['xp']
        expect(panel.locator('.vr-scale span').last).to_have_text(f'{balance} / {target} XP')
        if level:
            expect(panel.get_by_text('Level up!', exact=True)).to_be_visible()
        if reduced:
            assert page.locator('.vr-coin').first.evaluate("el=>getComputedStyle(el).display") == 'none'
        assert page.evaluate('victoryTicks') == ([xp] if reduced else list(range(xp+1)))
        assert panel.locator('.vr-coin.gold').count() == min(16, 2*gold)
        if not reduced:
            expect(panel.locator('.vr-hero')).to_have_class(re.compile('vr-hero-settle'))
            assert panel.locator('.vr-hero').evaluate("el=>Number(el.style.getPropertyValue('--brace'))") > 1
        if SHOTS:
            SHOTS.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=SHOTS/f'{case}-{width}.png')
        if case in ('pack','story'):
            page.reload(wait_until='domcontentloaded')
        else:
            con.tap()
        if level:
            expect(page.locator('.level-training')).to_be_visible()
            trained = save()
            assert trained['xp'] == settled['xp'] - 130 and trained['level'] == 3
            page.locator('[data-training-choice]').first.tap()
        page.wait_for_url('**/forest-cottage/' if bell else '**/village-2d/', timeout=25000)
        page.reload(wait_until='domcontentloaded')
        expect(panel).to_have_count(0)
        after = save()
        assert after['xp'] == settled['xp'] - (130 if level else 0)
        for name in ('winCount', 'gold', 'silver', 'copper', 'jobProgress'):
            assert after[name] == settled[name], (name, after[name], settled[name])
        if bell:
            # Follow the real next objective after reloading the victory receipt.
            expect(page.locator('#hint')).to_have_text('Talk to Ilya Thorn.')
            approach = page.get_by_role('button', name='Walk there', exact=True)
            if approach.is_visible():
                approach.tap()
            page.get_by_role('button', name='Talk to Ilya Thorn', exact=True).tap(timeout=25000)
            ilya = page.get_by_role('dialog')
            reward_line = ilya.inner_text()
            assert 'I’m Ilya Thorn again!' in reward_line and '+12 XP · +8 gold · Listening Bell' in reward_line, reward_line
            workshop = ilya.get_by_role('button', name='Find the Workshop', exact=True)
            expect(workshop).to_be_in_viewport()
            if SHOTS:
                page.screenshot(path=SHOTS/f'ilya-after-bellwraith-{width}.png')
            claimed = save()
            assert claimed['story']['cottageComplete'] and claimed['inventory']['bellkeeperCharm']
            assert claimed['xp'] == after['xp'] + 12 and claimed['gold'] == after['gold'] + 8
            assert claimed['winCount'] == after['winCount']
            workshop.tap()
            page.wait_for_url(re.compile(r'/village-2d/(?:\?|$)'), wait_until='domcontentloaded', timeout=12000)
            expect(page.get_by_role('button', name='Follow road to Alchemist’s Workshop', exact=True)).to_be_visible(timeout=25000)
            assert all(save()[key] == claimed[key] for key in ('xp','gold','winCount','inventory'))
            print(f'PASS {width}×{height}: Ilya’s separate reward and Workshop objective follow the real battle', flush=True)
        if mill:
            page.locator('#interact').tap()
            bell = page.get_by_role('button',name='Pick up the cracked bell',exact=True)
            expect(bell).to_be_in_viewport()
            page.locator('.mill-bell-art').evaluate('(img)=>img.decode()')
            stairs=page.get_by_role('button',name='Take the stairs under the waterwheel',exact=True)
            if width == 320:
                expect(stairs).to_be_in_viewport()
                expect(stairs).to_have_class('primary')
                expect(bell).not_to_have_class('primary')
            else:
                expect(stairs).to_have_count(0)
                expect(bell).to_have_class('primary')
            if SHOTS:
                page.screenshot(path=SHOTS/f'mill-door-{width}.png')
            bell.tap()
            expect(page.get_by_role('heading',name='Cracked mill bell found')).to_be_visible()
            expect(page.get_by_text('+2 XP · Pack → Finds',exact=True)).to_be_visible()
            expect(page.get_by_role('button',name='Continue',exact=True)).to_be_in_viewport()
            assert save()['inventory']['crackedMillBell'] and save()['xp'] == after['xp'] + 2
            if width == 320:
                shortcut=page.get_by_role('button',name='View in Pack',exact=True)
                expect(shortcut).to_be_in_viewport()
                shortcut.tap()
                pack=page.get_by_role('dialog',name='Hero collection and equipment')
                item=pack.get_by_role('button',name='Owned Cracked mill bell')
                expect(item).to_be_visible()
                item.tap()
                expect(pack.get_by_role('heading',name='Cracked mill bell',exact=True)).to_be_visible()
                pack.get_by_role('button',name='Close inventory').tap()
                expect(pack).not_to_be_visible()
                expect(page.locator('#interact')).to_be_focused()
            else:
                page.get_by_role('button',name='Continue',exact=True).tap()
            page.reload(wait_until='domcontentloaded')
            page.locator('#interact').tap()
            expect(bell).to_have_count(0)
            if width == 320:
                expect(stairs).to_have_class('primary')
            assert save()['inventory']['crackedMillBell'] and save()['xp'] == after['xp'] + 2
        assert not errors, errors
        print(f'PASS {width}×{height} {case}: {expected}, +{xp} XP, +{gold} gold; '
              f'{prior["xp"]} → {after["xp"]} XP, {prior["gold"]} → {after["gold"]} gold', flush=True)


def run(width, base):
    with sync_playwright() as pw:
        opts = dict(executable_path=os.getenv('WM_CHROME'))
        if home := os.getenv('WM_TRUST_HOME'):
            opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': home})
        browser = pw.chromium.launch(**opts)
        for case in os.getenv('WM_VICTORY_CASES', 'road pack story level quick mill abandon defeat retry').split():
            exercise(browser, base, width, case)
        browser.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(ROOT))) as host:
        Thread(target=host.serve_forever,daemon=True).start()
        with ThreadPoolExecutor(max_workers=2) as pool:
            tasks = [pool.submit(run,w,os.getenv('WM_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')) for w in (393,320)]
            for task in tasks:
                task.result()
