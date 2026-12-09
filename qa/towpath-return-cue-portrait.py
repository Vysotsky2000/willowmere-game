"""Both actual entrances into Millstream Towpath lead back to the right village gate."""
import os,re,runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
q=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))

def run(browser,base,w,h,east):
 with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') as context:
  p=context.new_page();p.set_default_timeout(25000)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  s=q['old_save']();s['story'].update(eastVisited=True,eastArrivalSeen=True)
  s['eastVillagePosition']={'room':'street','x':917,'y':349,'streetVersion':'blackwater-row-v1'}
  s['villagePosition']={'x':1457,'y':668,'face':'right'}
  q['seed'](p,s)
  if east:
   p.goto(base+'/east-village/',wait_until='domcontentloaded');q['wait_room'](p,'street')
   p.locator('[data-place=towpath]').tap()
  else:
   p.goto(base+'/village-2d/',wait_until='domcontentloaded')
   expect(p.locator('#world')).to_have_attribute('data-ready-ms',re.compile(r'\d+'),timeout=60000)
   p.get_by_role('button',name='Walk to Millstream Towpath',exact=True).tap()
  expect(p).to_have_url(re.compile('/country/'))
  expect(p.locator('#area')).to_have_text('Millstream Towpath')
  exact='Enter East Village' if east else 'Enter Willowmere'
  dest='East Village' if east else 'Willowmere'
  gate=p.get_by_role('button',name=exact,exact=True)
  expect(gate).to_be_visible()
  saved=q['state'](p)
  cdp=context.new_cdp_session(p)
  def walk(direction,ms):
   box=p.locator('#stick').bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
   cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y)]))
   cdp.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=x+direction*35,y=y)]))
   p.wait_for_timeout(ms)
   cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
   skip=p.get_by_role('button',name='Keep walking',exact=True)
   if skip.is_visible():skip.tap()
  walk(1,1000);expect(gate).to_be_hidden()
  p.reload(wait_until='domcontentloaded');expect(p.locator('#area')).to_have_text('Millstream Towpath')
  cue=p.locator('#country-return-cue')
  if os.getenv('WM_BASELINE')=='1':
   assert cue.count()==0
  else:
   expect(cue).to_have_text(f'← {dest} gate');q['viewport'](p,cue)
   expect(p.locator('#country-kicker')).to_have_text('Countryside')
  for _ in range(12):
   if gate.is_visible():break
   walk(-1,180)
  expect(gate).to_be_visible()
  gate.tap()
  expect(p).to_have_url(base+('/east-village/' if east else '/village-2d/'))
  if east:
   q['wait_room'](p,'street')
   pos=q['read_hero'](p);point=saved['eastVillagePosition']
   assert abs(pos[0]-point['x'])<=1 and abs(pos[1]-point['y'])<=1
  end=q['state'](p)
  assert all(end.get(key)==saved.get(key) for key in ('gold','silver','xp','inventory','story')),(end,saved)
  assert not errors,errors
  print(f'PASS {w} {dest} route and reload',flush=True)

if __name__=='__main__':
 with ThreadingHTTPServer(('127.0.0.1',0),partial(q['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
  Thread(target=host.serve_forever,daemon=True).start()
  opts=dict(executable_path=os.getenv('WM_CHROME'))
  if trust:=os.getenv('WM_TRUST_HOME'):opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
  browser=pw.chromium.launch(**opts)
  base=os.getenv('WM_TOW_CUE_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
  for w,h in ((393,852),(320,680)):
   for east in (True,False):run(browser,base,w,h,east)
