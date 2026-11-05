"""Real browser Canvas2D regression proof: decoding, layering, animation, movement.
NOT a PixiJS/WebGL test. Uses the same exported scene/assets and nav grid.
"""
from pathlib import Path
from urllib.parse import urlsplit,unquote
import mimetypes
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
url='https://mq-proof.invalid/'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  try:
   page=browser.new_page(viewport={'width':393,'height':852},device_scale_factor=1)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   def provide(route):
    rel=unquote(urlsplit(route.request.url).path).lstrip('/')
    target=(root/('public/'+rel if rel.startswith(('preview/','assets/')) else rel)).resolve()
    if root not in target.parents or not target.is_file():
     route.fulfill(status=404,body='Missing asset '+rel);return
    typ=mimetypes.guess_type(str(target))[0] or 'application/octet-stream'
    route.fulfill(status=200,content_type=typ,body=target.read_bytes())
   page.route('https://mq-proof.invalid/**',provide)
   html=(root/'canvas-proof.html').read_text().replace('<head>','<head><base href="https://mq-proof.invalid/">',1)
   page.set_content(html,wait_until='domcontentloaded',timeout=20000)
   page.wait_for_function("document.querySelector('#status').textContent.startsWith('READY') || document.querySelector('#status').textContent.startsWith('ERROR')",timeout=45000)
   print('STATUS:',page.locator('#status').inner_text())
   assert page.locator('#status').inner_text().startswith('READY'),errors
   before=page.evaluate('window.__mqCanvasProof.getState()')
   assert before['objects']==100 and before['lights']==7 and before['images']>=40,before
   assert before['depthOrder'].index('preview-hero')<before['depthOrder'].index('bridge-front'),'Hero should be behind parapet initially'
   out=root/'tests/canvas-proof-portrait.png';page.locator('#stage').screenshot(path=str(out))
   # Focus the physical bridge and verify its back/front artwork both decode.
   page.evaluate('window.__mqCanvasProof.focusWorld(1165,1090)')
   page.wait_for_timeout(100)
   page.locator('#stage').screenshot(path=str(root/'tests/canvas-proof-bridge.png'))
   page.evaluate('([x,y])=>window.__mqCanvasProof.focusWorld(x,y)',[before['actor']['x'],before['actor']['y']])
   # Find walkable destinations near the hero using the exact exported nav grid.
   moved=False
   for dx,dy in [(110,0),(-110,0),(0,110),(0,-110),(160,60),(-160,-60)]:
    success=page.evaluate('([x,y])=>window.__mqCanvasProof.goToWorld(x,y)',[before['actor']['x']+dx,before['actor']['y']+dy])
    if success:
     moved=True;break
   assert moved,'No nearby path found'
   page.wait_for_timeout(1600)
   after=page.evaluate('window.__mqCanvasProof.getState()')
   assert (after['actor']['x']-before['actor']['x'])**2+(after['actor']['y']-before['actor']['y'])**2>9, (before,after)
   assert not errors,errors
   page.locator('#stage').screenshot(path=str(root/'tests/canvas-proof-moving.png'))
   from PIL import Image,ImageStat
   for pic in ['canvas-proof-portrait.png','canvas-proof-bridge.png','canvas-proof-moving.png']:
    image=Image.open(root/'tests'/pic).convert('RGB')
    assert image.size==(393,852),image.size
    assert min(ImageStat.Stat(image).stddev)>25,(pic,ImageStat.Stat(image).stddev)

   print('PASS browser 2D composition, textures, 7 lights and player movement',before['images'],'images')
  finally:browser.close()
finally:pass
