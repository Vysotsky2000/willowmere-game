"""Touch test for exact wrong-pair feedback through the live two-phase duel."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(os.getenv('WM_DUEL_ROOT', str(Path(__file__).resolve().parents[1])))
KEY = 'math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_DUEL_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    seed = {'started': True, 'className':'Fighter','skills':{'Ride':1},'level':4, 'story': dict.fromkeys(('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete','alchemistWorkshopComplete','gardenRootsComplete'),True), 'inventory': {'millRootToken': True, 'gardenSurveySketch': True}, 'villagePosition':{'x':926,'y':721,'face':'up'}, 'xp':17, 'gold':9, 'hp':3}
    for width, height in ((393, 852), (320, 680)):
        if width==320:seed['story']['sisterCompass']=True
        ctx = browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,reduced_motion='reduce' if width==320 else 'no-preference')
        page = ctx.new_page()
        errors = []
        page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
          sessionStorage.wmSeeded=1;
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}""")
        page.goto(base+'/sluice-warden/',wait_until='domcontentloaded',timeout=65000)
        def button(name):
            return page.get_by_role('button',name=name,exact=True)
        def read():
            return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        def product(text):
            a,b=map(int,text.split('×'))
            return a*b
        status = page.locator('#duel-status')
        strength = page.locator('#warden-health')
        eqs = page.locator('#equations button')
        nums = page.locator('#products button')
        expect(status).to_have_text('Roots choke the watergate. The Warden guards it.')
        expect(page.get_by_text('Match 8 pairs to let the water through. No timer.', exact=True)).to_be_in_viewport()
        expect(button('Begin the duel')).to_be_in_viewport()
        button('Begin the duel').tap()
        expect(status).to_have_text('Match a problem to its answer.')
        expect(eqs).to_have_count(3)
        if os.getenv('WM_WRONG_SHOTS'):
            page.add_style_tag(content='html{filter:grayscale(1)} button{-webkit-tap-highlight-color:transparent}')
        # Snapshot red cards synchronously in the real click event before the short flash fades.
        page.evaluate("""()=>{window.wmWrongCards=[];document.querySelector('#match-table').addEventListener('click',()=>{
            const a=Array.from(document.querySelectorAll('#match-table button.wrong'),b=>{
                const mark=getComputedStyle(b,'::after');
                return [b.dataset.sluiceSide,b.textContent, mark.content==='\"\"'&&mark.backgroundImage.includes('45deg')&&mark.backgroundImage.includes('-45deg')];
            });
            if(a.length)window.wmWrongCards=a;
        });}""")
        wrong_equation = eqs.first.inner_text()
        wrong_product = next(v for v in nums.all_text_contents() if int(v)!=product(wrong_equation))
        for order, (first, second) in enumerate(((button(wrong_equation),button(wrong_product)),(button(wrong_product),button(wrong_equation)))):
            first.tap()
            expect(first).to_have_attribute('aria-pressed','true')
            expect(status).to_have_text('Tap its answer.' if order == 0 else 'Tap its problem.')
            second.tap()
            expect(status).to_contain_text('Not a match')
            colored = page.evaluate('window.wmWrongCards')
            assert len(colored)==2 and {tuple(x) for x in colored}=={('equation',wrong_equation,True),('product',wrong_product,True)}, colored
            if order==0 and os.getenv('WM_WRONG_SHOTS'):
                page.locator('#match-table').screenshot(path=f'{os.environ["WM_WRONG_SHOTS"]}-{width}.png')
            assert strength.evaluate('el=>el.value') == 8
            assert read() == seed
            expect(page.locator('#match-table button.wrong')).to_have_count(0)
            # Clearing feedback must not move a focused card to the end
            # of its column or leave a keyboard player on the page body.
            expect(second).to_be_focused()
            page.keyboard.press('Enter')
            expect(second).to_have_attribute('aria-pressed','true')
            page.keyboard.press('Escape')
            expect(second).to_have_attribute('aria-pressed','false')
            expect(second).to_be_focused()
        # Retrying immediately does not wait on the visual cue's timer.
        button(wrong_equation).tap()
        button(wrong_product).tap()
        button(wrong_equation).tap()
        expect(button(wrong_equation)).to_have_attribute('aria-pressed','true')
        expect(page.locator('#match-table button.wrong')).to_have_count(0)
        button(wrong_equation).tap()
        def finish(practice=False):
            seen=set()
            for phase in (1,2):
                for hit in range(4):
                    answers=set(map(int,nums.all_text_contents()))
                    assert len(answers)==3 and answers.isdisjoint(seen), (answers,seen)
                    seen.update(answers)
                    equation = eqs.first.inner_text()
                    answer = str(product(equation))
                    if hit%2:
                        button(answer).tap()
                        button(equation).tap()
                    else:
                        button(equation).tap()
                        button(answer).tap()
                    assert strength.evaluate('el=>el.value') == 8-(phase-1)*4-hit-1
                    if phase==1 and hit==0:
                        before = (eqs.all_text_contents(), nums.all_text_contents(), read())
                        button('Leave').tap()
                        warning = page.get_by_role('dialog', name='Leave the duel?')
                        expect(warning).to_be_visible()
                        expect(warning).to_contain_text('You’ll start the duel again.')
                        expect(button('Keep fighting')).to_be_focused()
                        if shot_dir := os.getenv('WM_SLUICE_LEAVE_SHOTS'):
                            page.screenshot(path=Path(shot_dir)/f'{width}-stay.png')
                        if width==320:
                            page.keyboard.press('Escape')
                        else:
                            button('Keep fighting').tap()
                        expect(warning).not_to_be_visible()
                        expect(button('Leave')).to_be_focused()
                        assert strength.evaluate('el=>el.value')==7
                        assert before == (eqs.all_text_contents(), nums.all_text_contents(), read())
                if phase==1:
                    expect(page.get_by_text('Break the roots’ grip. Match four more pairs.', exact=True)).to_be_in_viewport()
                    button('Begin phase two').tap()
            expect(status).to_have_text('Practice complete · No new rewards.' if practice else 'Chapter complete · The watergate opens')
            expect(page.locator('#phase-label')).to_have_text('Practice complete' if practice else 'Gate unsealed')
        finish()
        expect(page.locator('#mill-payoff')).to_be_visible()
        expect(page.locator('#duel-transition')).to_contain_text('The water tore the roots loose.')
        expect(page.locator('#duel-transition')).not_to_contain_text('sister')
        rewards=page.get_by_role('list',name='New rewards')
        expect(rewards).to_contain_text('Mill Gatekeeper')
        expect(rewards).to_contain_text('Pack · Badges')
        expect(rewards).to_contain_text('Sluice seal')
        expect(rewards).to_contain_text('Pack · Finds')
        rewards.locator('img').evaluate('(image)=>image.decode()')
        expect(button('Return to the Old Mill')).to_be_in_viewport()
        if os.getenv('WM_VICTORY_SHOTS'):
            page.locator('#mill-payoff').evaluate('el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished))')
            page.screenshot(path=f'{os.environ["WM_VICTORY_SHOTS"]}-{width}.png')
        got=read()
        assert got['story']=={**seed['story'],'sluiceWardenDefeated':True}
        assert got['inventory']=={**seed['inventory'],'sluiceSeal':True}
        for field in ('xp','gold','hp','skills'):
            assert got[field]==seed[field], (field,got[field])
        visit=button('See Garrick’s lamp')
        expect(visit).to_be_in_viewport()
        assert visit.bounding_box()['height']>=44
        visit.tap()
        expect(page.locator('.garden-wall.lamp-restored')).to_be_visible(timeout=30000)
        expect(page.locator('.garden-words')).to_contain_text('I can see my steps again')
        page.goto(base+'/sluice-warden/',wait_until='domcontentloaded',timeout=65000)
        expect(status).to_contain_text('Replay the duel for practice.')
        replay_saved = read()
        assert replay_saved['story']['sluiceWardenDefeated'] and replay_saved['inventory']['sluiceSeal']
        assert replay_saved['gold']==got['gold'] and replay_saved['xp']==got['xp']
        button('Begin practice duel').tap()
        finish(practice=True)
        expect(rewards).to_have_count(0)
        expect(visit).to_have_count(0)
        assert read()==replay_saved
        # Check the practice completion exit at both widths, and start one
        # more practice at 320px to exercise re-entry and abandonment.
        button('Return to the Old Mill').tap()
        if width==320:
            expect(page).to_have_url(base+'/village-2d/')
            page.goto(base+'/sluice-warden/',wait_until='domcontentloaded',timeout=65000)
            button('Begin practice duel').tap()
            equation = eqs.first.inner_text()
            button(equation).tap()
            button(str(product(equation))).tap()
            expect(strength).to_have_attribute('value','7')
            button('Leave').tap()
            warning = page.get_by_role('dialog', name='Leave the duel?')
            expect(warning).to_be_visible()
            warning.get_by_role('button',name='Leave duel').tap()
        expect(page).to_have_url(base+'/village-2d/')
        page.locator('.wmi-open').tap()
        page.locator('[data-wmi-tab="keepsakes"]').tap()
        expect(page.locator('[data-wc-id="sluiceSeal"]')).to_be_visible()
        page.locator('[data-wmi-tab="badges"]').tap()
        expect(page.locator('[data-wc-id="mill-gatekeeper"]')).to_be_visible()
        assert not errors,errors
        ctx.close()
        print(f'PASS {width}px: only the two chosen cards flash; both selection orders, no wrong-answer penalty, two phases, one seal, and replay.')
    browser.close()
