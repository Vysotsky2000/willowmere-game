"""Independent Build 26 original/modular browser UI+logic smoke.

The very large world lighting caches are stubbed so headless Chromium can finish;
actual raster asset rendering is checked separately in visual-assets.py.
This is NOT a whole-game visual parity or physical Android QA.
"""
from pathlib import Path
import base64,re,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
reference=(ROOT/'reference/math-quest-build-26.html').read_text()
modular=(ROOT/'index.html').read_text()

def recover_assets(text):
    for ext in ('webp','jpg','png'):
      for a in (ROOT/'public/assets').glob('asset-*.'+ext):
        src='data:image/'+('jpeg' if ext=='jpg' else ext)+';base64,'+base64.b64encode(a.read_bytes()).decode('ascii')
        text=text.replace('../assets/'+a.name,src).replace('./assets/'+a.name,src)
    for name in ('buildings-neutral.webp','properties-neutral.webp','streetlamp-v25.webp'):
        src='data:image/webp;base64,'+base64.b64encode((ROOT/'public/assets'/name).read_bytes()).decode('ascii')
        text=text.replace('assets/'+name,src)
    return text

def inline_modular(text):
    text=re.sub(r'<link rel="stylesheet" href="\./styles/([^"]+)">',lambda m:'<style>'+(ROOT/'public/styles'/m[1]).read_text()+'</style>',text)
    text=re.sub(r'<script src="\./legacy/([^"]+)"></script>',lambda m:'<script>'+(ROOT/'public/legacy'/m[1]).read_text()+'</script>',text)
    return text

# The modular HTML contains the exact 14 source script blocks and 5 stylesheets.
modular=inline_modular(modular)
reference=recover_assets(reference)
modular=recover_assets(modular)
assert reference == modular, 'Build 26 extracted markup/source differs from recovered original'
# This is a LOGIC/UI smoke, not an image regression test. The massive (8MB)
# inline art can stall headless Chromium when repeated. Substitute a minimal
# transparent image in BOTH HTML copies only AFTER exact source parity check.
# Real artwork dimensions/decoding are tested separately in visual-assets.py
# and scene-assets.py. The game and both reference files are never modified.
transparent='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAJ1KOxoAAAAASUVORK5CYII='
image_pattern=r'data:image/(?:webp|png|jpe?g);base64,[A-Za-z0-9+/=]+'
reference=re.sub(image_pattern,transparent,reference)
modular=re.sub(image_pattern,transparent,modular)
assert reference == modular

# This performance accommodation is in TEST SOURCE ONLY, never in game code.
STUB='''<script>
(()=>{
 const original=HTMLCanvasElement.prototype.getContext;
 const grad={addColorStop(){}};
 const fake=new Proxy({canvas:null,createRadialGradient(){return grad;},createLinearGradient(){return grad;},getImageData(){return {width:1,height:1,data:new Uint8ClampedArray(4)}},measureText(){return {width:1}}},{get(o,k){return k in o?o[k]:(()=>{});},set(o,k,v){o[k]=v;return true;}});
 HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='2d'&&this.width>=2800&&this.height>=1750)return fake;return original.call(this,kind,...args);};
 // Logic-only UI smoke. Continuous world animation would make this test
 // dependent on software rasterization speed, so do not schedule its frames.
 window.requestAnimationFrame=()=>0;
})();
</script>'''

def sample(browser,name,text):
    page=browser.new_page(viewport={'width':393,'height':852},device_scale_factor=1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(text.replace('<head>','<head>'+STUB),wait_until='domcontentloaded',timeout=35000)
    page.locator('button[data-value="Fighter"]').first.evaluate('(x)=>x.click()')
    state=page.evaluate('''() => ({
      started: MQ.s.started,
      saveKey: MQ.KEY,
      cls: MQ.s.className,
      level: MQ.s.level,
      worldVersion: MQ.s.worldVersion,
      objects: MQ.WorldArt.objects.length,
      lamps: MQ.WorldArt.streetLamps.length,
      safeRoad: MQ.WorldArt.isVillagePath(...Object.values(MQ.WorldArt.project(14,21))),
      canvas: !!document.getElementById('walk-map'),
      health: document.getElementById('hp-label')?.textContent
    })''')
    assert state['started'] and state['canvas'] and state['objects']>=70 and state['lamps']==6, state
    assert state['safeRoad'] and state['saveKey']=='math-quest-willowmere-v3',state
    page.locator('[data-action="journal"]').first.evaluate('(x)=>x.click()')
    assert page.evaluate("() => !document.getElementById('overlay').classList.contains('hidden')"), 'Journal not visible'
    page.locator('[data-action="close"]').first.evaluate('(x)=>x.click()')
    assert page.evaluate("() => document.getElementById('overlay').classList.contains('hidden')"), 'Dialog not closing'
    assert not errors,(name,errors)
    page.close()
    return state

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
    try:
      import sys
      variant=sys.argv[1] if len(sys.argv)>1 else 'modular'
      state=sample(b,variant,reference if variant=='reference' else modular)
      print('PASS Build 26 '+variant+' UI+logic:',json.dumps(state),flush=True)
    finally:b.close()
