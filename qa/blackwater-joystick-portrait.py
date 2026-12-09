"""Hold a real phone joystick through three bends without leaving painted terrain."""
import math, os, runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
q=runpy.run_path(str(ROOT/'qa/bell-beneath-well-portrait.py'))
CASES=((188.75,440,0,72),(437,361,0,61),(617,328,-15,56))

def play(browser, base, size):
 for x,y,angle,threshold in CASES:
  with browser.new_context(viewport=dict(width=size[0],height=size[1]),is_mobile=True,has_touch=True) as ctx:
   page=ctx.new_page()
   errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
   s=q['old_save']()
   s['story'].update(eastVisited=True,eastArrivalSeen=True)
   s['eastVillagePosition']={'room':'street','x':x,'y':y,'streetVersion':'blackwater-row-v1'}
   q['seed'](page,s)
   page.goto(base+'/east-village/',wait_until='domcontentloaded',timeout=45000)
   q['wait_room'](page,'street')
   start=q['read_hero'](page)
   assert math.dist(start,(x,y))<1,start
   stick=page.locator('#east-stick').bounding_box();u=stick['x']+stick['width']/2;v=stick['y']+stick['height']/2
   r=stick['width']*.36; dx,dy=math.cos(math.radians(angle)),math.sin(math.radians(angle))
   c=ctx.new_cdp_session(page)
   page.evaluate("""() => {
     const canvas=document.querySelector('#east-scene'); window.testFootsteps=[];
     window.testObserver=new MutationObserver(records=>{if(records.some(r=>r.attributeName==='data-hero'))testFootsteps.push(canvas.dataset.hero.split(',').map(Number));});
     testObserver.observe(canvas,{attributes:true});
   }""")
   c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=u,y=v)]))
   c.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=u+r*dx,y=v+r*dy)]))
   page.wait_for_timeout(575)
   c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
   c.detach()
   end=q['read_hero'](page)
   gained=(end[0]-start[0])*dx+(end[1]-start[1])*dy
   steps=page.evaluate("""() => {testObserver.disconnect();
     const floor=WillowmereEastLayout.rooms.street.floor;
     return testFootsteps.filter(([x,y])=>{x/=10;y*=.15;
       let hit=false;for(let i=0,j=floor.length-1;i<floor.length;j=i++){const [a,b]=floor[i],[c,d]=floor[j];if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}
       // Closed boundary can round across by a tenth of a world unit.
       return !hit && ![[.02,0],[-.02,0],[0,.02],[0,-.02]].some(([u,v])=>{
         let h=false;for(let i=0,j=floor.length-1;i<floor.length;j=i++){const [a,b]=floor[i],[c,d]=floor[j];if((b>y+v)!=(d>y+v)&&x+u<(c-a)*(y+v-b)/(d-b)+a)h=!h}return h;
       });
     });
   }""")
   assert not steps,steps
   assert not errors,errors
   print(size,x,y,round(gained,1),flush=True)
   assert gained>=threshold,(gained,threshold,start,end)

if __name__=='__main__':
 with ThreadingHTTPServer(('127.0.0.1',0),partial(q['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
  Thread(target=host.serve_forever,daemon=True).start()
  opts=dict(executable_path=os.getenv('WM_CHROME'))
  if trust:=os.getenv('WM_TRUST_HOME'):
   opts.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
  browser=pw.chromium.launch(**opts)
  base=os.getenv('WM_WALK_BASE',f'http://127.0.0.1:{host.server_port}').rstrip('/')
  for size in [(393,852),(320,680)]:
   play(browser,base,size)
