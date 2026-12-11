"""Use the real shop controls and Android touch to complete all three forge jobs."""
import json, os, re
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass

def scenario(browser,base,w,h):
 with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce' if w==320 else 'no-preference') as c:
  p=c.new_page();err=[]
  p.on('pageerror',lambda e:err.append(str(e)))
  state=dict(started=True,horrorQuiet=True,gold=14,xp=96,torrenForgeOrders={'shoe':True},villagePosition={'x':602,'y':803,'face':'up'},
    inventory={'libraryRootMap':True},story=dict(healerRescued=True,tavernQuestComplete=True,libraryQuestComplete=True,
    shopDoorOpen=True,forgeRescue='free',torrenNightSeen=True,outfitterQuest='done',outfitterStage=2,outfitterQuestComplete=True))
  p.add_init_script(f"""if(!sessionStorage.forgeSeed){{
    sessionStorage.forgeSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');
    localStorage.setItem('{KEY}',{json.dumps(json.dumps(state))});
  }} Math.random=()=>.01;""")
  read=lambda:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
  p.goto(base+'/village-2d/',wait_until='domcontentloaded')
  p.get_by_role('button',name='Enter the Worn Shield',exact=True).tap(timeout=40000)
  expect(p).to_have_url(re.compile('/shop/'))
  dlg=p.locator('#torren-forge-orders')
  b=lambda word:dlg.get_by_role('button',name=word,exact=isinstance(word,str))
  def enter():
   p.get_by_role('button',name='Talk to Torren',exact=True).tap(timeout=15000)
   p.get_by_role('button',name='Help at the forge · Optional',exact=True).tap()
   expect(dlg.get_by_role('heading')).to_have_text('Help at the forge')
  enter()
  cdp=c.new_cdp_session(p)
  def center(loc):
   a=loc.bounding_box()
   return a['x']+a['width']/2,a['y']+a['height']/2
  def swipe(points):
   for i,(x,y) in enumerate(points):
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if i==0 else 'touchMove','touchPoints':[{'x':x,'y':y,'id':1}]})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  def shot(mark):
   if folder:=os.getenv('WM_FORGE_SHOTS'):
    p.screenshot(path=f'{folder}/{w}-{mark}.png')
  shot('menu')
  b(re.compile('Gate hinge')).tap()
  b('27').tap();expect(dlg.get_by_role('status')).to_contain_text('isn’t')
  before=read()
  # On a single stroke, pass through 20 then 32 across the top row.
  swipe([center(b('20')),center(b('32'))]);expect(dlg.locator('.fw-readout')).to_have_text('Rivets 2 / 4')
  b('24').tap();b('28').tap();expect(b('Swing the gate')).to_be_visible()
  shot('hinge');assert read()==before
  dx,dy=center(b('Drag to swing the gate'))
  swipe([(dx,dy),(dx+24,dy)])
  assert read()==before
  swipe([(dx,dy),(dx+35,dy),(dx+76,dy)])
  expect(dlg.get_by_role('heading')).to_have_text('Gate hinge ready')
  assert read()['silver']==2 and read()['xp']==102
  expect(dlg.get_by_role('status')).to_have_attribute('aria-label','+2 silver · +6 XP')
  expect(dlg.locator('.fw-xp')).to_have_text('+6 XP')
  expect(b('Hear Torren’s offer')).to_have_count(0)
  b('Other jobs').tap()
  b(re.compile('Horseshoe')).tap()
  grip=dlg.locator('.fw-bellows-grip')
  capture=dlg.locator('.fw-bellows')
  heat=dlg.locator('.fw-readout')
  def pull(dy,expected,pulse,cancel=False):
   p.wait_for_function("getComputedStyle(document.querySelector('.fw-bellows-grip')).top==='6px'")
   x,y=center(grip)
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
   for dist in (dy/2,dy):
    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y+dist,'id':1}]})
   expect(capture).to_have_attribute('data-pulse',str(pulse))
   expect(heat).to_have_text(f'Heat {expected} / 23')
   if expected==7 and pulse==4:shot('bellows-pull')
   cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel' if cancel else 'touchEnd','touchPoints':[]})
   after=expected+(0 if cancel else pulse)
   if after==23:expect(b('Quench the shoe')).to_be_visible()
   else:expect(heat).to_have_text(f'Heat {after} / 23')
  pull(20,0,0)
  pull(78,0,7,cancel=True)
  pull(78,0,7)
  pull(43,7,4)
  pull(82,11,7)
  pull(81,18,7)
  expect(dlg.get_by_role('status')).to_contain_text('Too hot by 2.')
  b('Let the last heat out').tap()
  b('Let the last heat out').tap()
  expect(heat).to_have_text('Heat 11 / 23')
  # The accessible small-squeeze button remains an equivalent option.
  b('Small squeeze +4').tap()
  pull(43,15,4)
  pull(43,19,4)
  shot('shoe')
  expect(b('Quench the shoe')).to_be_visible()
  dx,dy=center(b('Drag to quench the shoe'))
  swipe([(dx,dy),(dx,dy+35),(dx,dy+76)])
  expect(dlg.get_by_role('heading')).to_have_text('Horseshoe ready')
  assert read()['silver']==3 and read()['xp']==108
  expect(b('Hear Torren’s offer')).to_have_count(0)
  b('Other jobs').tap()
  b(re.compile('Lantern hook')).tap()
  b('Add 4-mark ingot').tap();b('Add 6-mark ingot').tap()
  expect(dlg.locator('.fw-readout')).to_have_text('Iron 10 / 15')
  b('Remove 6-mark ingot').tap()
  swipe([center(b('Add 11-mark ingot')),center(dlg.locator('.fw-pan'))])
  expect(b('Hang the lantern')).to_be_visible()
  shot('hook')
  if w==320:b('Hang the lantern').tap()
  else:
   dx,dy=center(b('Drag to hang the lantern'))
   swipe([(dx,dy),(dx,dy-35),(dx,dy-76)])
  expect(dlg.get_by_role('heading')).to_have_text('Lantern hook ready')
  reward=read();assert reward['silver']==5 and len(reward['torrenForgeFinishes'])==3
  assert reward['story']==before['story'] and reward['xp']==before['xp']+18
  b('Hear Torren’s offer').tap();expect(dlg).to_have_count(0)
  expect(p.locator('#speech')).to_contain_text('You’ve stood beside me for three jobs.')
  expect(p.get_by_role('button',name='Come back with 340 gold',exact=True)).to_be_visible()
  shot('earned-heirloom-offer')
  p.reload(wait_until='domcontentloaded');enter()
  expect(b(re.compile('Gate hinge'))).to_contain_text('Made')
  b(re.compile('Gate hinge')).tap()
  for n in ('20','24','28','32'):b(n).tap()
  b('Swing the gate').tap()
  expect(dlg.get_by_role('status').or_(dlg.locator('.fw-feedback'))).to_contain_text('already paid')
  assert read()['silver']==5 and read()['xp']==114
  b('Close').tap();expect(dlg).to_have_count(0)
  assert not err,err
  print(f'PASS {w}: all three tool actions, retry, shop return and once-only payout',flush=True)

if __name__=='__main__':
 with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
  Thread(target=host.serve_forever,daemon=True).start()
  bb=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
  url=os.getenv('WM_FORGE_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
  for w,h in ((393,852),(320,680)):scenario(bb,url,w,h)
