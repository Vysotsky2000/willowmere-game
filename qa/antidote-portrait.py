"""Play the herb request, two campsite pickups, measuring bench and Pack on disposable saves."""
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


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def run(browser, base, width, height):
    # The hero has just returned from a venomous bite and already found the campsite.
    hero = dict(started=True, className='Fighter', level=5, hp=7, maxHp=12,
                stats={}, skills={}, feats=[], gold=24, inventory={'gardenSurveySketch': True},
                roamWins=7, streetWins=7, winCount=7, horrorQuiet=True, poisonTurns=2,
                villagePosition={'x': 534, 'y': 921, 'face': 'up'}, story={
                    'healerRescued': True, 'cottageComplete': True, 'alchemistWorkshopComplete': True,
                    'alchemistSearch': {'rescued': True}, 'firstNightWarningSeen': True,
                    'firstBattleLootClaimed': True})
    if width == 320:
        hero['alchemy'] = {'taught': True, 'batches': 4}
    with browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True) as ctx:
        ctx.add_init_script("if (!sessionStorage.antidoteQA) {sessionStorage.antidoteQA=1;" +
                            "localStorage.setItem('willowmere-selected-character-v1','1');" +
                            f"localStorage.setItem('{KEY}',{json.dumps(json.dumps(hero))});}}")
        p = ctx.new_page()
        p.set_default_timeout(12000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        def state():
            return p.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
        def button(label):
            return p.get_by_role('button', name=label, exact=True)
        def bench():
            p.locator('#brew-potion').tap()
            expect(p.locator('.brew-book')).to_be_visible(timeout=18000)
        def shot(name):
            if folder := os.getenv('WM_QA_SHOTS'):
                path = Path(folder)
                path.mkdir(parents=True, exist_ok=True)
                p.screenshot(path=str(path / f'{width}-{name}.png'))

        p.goto(base+'/alchemist-workshop/')
        p.locator('#workshop-help').tap()
        button('Antidote recipe').tap()
        expect(p.locator('.brew-camp img')).to_be_visible(timeout=18000)
        button('Gather the herbs').tap()
        assert state()['alchemy']['antidoteQuest'] == 'gathering'
        shot('antidote-clue')
        button('Leave the bench').tap()
        p.locator('#leave').tap()
        p.wait_for_url('**/village-2d/')
        for herb in ['Pick wild mint', 'Pick chamomile']:
            p.get_by_text('Search the campsite',exact=True).tap()
            button(herb).tap()
            if herb == 'Pick wild mint':
                p.reload()
        assert state()['inventory']['wildMint'] == state()['inventory']['chamomile'] == 1
        expect(p.get_by_text('Both herbs found. Return to the Alchemist’s bench.')).to_be_visible()
        # Return through the normal room entry. Village walking is exercised by the road QA.
        p.goto(base+'/alchemist-workshop/')
        bench()
        button('Antidote recipe' if width == 393 else 'Antidote · Show the herbs').tap()
        button('Show him the herbs').tap()
        expect(p.locator('.brew-feedback')).to_contain_text('recipe learned')
        p.reload()
        bench()
        if width == 393:
            button('Brew Antidote').tap()
        else:
            p.locator('.brew-recipe').filter(has_text='Antidote').tap()
        expect(p.locator('.brew-antidote')).to_be_visible()
        amounts = p.locator('.brew-amounts button')
        goal = int(re.search(r'\d+', p.locator('.brew-question').inner_text())[0])
        first = int(re.search(r'\d+', p.locator('.first strong').inner_text())[0])
        correct = f'{goal-first} mL'
        for b in amounts.all():
            box = b.bounding_box()
            assert box and 0 <= box['x'] and box['x']+box['width'] <= width and box['height'] >= 44
        shot('antidote-bench')
        next(b for b in amounts.all() if b.inner_text() != correct).tap()
        assert state()['inventory']['wildMint'] == 1
        button(correct).tap()
        expect(button('Open Pack · Potions')).to_be_visible()
        assert 'wildMint' not in state()['inventory'] and 'chamomile' not in state()['inventory']
        assert state()['alchemy']['bottles']['antidote'] == 1
        p.wait_for_timeout(900)
        shot('antidote-bottled')
        button('Open Pack · Potions').tap()
        button('Drink Antidote').tap()
        expect(p.locator('.wmi-notice')).to_contain_text('poison clears')
        p.reload()
        assert 'poisonTurns' not in state() and state()['hp'] == hero['hp']
        assert state()['alchemy']['bottles']['antidote'] == 0
        assert state()['alchemy'].get('taught') == hero.get('alchemy', {}).get('taught')
        assert not errors, errors
        print(f'PASS {width}×{height}: request, campsite gathering, reloaded herb quest, wrong/correct pour, single dose, poison cured, bite HP preserved.', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
        for w, h in [(393, 852), (320, 680)]:
            run(browser, f'http://127.0.0.1:{host.server_port}', w, h)
        browser.close()
