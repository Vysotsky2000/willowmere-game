"""Inspect the actual browser's installability and the same-profile app entry."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urljoin
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    launch=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**launch)
    base=os.getenv('WM_INSTALL_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    with browser.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True) as ctx:
        page=ctx.new_page()
        state=dict(started=True,xp=31,gold=89,level=3,story={'shopDoorOpen':True,'forgeRescue':'free'},
                   villagePosition={'x':602,'y':803,'face':'up'})
        page.add_init_script(f"""if(!localStorage.getItem('{KEY}')){{
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
        }}""")
        page.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=30000)
        expect(page.locator('#world')).to_have_attribute('data-hero','602,803',timeout=30000)
        cdp=ctx.new_cdp_session(page)
        details=cdp.send('Page.getAppManifest')
        manifest=json.loads(details['data'])
        assert not details['errors'], details['errors']
        assert (manifest['start_url'],manifest['scope'],manifest['display'])==('/village-2d/','/','fullscreen')
        install=cdp.send('Page.getInstallabilityErrors')['installabilityErrors']
        assert not install, install
        page.goto(urljoin(base,manifest['start_url']),wait_until='domcontentloaded',timeout=30000)
        expect(page.locator('#world')).to_have_attribute('data-hero','602,803',timeout=30000)
        page.locator('#interact').tap()
        expect(page).to_have_url(base+'/shop/',timeout=30000)
        save=page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
        assert (save['xp'],save['gold'])==(31,89)
        print('PASS Chromium manifest installability, fullscreen start URL and same-profile normal save through shop; physical install not emulated')
    browser.close()
