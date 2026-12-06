"""Use the real library door and retry the Listener escape reward."""
import os,re,json,sys
from playwright.sync_api import sync_playwright,expect
base=os.getenv('WM_LISTENER_URL','https://willowm.bitbucket.io'); KEY='math-quest-willowmere-v3'
w=int(sys.argv[1]);h=852 if w==393 else 680; deny='--deny' in sys.argv
s=dict(started=True,horrorQuiet=True,xp=20,gold=11,hp=8,maxHp=8,
       villagePosition=dict(x=923,y=307,face='up'),libraryPosition=dict(x=512,y=1260,face='up'),
       story=dict(healerRescued=True,tavernQuestComplete=True,libraryVisited=True,libraryPageRead=True))
with sync_playwright() as pw:
 opts=dict(executable_path=os.environ['WM_CHROME'])
 if trust:=os.getenv('WM_TRUST_HOME'):
  opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
 b=pw.chromium.launch(**opts)
 c=b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce')
 p=c.new_page(); p.set_default_timeout(22000); errors=[]; p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script(f"""if (!sessionStorage.seed) {{sessionStorage.seed=1; localStorage.setItem('willowmere-selected-character-v1','1');
 localStorage.setItem('{KEY}',{json.dumps(json.dumps(s))});localStorage.setItem('willowmere-moon-scare-intensity-v1','off');}}
 const rand=Math.random;Math.random=()=>new Error().stack.includes('listener-encounter.js')?.1:rand();
 const put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){{if(window.denyListener&&k==='{KEY}'&&JSON.parse(v).story?.libraryListenerResolved&&!JSON.parse(this.getItem(k)).story?.libraryListenerResolved)throw new DOMException('QA write blocked','QuotaExceededError');return put.call(this,k,v)}};""")
 def saved():return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
 p.goto(base+'/village-2d/',wait_until='domcontentloaded')
 p.locator('#interact').tap();expect(p).to_have_url(base+'/house-books/')
 canvas=p.locator('#scene');expect(canvas).to_have_attribute('data-hero',re.compile(r'\d+,\d+'))
 q=p.locator('.wm-listener-question')
 for i in range(45):
  if q.is_visible():break
  p.touchscreen.tap(w/2, h-(300 if i%2==0 else 156))
  p.wait_for_timeout(700)
 expect(q).to_be_visible(timeout=5000)
 a,a2=map(int,re.fullmatch(r'([1-9]\d) − ([1-9]) = \?',q.inner_text()).groups())
 assert a%10>=a2
 expect(p.locator('.wm-listener-remaining')).to_contain_text('seconds')
 answer=p.locator('.wm-listener-answers').get_by_role('button',name=str(a-a2),exact=True)
 assert answer.bounding_box()['height']>=44
 if deny:p.evaluate('window.denyListener=true')
 answer.tap()
 if deny:
  for i in range(2):
   expect(p.get_by_text('Could not save your escape.',exact=True)).to_be_visible()
   expect(p.get_by_role('heading',name='The Listener retreats')).to_be_hidden()
   assert saved()['xp']==20 and not saved()['story'].get('libraryListenerResolved')
   retry=p.get_by_role('button',name='Try saving again',exact=True)
   assert retry.bounding_box()['width']>180
   if i==0:retry.tap()
  p.evaluate('window.denyListener=false')
  retry.tap()
 expect(p.get_by_role('heading',name='The Listener retreats')).to_be_visible()
 assert saved()['xp']==25 and saved()['gold']==11 and saved()['story']['libraryListenerResolved']
 p.get_by_role('button',name='Keep exploring').tap();p.reload(wait_until='domcontentloaded')
 expect(canvas).to_have_attribute('data-listener',re.compile(r'"done":true'))
 assert saved()['xp']==25 and saved()['gold']==11 and not errors
 print(f'PASS {w}x{h}: real village door, timed Listener escape, reload and +5 XP once, denied-save path={deny}',flush=True)
