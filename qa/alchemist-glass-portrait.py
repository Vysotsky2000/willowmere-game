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
    tap('Go to the glass room →')
    expect(page.locator('#room-name')).to_have_text('Glass room',timeout=15000)
    close_to(192,1147)
    screen('inside')
    # Walk out into the panes' light before the alchemist arrives.
    view=page.locator('#scene').evaluate("""c=>{
      const [x,y]=c.dataset.camera.split(',').map(Number),z=Number(c.dataset.zoom);
      return [(408-x)*z+innerWidth/2,(1030-y)*z+innerHeight/2];
    }""")
    page.touchscreen.tap(*view)
    close_to(408,1030)
    screen('windows')
    speech=page.get_by_text('A monster! Get away!',exact=True)
    expect(speech).to_be_visible(timeout=22000)
    screen('alarm')
    assert save()['story']['alchemistChase']['beat']=='catch1'
    combat = page.locator('#ac-combat[data-beat="catch1"]')
    answer = combat.get_by_role('button',name='44',exact=True)
    expect(answer).to_be_in_viewport(timeout=15000)
    expect(page.locator('dialog[open]')).to_have_count(0)
    screen('first-vial')
    answer.tap()
    expect(combat).to_have_attribute('data-phase','blocked')
    expect(combat).to_be_hidden(timeout=10000)
    expect(page.locator('#scene')).to_have_attribute('data-beat','catch2')
    tap('↶ Workshop')
    expect(page.locator('#scene')).to_have_attribute('data-room','workshop',timeout=15000)
    close_to(875,865)
    screen('door')
    tap('Enter the glass room')
    close_to(192,1147)
    page.reload()
    close_to(192,1147)
    # Standing here longer than the original start delay cannot replay the alarm.
    page.wait_for_timeout(14000)
    expect(speech).to_have_count(0)
    expect(page.locator('#scene')).to_have_attribute('data-beat','catch2')
    tap('Back to workshop')
    close_to(875,865)
    actual=save()
    assert all(actual['story'][k]==v for k,v in seed['story'].items())
    assert all(actual[k]==seed[k] for k in ('inventory','gold','xp')) and not errors,errors
    ctx.close()
    print(f'PASS {width}×{height}: walked through the panes, saw the alarm, returned twice, and reloaded without replay or reward.',flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    base=os.getenv('WM_GLASS_URL',f'http://127.0.0.1:{server.server_port}').rstrip('/')
    flags={'executable_path':os.getenv('WM_CHROME'),'args':['--mute-audio']}
    if home:=os.getenv('WM_TRUST_HOME'):flags.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':home})
    browser=pw.chromium.launch(**flags)
    for viewport in ((393,852),(320,680)):test(browser,base,*viewport)
    browser.close()
