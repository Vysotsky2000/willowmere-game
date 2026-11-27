"""Read Willowmere's longer story passages in Russian via normal touch controls."""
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
PREF = 'willowmere-story-language-v1'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def play(browser, base, width, height):
    ctx = browser.new_context(viewport={'width':width, 'height':height},
        is_mobile=True, has_touch=True, reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    seed = {'started':True, 'className':'Fighter', 'hp':4, 'gold':9, 'xp':12, 'horrorQuiet':True,
            'story':{'healerRescued':True, 'villagerFlowerAsked':True},
            'inventory':{'lastMorningLetter':True, 'searchAldenNote':True},
            'villagePosition':{'x':201,'y':429,'face':'up'}}
    page.add_init_script(f"""if(!sessionStorage.ruTest){{
      sessionStorage.ruTest=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
    }}""")
    def save():
        return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
    def unchanged():
        result=save()
        assert all(result.get(k)==seed[k] for k in ('xp','gold','hp'))
        assert all(result['story'].get(k)==v for k,v in seed['story'].items())
        assert not any(v for k,v in result['story'].items() if k not in seed['story'])
        assert all(result['inventory'].get(k)==v for k,v in seed['inventory'].items())
        assert not any(v for k,v in result['inventory'].items() if k not in seed['inventory'])
    def russian():
        button(page, 'Читать по-русски').tap()
    def archive():
        page.locator('#character').tap(timeout=45000)
        button(page, 'Willowmere Letters').tap()

    page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
    page.locator('#interact').tap(timeout=45000)
    words=page.locator('.quest-speech')
    expect(words).to_contain_text('Thank you for helping me')
    russian()
    expect(words).to_have_attribute('lang','ru')
    expect(words).to_contain_text('Принеси сюда один целый цветок')
    expect(words).to_contain_text('I’ll visit Garrick’s garden')
    expect(button(page, 'I’ll visit Garrick’s garden')).to_be_visible()
    assert save() == seed
    if folder := os.getenv('WM_RUSSIAN_SHOTS'):
        page.wait_for_timeout(250)
        page.screenshot(path=Path(folder)/f'{width}-nell-russian.png')
    button(page, 'I’ll visit Garrick’s garden').tap()
    archive()
    button(page, 'Alden’s doorstep note').tap()
    expect(page.get_by_role('heading',name='Записка Олдена у порога')).to_be_visible()
    expect(page.get_by_text('На полях:')).to_be_visible()
    expect(page.locator('.letter-scroll-ink')).to_contain_text('блюдце для Мотылька')
    button(page, 'Back to letters').tap()
    button(page, 'Letter from the Last Morning').tap()
    expect(page.locator('.letter-scroll-ink')).to_contain_text('все тени разом повернулись')
    assert page.locator('#sheet-close').evaluate("""e=>{
      const r=e.getBoundingClientRect();return document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)===e;
    }"""), 'the translated scroll must not block Close'
    if folder := os.getenv('WM_RUSSIAN_SHOTS'):
        page.wait_for_timeout(250)
        page.screenshot(path=Path(folder)/f'{width}-letter-russian.png')
    page.reload(wait_until='domcontentloaded',timeout=65000)
    archive()
    button(page, 'Letter from the Last Morning').tap()
    expect(page.locator('.letter-scroll-ink')).to_have_attribute('lang','ru')
    button(page, 'Read in English').tap()
    expect(page.locator('.letter-scroll-ink')).to_contain_text('every shadow turned at once')
    unchanged()

    if width==393:
        page.goto(base+'/west-cottage/',wait_until='domcontentloaded',timeout=65000)
        page.keyboard.down('ArrowUp')
        button(page, 'Speak to Nell').wait_for(timeout=45000)
        page.keyboard.up('ArrowUp')
        button(page, 'See the sunrise again').tap()
        page.locator('.dawn-story').evaluate('(i)=>i.decode()')
        russian()
        expect(page.locator('#words')).to_have_text('«Солнце не село. Кто-то заслонил его свет».')
        button(page, 'Read the letter').tap()
        expect(page.get_by_role('heading',name='Письмо о последнем рассвете')).to_be_visible()
        expect(page.locator('#words')).to_contain_text('первый удар колокола')
        unchanged()
    assert not errors, errors
    ctx.close()
    print(f'PASS {width}px: Russian in long dialogue and letters, persistent toggle, unchanged English controls and save')


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_RUSSIAN_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):play(browser,base,w,h)
    browser.close()
