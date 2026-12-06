"""Abandon or retry a failed camp search on two phone layouts."""
import os,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
seed={'started':True,'hp':10,'maxHp':10,'xp':24,'gold':8,'horrorQuiet':True,'story':{'healerRescued':True,'firstNightWarningSeen':True},'inventory':{},'villagePosition':{'x':534,'y':921,'face':'up'}}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]))) as host,sync_playwright() as pw:
 Thread(target=host.serve_forever,daemon=True).start()
 base=os.getenv('WM_CAMP_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
 launch=dict(executable_path=os.getenv('WM_CHROME'))
 if trust:=os.getenv('WM_TRUST_HOME'):
  launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
 b=pw.chromium.launch(**launch)
 for w,h in ((393,852),(320,680)):
  c=b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce')
  p=c.new_page(); p.set_default_timeout(20000); errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:os._exit(49) if r.status==429 else None)
  p.add_init_script(f"""if(!sessionStorage.campSeed){{sessionStorage.campSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(seed))});}}""")
  def bt(s):return p.get_by_role('button',name=s,exact=True)
  def reload():p.reload(wait_until='domcontentloaded',timeout=65000)
  def state():return p.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))")
  p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
  def camp():
   entry=p.locator('#interact')
   expect(entry).to_have_text('Search the campsite',timeout=35000)
   entry.tap()
  camp();expect(bt('Search the abandoned pack')).to_be_visible()
  bt('Back into the trees').tap()
  reload();camp()
  bt('Pick wild mint').tap()
  assert state()['inventory']['wildMint']==1
  reload();camp()
  p.evaluate("""()=>{const put=Storage.prototype.setItem;window.denyCamp=true;
    Storage.prototype.setItem=function(k,v){
      if(window.denyCamp && k==='math-quest-willowmere-v3'&&JSON.parse(v).story?.forestCampSearched)
        throw new DOMException('QA quota denied','QuotaExceededError');
      return put.call(this,k,v);
    };
  }""")
  bt('Search the abandoned pack').tap()
  for _ in range(2):
   expect(p.get_by_text('The search couldn’t save. Try again.',exact=True)).to_be_visible()
   expect(p.get_by_text('You place the helm in your Bag',exact=False)).to_have_count(0)
   assert not state()['story'].get('forestCampSearched') and not state().get('shopOwned',{}).get('dented-helm')
   if _==0:bt('Retry save').tap()
  if w==320:
   bt('Back into the trees').tap()
   reload();camp()
   bt('Search the abandoned pack').tap()
  else:
   p.evaluate('window.denyCamp=false')
   bt('Retry save').tap()
  expect(p.get_by_text('You place the helm in your Bag',exact=False)).to_be_visible()
  bt('Return to the trees').tap()
  assert state()['story']['forestCampSearched'] and state()['shopOwned']['dented-helm']
  reload();camp();expect(bt('Search the abandoned pack')).to_have_count(0)
  expect(bt('Pick wild mint')).to_be_visible()
  assert state()['inventory']['wildMint']==1 and not errors,errors
  print(f'PASS {w}×{h}: unclaimed pack and herb survive reload; two denied saves give no helm; successful search pays once.',flush=True)
  c.close()
