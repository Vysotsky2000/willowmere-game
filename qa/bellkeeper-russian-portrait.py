"""Follow the English controls after reading Ilya's longer passages in Russian."""
import json
import os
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


def play(browser, base, width, height):
    ctx = browser.new_context(viewport={'width':width, 'height':height}, is_mobile=True,
                              has_touch=True, reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    seed = {'started':True, 'className':'Fighter', 'gold':12, 'xp':17, 'hp':4,
            'story':{'outfitterQuestComplete':True, 'cottageVisited':width==320},
            'cottagePosition':{'x':286, 'y':494, 'face':'up'}}
    page.add_init_script(f"""if(!sessionStorage.ruBellSetup){{
      sessionStorage.ruBellSetup=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
    }}""")
    def button(name):
        return page.get_by_role('button',name=name,exact=True)
    def save():
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    page.goto(base+'/forest-cottage/',wait_until='domcontentloaded',timeout=65000)
    story=page.locator('#dialog-text')
    if width==393:
        expect(story).to_contain_text('Remember my name.')
        button('Читать по-русски').tap()
        expect(story).to_contain_text('Search the workshop')
        button('Search the workshop').tap()
    button('Read workbench journal').tap(timeout=45000)
    if width==320:
        expect(story).to_contain_text('The clock stopped at midnight')
        button('Читать по-русски').tap()
    awarded=save()
    assert awarded['xp']==19 and awarded['story']['cottageJournalRead']
    expect(story).to_have_attribute('lang','ru')
    expect(story).to_contain_text('Turn the page')
    beat=page.locator('.name-memory')
    expect(beat.locator('[data-bubble=spirit]')).to_have_text('Give me your name.')
    expect(beat.locator('[data-bubble=mara]')).to_have_text('Mara')
    expect(beat).to_be_in_viewport()
    assert button('Watch the shadow').bounding_box()['height'] >= 44
    if folder:=os.getenv('WM_BELL_RU_SHOTS'):
        page.screenshot(path=Path(folder)/f'{width}-name-ask.png')
    button('Watch the shadow').tap()
    expect(page.get_by_role('heading',name='Воспоминание на странице')).to_be_visible()
    expect(beat.locator('[data-bubble=mara]')).to_have_text('…')
    expect(beat.locator('[data-letters]')).to_have_text('MARA')
    expect(story).to_have_text('Дух забирает её имя.')
    if folder:=os.getenv('WM_BELL_RU_SHOTS'):
        page.screenshot(path=Path(folder)/f'{width}-name-stolen.png')
    button('Ring the bell').tap()
    expect(beat.get_by_role('img',name='A ringing bell')).to_be_visible()
    expect(beat.locator('[data-bubble=mara]')).to_have_text('Mara')
    expect(beat.locator('[data-letters]')).to_have_count(0)
    assert save() == awarded
    button('Back to the journal').tap()
    expect(beat.locator('[data-bubble=spirit]')).to_have_text('Give me your name.')
    button('Turn the page').tap()
    expect(beat).to_have_count(0)
    expect(page.get_by_role('heading',name='Последнее предупреждение')).to_be_visible()
    expect(story).to_contain_text('Чтобы вернуть украденное имя')
    expect(story).to_have_attribute('lang','ru')
    assert story.evaluate('(e)=>e.clientWidth>=215 && e.scrollWidth<=e.clientWidth+1')
    if folder:=os.getenv('WM_BELL_RU_SHOTS'):
        page.wait_for_timeout(250)
        page.screenshot(path=Path(folder)/f'{width}-bell-ru.png')
    button('Read in English').tap()
    expect(story).to_contain_text('The mirror began to speak with my voice.')
    expect(story).to_have_attribute('lang','en')
    button('Close the journal').tap()
    expect(page.locator('#hint')).to_have_text('Examine the stopped clock.')
    page.reload(wait_until='domcontentloaded',timeout=65000)
    button('Read workbench journal').tap(timeout=45000)
    expect(story).to_contain_text('The clock stopped at midnight')
    again=save()
    assert again['xp']==awarded['xp'] and again['gold']==awarded['gold']
    assert again['story']==awarded['story'] and again['inventory']==awarded['inventory']
    assert not errors, errors
    ctx.close()
    print(f'PASS {width}px: real next controls, Russian journal, printable layout, English restore, same progression')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_BELL_RU_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)): play(browser,base,w,h)
    browser.close()
