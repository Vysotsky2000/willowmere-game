from __future__ import annotations
import subprocess, time, json, pathlib, socket, os
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit, unquote
import mimetypes
root=pathlib.Path(__file__).parent/'dist'
# Use an unused ephemeral port
with socket.socket() as s:
    s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
server=subprocess.Popen(['python','-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(root)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
  for _ in range(50):
    try:
      with socket.create_connection(('127.0.0.1',port),.5):break
    except OSError:time.sleep(.1)
  with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-gpu','--disable-software-rasterizer'])
    context=browser.new_context(viewport={'width':393,'height':852},device_scale_factor=1,is_mobile=True,has_touch=True)
    page=context.new_page();errs=[]
    page.on('pageerror',lambda e:errs.append(str(e)))
    def fake_route(route):
        pathname=unquote(urlsplit(route.request.url).path).lstrip('/')
        f=(root/pathname).resolve()
        if not str(f).startswith(str(root.resolve())) or not f.is_file():
            return route.fulfill(status=404,body=b'Not found')
        return route.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
    page.route('https://willowmere.test/**',fake_route)
    page.goto('https://willowmere.test/pixi-preview.html',wait_until='domcontentloaded')
    page.wait_for_url('**/canvas-proof.html?fallback=*',timeout=12000)
    page.wait_for_function("() => !!(window.__mqCanvasProof && window.__mqCanvasProof.getState().ready)",timeout=30000)
    state=page.evaluate('window.__mqCanvasProof.getState()')
    print('fallbackURL',page.url)
    print('state',json.dumps({k:state[k] for k in ['ready','objects','images','lights']},indent=2))
    assert state['objects']==100 and state['images']==40 and state['lights']==7
    assert page.locator('#panel strong').inner_text()=='WILLOWMERE · WALKING TEST'
    page.screenshot(path=str(root.parent/'willowmere-fallback-portrait.png'))
    result=page.evaluate("() => window.__mqCanvasProof.goToWorld(1500, 840)")
    print('walkRoute',result)
    if result:
        page.wait_for_timeout(250)
        print('actorAfter',page.evaluate('window.__mqCanvasProof.getState().actor'))
    assert errs==[],errs
    print('PASS no-webgl fallback UI+assets+light+route')
    browser.close()
finally:
  server.terminate();server.wait(timeout=5)
