"""Fast, isolated Chromium sprite-regression smoke. No game initialization or localhost.

This deliberately does NOT imply complete game/browser parity. It catches transparent,
missing, corrupted or misplaced neutral-art atlas frames, the Build 25 failure class.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
import base64, io, sys, json
ROOT=Path(__file__).resolve().parents[1]
assets=['buildings-neutral.webp','properties-neutral.webp','streetlamp-v25.webp']
base64_images=['data:image/webp;base64,'+base64.b64encode((ROOT/'public/assets'/name).read_bytes()).decode('ascii') for name in assets]
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#19282a"><canvas id="scene" width="393" height="852"></canvas><script>
(async()=>{
 const canvas=document.getElementById('scene'),ctx=canvas.getContext('2d');
 const sources=JSON.parse(document.getElementById('assetData').textContent);
 const images=[];
 for(const src of sources){const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=src;});images.push(img);}
 const [b,p,lamp]=images;
 function crop(im,sx,sy,sw,sh,dx,dy,dw,dh){ctx.drawImage(im,sx,sy,sw,sh,dx,dy,dw,dh);}
 const bw=b.naturalWidth/2,bh=b.naturalHeight/2,pw=p.naturalWidth/3,ph=p.naturalHeight/3;
 crop(b,0,0,bw,bh,3,105,185,195); crop(b,bw,0,bw,bh,193,115,195,185);
 crop(b,0,bh,bw,bh,8,390,180,193); crop(b,bw,bh,bw,bh,205,400,173,187);
 crop(p,0,0,pw,ph,6,612,135,135); crop(p,pw,0,pw,ph,150,615,130,130);
 crop(lamp,0,0,lamp.naturalWidth,lamp.naturalHeight,340,620,43,164);
 document.body.dataset.ready='yes';
 document.body.dataset.images=images.map(i=>[i.naturalWidth,i.naturalHeight]).join(';');
 document.body.dataset.digest=JSON.stringify([...ctx.getImageData(0,0,393,852).data].filter((_,i)=>i%4===3).reduce((v,a)=>v+(a>15?1:0),0));
})().catch(e=>document.body.dataset.error=String(e));
</script><script type="application/json" id="assetData">DATAHERE</script></body></html>'''
# Load assets in a post-DOM script: otherwise assetData may not yet exist.
html=html.replace('<script>\n(async()', '<script>\nwindow.addEventListener("DOMContentLoaded",()=>{(async()').replace('document.body.dataset.error=String(e));\n</script>', 'document.body.dataset.error=String(e));});\n</script>')
html=html.replace('DATAHERE',json.dumps(base64_images))
with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  try:
    page=browser.new_page(viewport={'width':393,'height':852},device_scale_factor=1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html,wait_until='domcontentloaded',timeout=20000)
    page.wait_for_function("document.body.dataset.ready==='yes' || !!document.body.dataset.error",timeout=15000)
    got=page.evaluate("() => ({ready:document.body.dataset.ready,error:document.body.dataset.error,images:document.body.dataset.images,alpha:document.body.dataset.digest})")
    assert got['ready']=='yes' and not errors, (got,errors)
    assert int(got['alpha'])>24000,'Transparent or missing village sprites'
    actual=ROOT/'tests/visual-assets-current.png'
    page.locator('#scene').screenshot(path=str(actual))
    baseline=ROOT/'tests/visual-assets-baseline.png'
    if baseline.exists():
      expected=Image.open(baseline).convert('RGBA');rendered=Image.open(actual).convert('RGBA')
      assert rendered.size==expected.size
      dif=ImageChops.difference(expected,rendered)
      deviation=max(ImageStat.Stat(dif).mean)
      assert deviation<2.0,f'Regression in atlas arrangement / alpha: difference {deviation:.2f}'
      print('PASS real Chromium raster atlas visual regression; max channel mean difference:',round(deviation,4),got)
    else:
      actual.replace(baseline)
      print('CREATED baseline Chromium sprite fixture:',got)
  finally:browser.close()
