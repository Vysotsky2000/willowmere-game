"""Use the real dusk crow offer, retry the reward after storage denial."""
import os,re,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
seed={'started':True,'hp':10,'maxHp':10,'xp':24,'gold':8,'horrorQuiet':True,'story':{'healerRescued':True,'firstNightWarningSeen':True},'inventory':{},'villagePosition':{'x':125,'y':550,'face':'up'}}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]))) as host,sync_playwright() as pw:
 Thread(target=host.serve_forever,daemon=True).start()
 base=os.getenv('WM_CROW_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
 launch=dict(executable_path=os.getenv('WM_CHROME'))
 if trust:=os.getenv('WM_TRUST_HOME'):
  launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
 b=pw.chromium.launch(**launch)
 for w,h in ((393,852),(320,680)):
  c=b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce')
  p=c.new_page(); p.set_default_timeout(20000); errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:os._exit(49) if r.status==429 else None)
  p.add_init_script(f"""if(!sessionStorage.crowSeed){{sessionStorage.crowSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(seed))});}}""")
  p.add_init_script("""()=>{const old=Math.random;Math.random=()=> /at completeMatching /.test(new Error().stack)?0.98:old();}""")
  def bt(s):return p.get_by_role('button',name=s,exact=True)
  def reload():p.reload(wait_until='domcontentloaded',timeout=65000)
  def state():return p.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))")
  p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
  def nest():
   entry=p.locator('#interact')
   expect(entry).to_have_text('Inspect the crow’s nest',timeout=35000)
   entry.tap()
  def offer():bt('Count a fair offering · Spot check').tap()
  def solve():
   panel=p.locator('.wm-check-panel')
   expect(panel.locator('.wm-match-prompt')).to_have_count(3)
   for q in panel.locator('.wm-match-prompt').all():
    a,b=map(int,re.findall(r'\d+',q.inner_text()))
    q.tap()
    panel.get_by_role('button',name=f'Answer {a*b}',exact=True).tap()
  nest();offer();bt('Cancel check').tap()
  reload();nest();offer()
  p.evaluate("""()=>{const put=Storage.prototype.setItem;window.denyTrade=true;
    Storage.prototype.setItem=function(k,v){
      if(window.denyTrade && k==='math-quest-willowmere-v3'&&JSON.parse(v).story?.forestCrowNestBefriended)
        throw new DOMException('QA quota denied','QuotaExceededError');
      return put.call(this,k,v);
    };
  }""")
  solve()
  for i in range(2):
   expect(p.get_by_text('The trade couldn’t save. Try again.',exact=True)).to_be_visible(timeout=12000)
   expect(bt('Thank the crow')).to_have_count(0)
   assert not state()['story'].get('forestCrowNestBefriended') and not state().get('shopOwned',{}).get('leather-cap')
   assert (state()['xp'],state()['gold'])==(24,8)
   if i==0:bt('Retry save').tap()
  if w==320:
   bt('Leave the bird alone').tap();reload();nest();offer();solve()
  else:
   p.evaluate('window.denyTrade=false')
   bt('Retry save').tap()
   expect(p.locator('.wm-check-panel')).to_have_count(0)
  bt('Thank the crow').tap()
  assert state()['story']['forestCrowNestBefriended'] and state()['shopOwned']['leather-cap']
  assert (state()['xp'],state()['gold'])==(28,10)
  reload();nest();expect(bt('Leave it in peace')).to_be_visible()
  assert (state()['xp'],state()['gold'])==(28,10) and not errors,errors
  print(f'PASS {w}×{h}: nest survives cancel and reload; denied saves award nothing; cap, XP and gold paid once',flush=True)
  c.close()
