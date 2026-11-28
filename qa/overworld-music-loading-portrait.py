"""Exercise the original village soundtrack without pulling it into cold map startup."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TRACK = '/assets/willowmere-overworld-theme.mp3'
POSITION = 'willowmere-overworld-music-position-v1'
PREFERENCE = 'willowmere-overworld-music-enabled-v1'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def play(browser, base, width, height, muted):
    with browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True) as ctx:
        page = ctx.new_page()
        media_requests, errors = [], []
        page.on('request', lambda r: media_requests.append(r.url) if TRACK in r.url else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(f"""
          localStorage.setItem('willowmere-selected-character-v1','1');
          localStorage.setItem('math-quest-willowmere-v3',JSON.stringify({{started:true,horrorQuiet:true}}));
          localStorage.setItem('{PREFERENCE}',{json.dumps('0' if muted else '1')});
          if(!sessionStorage.wmMusicFixture){{
            sessionStorage.wmMusicFixture=1;
            sessionStorage.setItem('{POSITION}','17.5');
          }}
          const nativePlay=HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play=function(...a){{
            if(this.src.includes('{TRACK}'))window.wmTestTheme=this;
            return nativePlay.apply(this,a);
          }};
        """)
        page.goto(base + '/village-2d/', wait_until='domcontentloaded', timeout=60000)
        page.locator('#village-map:enabled').wait_for(timeout=30000)
        prompt = 'Turn on village music' if muted else 'Play village music'
        expect(page.get_by_role('button', name=prompt)).to_be_visible()
        assert not media_requests
        if muted:
            page.locator('#village-map').tap()
            page.locator('#sheet-close').tap()
            expect(page.get_by_role('button', name=prompt)).to_be_visible()
            assert not media_requests
        else:
            page.reload(wait_until='domcontentloaded', timeout=60000)
            expect(page.get_by_role('button', name=prompt)).to_be_visible()
            assert not media_requests
            assert page.evaluate(f"sessionStorage.getItem('{POSITION}')") == '17.5'
        page.get_by_role('button', name=prompt).tap()
        page.wait_for_function("window.wmTestTheme?.readyState>=2 && !wmTestTheme.paused && wmTestTheme.currentTime>=17.5", timeout=30000)
        assert media_requests
        expect(page.get_by_role('button', name='Turn off village music')).to_be_visible()
        page.get_by_role('button', name='Turn off village music').tap()
        assert page.evaluate('wmTestTheme.paused')
        expect(page.get_by_role('button', name='Turn on village music')).to_be_visible()
        assert not errors, errors
        print(f"PASS {width}px ({'muted' if muted else 'enabled'}): no cold track request, plays original from saved point, mute works.", flush=True)


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    launch = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        launch.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**launch)
    base = os.getenv('WM_MUSIC_URL', f'http://127.0.0.1:{server.server_port}').rstrip('/')
    play(browser, base, 320, 680, False)
    play(browser, base, 393, 852, True)
    browser.close()
