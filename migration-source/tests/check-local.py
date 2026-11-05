import http.server, socketserver, threading, os, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
os.chdir(ROOT)
with socketserver.TCPServer(('127.0.0.1',0),Quiet) as server:
    t=threading.Thread(target=server.serve_forever,daemon=True);t.start();port=server.server_address[1]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        context=browser.new_context(viewport={'width':393,'height':852},device_scale_factor=1)
        page=context.new_page();errors=[];requests=[]
        page.on('pageerror',lambda ex:errors.append(str(ex)))
        page.on('requestfailed',lambda r:requests.append(r.url))
        start=time.monotonic()
        try:
            
            def serve(route):
                from urllib.parse import urlparse, unquote
                path=urlparse(route.request.url).path.lstrip('/')
                if '..' in Path(path).parts: return route.fulfill(status=403,body='forbidden')
                target=ROOT/path
                if not target.exists(): return route.fulfill(status=404,body='missing')
                mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'}.get(target.suffix,'application/octet-stream')
                return route.fulfill(status=200,content_type=mime,body=target.read_bytes())
            page.route('https://mathquest.test/**',serve)
            page.route('**/*',lambda r:r.abort() if not r.request.url.startswith('https://mathquest.test/') else r.continue_())
            page.goto('https://mathquest.test/index.html',wait_until='domcontentloaded',timeout=45000)
            print('navigated',round(time.monotonic()-start,2),flush=True)
            print('buttons',page.locator('button[data-value="Fighter"]').count(),flush=True)
            page.locator('button[data-value="Fighter"]').first.click(timeout=15000)
            print('clicked fighter',round(time.monotonic()-start,2),flush=True)
            page.wait_for_timeout(1200)
            print('value',page.evaluate('''() => ({started:MQ.s.started,scene:!!MQ.RasterVillage,canvas:!!document.getElementById('walk-map'),image:MQ.WorldArt?.assets && Object.keys(MQ.WorldArt.assets)})'''),flush=True)
            page.screenshot(path=str(ROOT/'tests/modular-local-check.png'),timeout=15000)
            print('screenshot done',round(time.monotonic()-start,2),flush=True)
        except Exception as ex:
            print('error',type(ex).__name__,str(ex)[:2000],flush=True)
        finally:
            print('page errors',errors[:4], 'requests failed',requests[:4],flush=True)
            context.close();browser.close()
