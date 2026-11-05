"""Regression smoke, deliberately standalone. Run with installed Chromium and playwright.
No local URL/network is used: the two builds are fed directly to isolated browser pages.
"""
from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import base64, re, json, sys
ROOT = Path(__file__).resolve().parents[1]
LEGACY = (ROOT/'reference/math-quest-build-26.html').read_text()
MODULAR = (ROOT/'index.html').read_text()
MODULAR = re.sub(r'<script\s+type="module"\s+src="\./src/main.ts"></script>','',MODULAR)

def inline_modular(html: str) -> str:
    def restore_asset(m, in_css=False):
        f = m.group(1)
        ext = f.split('.')[-1].replace('jpg','jpeg')
        return 'data:image/'+ext+';base64,' + base64.b64encode((ROOT/'public/assets'/f).read_bytes()).decode()
    def styles(m):
        css=(ROOT/'public/styles'/m.group(1)).read_text()
        css=re.sub(r'\.\./assets/(asset-[a-f0-9]{16}\.(?:webp|png|jpg))',lambda x:restore_asset(x,True),css)
        return '<style>'+css+'</style>'
    def scripts(m):
        js=(ROOT/'public/legacy'/m.group(1)).read_text()
        js=re.sub(r'\./assets/(asset-[a-f0-9]{16}\.(?:webp|png|jpg))',lambda x:restore_asset(x),js)
        return '<script>'+js+'</script>'
    html=re.sub(r'<link rel="stylesheet" href="\./styles/([^"]+)">', styles, html)
    html=re.sub(r'<script src="\./legacy/([^"]+)"></script>', scripts, html)
    return html

MODULAR = inline_modular(MODULAR)
# Browser tests use set_content with no file:// origin; convert Build 26's external
# neutral sprites and lamppost to data URIs in BOTH reference and modular copies.
# The build's shipping files still use separately cached image URLs as authored.
def inline_external_assets(source: str) -> str:
    for fn in ('buildings-neutral.webp','properties-neutral.webp','streetlamp-v25.webp'):
        b64=base64.b64encode((ROOT/'public/assets'/fn).read_bytes()).decode()
        source=source.replace('assets/'+fn,'data:image/webp;base64,'+b64)
    return source
LEGACY = inline_external_assets(LEGACY)
MODULAR = inline_external_assets(MODULAR)

def check(page, label):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    source=LEGACY if label=='original' else MODULAR
    page.set_content(source,wait_until='domcontentloaded',timeout=60000)
    page.locator('button[data-value="Fighter"]').first.evaluate('(x) => x.click()', timeout=60000)
    page.wait_for_timeout(1000)
    value=page.evaluate('''() => ({
      game:!!window.MQ, cls:window.MQ?.s?.className, started:window.MQ?.s?.started,
      saveKey:window.MQ?.KEY, world:!!window.MQ?.WorldArt, explore:!!window.MQ?.explore,
      dialogs:[...document.querySelectorAll('.dialog:not(.hidden)')].length,
      canvasCount:document.querySelectorAll('canvas').length,
      hud:document.getElementById('hud-class')?.textContent?.trim(),
      battle:!!window.MQ?.startBattle,
      imageLoaded:Object.values(window.MQ?.WorldArt?.assets||{}).length,
      lowMemoryGraphics: !!window.MQ?.WorldArt?.lowMemoryGraphics,
      streetlamps: window.MQ?.RasterVillage?.objects?.filter?.(x=>x.type==='streetlamp').length ?? null,
      visibleWorld:!!document.getElementById('walk-map')
    })''')
    page.screenshot(path=str(ROOT/'tests'/f'{label}-portrait.png'))
    if errors:print(label,'errors',errors[:5]);raise AssertionError(f'{label} had errors')
    assert value['game'] and value['world'] and value['explore'] and value['started'], value
    assert value['battle'] and value['visibleWorld'],value
    return value

FAKE='''<script>
(() => {
const old=HTMLCanvasElement.prototype.getContext;
const g={addColorStop(){}};
const nop=new Proxy({canvas:null,createRadialGradient(){return g},createLinearGradient(){return g},getImageData(){return {width:1,height:1,data:new Uint8ClampedArray(4)}},measureText(){return {width:1}}}, {get(o,k){return k in o?o[k]:(()=>{})},set(o,k,v){o[k]=v;return true}});
HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='2d' && this.width>=2800 && this.height>=1750)return nop;return old.call(this,type,...args);};
const raf=requestAnimationFrame.bind(window);let ticks=0;
window.requestAnimationFrame=cb=>ticks++<12?raf(cb):0;
})();</script>'''
MODULAR=MODULAR.replace('<head>', '<head>'+FAKE)
print('prepared',len(MODULAR),flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 page=b.new_page(viewport={'width':393,'height':852},device_scale_factor=1)
 page.on('pageerror',lambda e:print('ERROR',str(e),flush=True))
 print('setting...',flush=True)
 page.set_content(MODULAR,wait_until='domcontentloaded',timeout=40000)
 print('loaded',flush=True)
 page.locator('button[data-value="Fighter"]').first.evaluate('(x)=>x.click()')
 print('clicked',flush=True)
 print(page.evaluate('() => ({started:window.MQ?.s?.started,world:!!window.MQ?.WorldArt,explore:!!window.MQ?.explore})'),flush=True)
 b.close()
