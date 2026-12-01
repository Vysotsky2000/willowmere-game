"""The Dressing Room can recover a temporary module fault without restarting."""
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

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_DRESS_RETRY_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    for size, fault in [((393, 852), 'view'), ((320, 680), 'art')]:
        with browser.new_context(viewport=dict(width=size[0], height=size[1]), has_touch=True, is_mobile=True) as ctx:
            page = ctx.new_page()
            page.on('response', lambda r: os._exit(49) if r.status == 429 else None)
            urls = []
            def interrupt(route):
                urls.append(route.request.url)
                route.abort() if len(urls) == 1 else route.continue_()
            page.route(f'**/assets/dressing-room/{fault}.mjs*', interrupt)
            seed = dict(started=True, className='Fighter', hp=4, maxHp=4, gold=12, xp=0)
            page.add_init_script(f"""if(!sessionStorage.wmRetryFixture){{
              sessionStorage.wmRetryFixture='1';
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
            }}""")
            page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=45000)
            key = page.evaluate('key=>localStorage.getItem(key)', KEY)
            click = lambda name: page.get_by_role('button', name=name, exact=True).tap()
            click('Open hero collection and equipment')
            click('Dressing Room')
            expect(page.get_by_text('The portrait could not load.')).to_be_visible(timeout=12000)
            click('Try again')
            content = page.locator('#wmi-content')
            expect(content.locator('.dress-frame')).to_be_visible(timeout=9000)
            assert len(urls) == 2 and urls[0] != urls[1], urls
            content.locator('.dress-frame img[data-item=hero]').evaluate('img => img.decode()')
            assert page.evaluate('key=>localStorage.getItem(key)', KEY) == key
            print(f'PASS {size[0]}: {fault} network fault, in-place retry, save unchanged', flush=True)
    browser.close()
