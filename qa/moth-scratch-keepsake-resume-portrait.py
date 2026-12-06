"""Mid-round exit resets Moth’s scratch game; a completed round saves immediately."""
import os,re,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
seed={'started':True,'hp':10,'maxHp':10,'xp':24,'gold':8,'horrorQuiet':True,'story':{'healerDoorOpen':True,'healerCatFreed':True,'healerRescued':True,'healerShades':7,'firstNightWarningSeen':True},'inventory':{},'villagePosition':{'x':438,'y':563,'face':'up'}}
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]))) as host,sync_playwright() as pw:
 Thread(target=host.serve_forever,daemon=True).start()
 base=os.getenv('WM_PET_RETURN_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
 launch=dict(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
 if trust:=os.getenv('WM_TRUST_HOME'):
  launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
 b=pw.chromium.launch(**launch)
 for w,h in ((393,852),(320,680)):
  c=b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='no-preference')
  p=c.new_page(); p.set_default_timeout(20000); errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:os._exit(49) if r.status==429 else None)
  p.add_init_script(f"""if(!sessionStorage.scratchSeed){{sessionStorage.scratchSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('math-quest-willowmere-v3',{json.dumps(json.dumps(seed))});}}""")
  def bt(s):return p.get_by_role('button',name=s,exact=True)
  def reload():p.reload(wait_until='domcontentloaded',timeout=65000)
  def state():return p.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))")
  p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=65000)
  def enter():
   entry=p.locator('#interact');expect(entry).to_have_text('Enter',timeout=45000);entry.tap()
   expect(p).to_have_url(re.compile('/healer/'),timeout=20000)
  def moth():
   expect(p.locator('#scene')).to_have_attribute('data-hero',re.compile('[0-9]+,[0-9]+'),timeout=35000)
   n=p.locator('#interact').filter(has_text='Moth')
   if not n.is_visible():
    p.keyboard.down('ArrowUp')
    try:n.wait_for(timeout=20000)
    finally:p.keyboard.up('ArrowUp')
   n.tap()
   bt('Pet Moth').tap()
  def scratch(n):
   field=p.locator('.mh-scratch-field')
   d=int(field.get_attribute('aria-label').split()[-1])
   good=[s for s in field.locator('.mh-scratch-spot').all() if int(s.inner_text())%d==0]
   assert len(good)==5
   for s in good[:n]:s.tap()
   expect(p.locator('.mh-scratch-count')).to_have_text(f'{n} / 5 good scratches')
  def leave():
   p.locator('#moth-hearth [data-action=leave]').tap()
   p.locator('#leave').tap()
   expect(p).to_have_url(re.compile('/village-2d/'),timeout=20000)
  enter();moth();scratch(2);leave();reload();enter();moth()
  expect(p.locator('.mh-scratch-count')).to_have_text('0 / 5 good scratches')
  assert not state()['inventory'].get('mothHearthBell')
  # Observe the real UI for the final scratch while still on the purr frame.
  scratch(5)
  assert state()['inventory']['mothHearthBell']
  assert not bt('Keepsake found. Inspect Hearth bell').is_visible()
  if w==320:reload()
  else:bt('Back to Moth').tap()
  assert state()['inventory']['mothHearthBell']
  if w==393:p.locator('#moth-hearth [data-action=leave]').tap()
  p.locator('.wmi-open').tap()
  bt('Finds').tap()
  expect(p.locator('[data-wc-id=mothHearthBell]')).to_be_visible()
  bt('Close inventory').tap()
  moth();scratch(5)
  bt('Pet Moth').wait_for()
  expect(bt('Keepsake found. Inspect Hearth bell')).to_have_count(0)
  assert not errors,errors
  print(f'PASS {w}×{h}: halfway exit resets; finished keepsake survives Back or reload before reveal; only one bell.',flush=True)
  c.close()
