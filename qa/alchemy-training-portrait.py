"""Spend a real skill rank and brew its two-bottle batch on a disposable save."""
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


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_ALCHEMY_RANK_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for size, rank, level, recipe, ingredient in [
        ((393, 852), 1, 3, 'Mending', 'gardenVegetables'),
        ((320, 680), 2, 5, 'Frostward', 'wildMint'),
    ]:
        with browser.new_context(viewport=dict(width=size[0], height=size[1]), has_touch=True, is_mobile=True, reduced_motion='reduce' if rank==2 else 'no-preference') as ctx:
            p = ctx.new_page()
            p.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            state = dict(started=True, className='Fighter', hp=5, maxHp=10, xp=0, level=level,
                         skills={'Alchemy': rank-1} if rank>1 else {},
                         pendingLevel={'training':'alternating','die':10,'roll':5,'gain':2,'con':1},
                         inventory={ingredient: 1}, alchemy={'taught':True,'batches':1,'bottles':{}},
                         horrorQuiet=True, story={'alchemistSearch':{'rescued':True},'alchemistWorkshopComplete':True})
            p.add_init_script(f"""if (!sessionStorage.wmAlchemyTraining) {{
              sessionStorage.wmAlchemyTraining='1';
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
            }}""")
            save = lambda: p.evaluate("k=>JSON.parse(localStorage.getItem(k))",KEY)
            p.goto(base+'/combat/?villageLevel=1',wait_until='domcontentloaded',timeout=45000)
            choice = p.locator('[data-training-choice="skill/Alchemy"]')
            expect(choice).to_contain_text(recipe)
            assert choice.bounding_box()['height'] >= 44
            choice.tap()
            p.wait_for_url('**/village-2d/',timeout=25000)
            assert save()['skills']['Alchemy'] == rank and not save().get('pendingLevel')
            p.goto(base+'/alchemist-workshop/',wait_until='domcontentloaded',timeout=45000)
            p.locator('#brew-potion').tap()
            brew = p.locator('.brew-recipe').filter(has_text=recipe+' Potion')
            expect(brew).to_contain_text('Makes 2 bottles')
            assert brew.bounding_box()['height'] >= 44
            if shots := os.getenv('WM_QA_SHOTS'):
                p.screenshot(path=str(Path(shots)/f'{size[0]}-brew.png'))
            brew.tap()
            extra = p.locator('.brew-extra-bottle')
            expect(extra).to_have_css('opacity','0')
            target=int(re.search(r'\d+',p.locator('.brew-question').inner_text()).group())
            initial=int(re.search(r'\d+',p.locator('.brew-measure.first strong').inner_text()).group())
            correct=target-initial
            amounts={int(a.split()[0]):a for a in p.locator('.brew-amounts button').all_inner_texts()}
            bench=p.locator('.brew-bench')
            for n,label in amounts.items():
                if n==correct:
                    continue
                p.get_by_role('button',name=label,exact=True).tap()
                stage='over' if n>correct else 'under'
                expect(bench).to_have_attribute('data-stage',stage)
                expect(p.locator('.brew-measure.second strong')).to_have_text(label)
                expect(p.locator('.brew-feedback')).to_contain_text('smaller' if stage=='over' else 'larger')
                assert save()['inventory'][ingredient]==1
                assert not save()['alchemy']['bottles'].get(recipe.lower())
                if shots:
                    p.screenshot(path=str(Path(shots)/f'{size[0]}-{stage}.png'))
            p.get_by_role('button',name=f'{correct} mL',exact=True).tap()
            expect(p.locator('.brew-feedback')).to_contain_text('Two doses in Pack')
            expect(p.locator('.brew-output-label')).to_have_text('2 bottles')
            expect(p.get_by_role('button',name='Open Pack · Potions',exact=True)).to_be_focused()
            expect(p.locator('.brew-return')).to_have_count(0)
            expect(extra).to_have_css('opacity','1',timeout=4000)
            extra.evaluate('img => img.decode()')
            primary = p.locator('.brew-bottle img')
            expect(primary).to_have_css('opacity','1',timeout=4000)
            bounds, first, second = p.locator('.brew-bench').bounding_box(), primary.bounding_box(), extra.bounding_box()
            assert bounds['x'] <= first['x'] < second['x'] and second['x']+second['width'] <= bounds['x']+bounds['width']
            if shots:
                p.screenshot(path=str(Path(shots)/f'{size[0]}-bottled.png'))
            p.get_by_role('button',name='Open Pack · Potions',exact=True).tap()
            expect(p.locator('[data-wmi-drink="'+recipe.lower()+'"]')).to_be_visible()
            assert ingredient not in save()['inventory']
            assert save()['alchemy']['bottles'][recipe.lower()] == 2
            p.get_by_role('button',name='Hero',exact=True).tap()
            expect(p.locator('.wc-skills')).to_contain_text(f'Alchemy Rank {rank}')
            p.reload(wait_until='domcontentloaded')
            assert save()['alchemy']['bottles'][recipe.lower()] == 2
            print(f'PASS {size[0]}: train Alchemy {rank} and brew {recipe} ×2 with one ingredient',flush=True)
    browser.close()
