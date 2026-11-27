"""Touch the glass-room entrance from the normal workshop. Uses local disposable saves."""
import json,os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SAVE='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def test(browser,base,width,height):
    ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,reduced_motion='reduce')
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    seed={'started':True,'story':{k:True for k in ('healerRescued','tavernQuestComplete','libraryQuestComplete','outfitterQuestComplete','cottageComplete')},'inventory':{'gardenRoot':True},'gold':17,'xp':14}
    page.add_init_script(f"""if(!sessionStorage.wmGlassFixture){{
      sessionStorage.wmGlassFixture=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{SAVE}',{json.dumps(json.dumps(seed))});
    }}""")
    b=lambda name:page.get_by_role('button',name=name,exact=True)
    def tap(name):
        expect(b(name)).to_be_visible(timeout=16000)
        box=b(name).bounding_box()
        assert box and box['height']>=43 and box['x']>=-1 and box['x']+box['width']<=width+1,(name,box)
        b(name).tap()
    def save():
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',SAVE)
    def close_to(x,y,dist=25):
        page.wait_for_function('p=>{const q=document.querySelector("#scene")?.dataset.hero?.split(",").map(Number);return q&&Math.hypot(q[0]-p[0],q[1]-p[1])<=p[2]}',arg=[x,y,dist],timeout=14000)
    def screen(name):
        if out:=os.getenv('WM_GLASS_SHOTS'):
            page.screenshot(path=f'{out}/{width}-{name}.png')
    page.goto(base+'/alchemist-workshop/')
    tap('Walk to the glass room')
    expect(b('Enter the glass room')).to_be_visible(timeout=15000)
    screen('door')
    tap('Enter the glass room')
    expect(page).to_have_url(base+'/alchemist-workshop/search.html?room=glass')
    expect(page.locator('#room-name')).to_have_text('Glass room')
    close_to(192,1147)
    screen('inside')
    tap('Walk there')
    expect(b('Inspect the violet glass')).to_be_visible(timeout=16000)
    screen('windows')
    tap('Inspect the violet glass')
    expect(page.get_by_role('heading',name='The night garden')).to_be_visible()
    tap('Continue exploring')
    page.reload()
    expect(b('Inspect the violet glass')).to_be_visible(timeout=15000)
    tap('Back to workshop')
    expect(page).to_have_url(base+'/alchemist-workshop/')
    close_to(827,801)
    tap('Enter the glass room')
    close_to(192,1147)
    tap('Return to workshop')
    close_to(827,801)
    actual=save()
    assert actual['story']==seed['story'] and all(actual[k]==seed[k] for k in ('inventory','gold','xp')) and not errors,errors
    ctx.close()
    print(f'PASS {width}×{height}: right-hand entrance, short room interaction, reload, both returns and no quest or reward changes.',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=os.getenv('WM_GLASS_URL',f'http://127.0.0.1:{server.server_port}').rstrip('/')
    flags={'executable_path':os.getenv('WM_CHROME')}
    if home:=os.getenv('WM_TRUST_HOME'):flags.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
    browser=pw.chromium.launch(**flags)
    for viewport in ((393,852),(320,680)):test(browser,base,*viewport)
    browser.close()
