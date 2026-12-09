"""Check both street labels and touch targets while walking from Brina's door to the well."""
import argparse, json, os, runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
helpers = runpy.run_path(str(ROOT / 'qa/pip-grate-portrait.py'))
walk = helpers['basewalk']
METER = """() => {
  const scene = document.querySelector('#east-scene');
  const controls = ['bakery','publicWell'].map(id => document.querySelector('[data-place="'+id+'"]'));
  const state = {frames: 0, minGap: 1000, bad: null};
  function sample() {
    if (scene.dataset.room !== 'street') return;
    if (controls.every(b => b && !b.hidden)) {
      const rects = controls.map(b => b.getBoundingClientRect());
      const [a,b] = rects;
      const gap = Math.max(b.left-a.right,a.left-b.right,b.top-a.bottom,a.top-b.bottom);
      const view = scene.getBoundingClientRect();
      const [left,top,zoom] = scene.dataset.camera.split(',').map(Number);
      // Painted counter hatch, upper window and door aperture in the street atlas.
      const features = [[466,525,508,553],[546,479,580,495],[551,513,582,567]];
      const readable = controls.every((el,i) => {
        const r = el.firstElementChild.getBoundingClientRect();
        const clear = features.every(([x1,y1,x2,y2]) =>
          r.right <= view.x+(x1/1.536-left)*zoom || r.left >= view.x+(x2/1.536-left)*zoom ||
          r.bottom <= view.y+(y1/1.536-top)*zoom || r.top >= view.y+(y2/1.536-top)*zoom);
        return clear && r.left >= view.left && r.right <= view.right && r.top >= view.top && r.bottom <= view.bottom &&
          [r.left+3,(r.left+r.right)/2,r.right-3].every(x=>el.contains(document.elementFromPoint(x,(r.top+r.bottom)/2))) &&
          rects[i].height >= 44 && rects[i].width >= 44;
      });
      state.frames++;
      state.minGap = Math.min(gap,state.minGap);
      if ((!readable || gap < 3) && !state.bad)
        state.bad = {feet:scene.dataset.hero,gap,readable,rects:rects.map(r=>r.toJSON())};
    }
    requestAnimationFrame(sample);
  }
  window.bakeryLabelCheck = state;sample();
}"""

def route(browser, base, width, out):
    with browser.new_context(viewport={'width':width,'height':852 if width==393 else 680},
            device_scale_factor=1, has_touch=True, is_mobile=True, user_agent=walk['AGENT'],
            reduced_motion='reduce' if width==320 else 'no-preference') as context:
        p=context.new_page();p.set_default_timeout(11000)
        s=walk['old_save']();s.update(silver=8,villagePosition={'x':1512,'y':653,'face':'up'},eastVillagePosition={'room':'bakery'})
        s['story'].update(eastVisited=True,eastArrivalSeen=True,memoryRoadPace={'walked':24000,'after':96000})
        walk['seed'](p,s);t=helpers['GrateWalk'](p,width)
        p.goto(base+'/village-2d/',wait_until='networkidle')
        p.get_by_role('button',name='Enter East Village',exact=True).tap()
        walk['wait_room'](p,'bakery');t.go('brina');t.close()
        walk['go'](p,'oven',[],'fight');walk['battle'](p,'oven',[]);t.close();t.outside()
        scene=p.locator('#east-scene')
        def capture(name):
            for id in ['bakery','publicWell']:expect(p.locator('[data-place="'+id+'"]')).to_be_visible()
            if out:p.screenshot(path=out/f'{name}-{width}.png')
            print(width,name,scene.get_attribute('data-hero'),scene.get_attribute('data-camera'),flush=True)
        p.evaluate(METER)
        capture('doorstep');expect(scene).to_have_attribute('data-bakery-door','open')
        t.travel([(394,389)]);capture('after-step')
        assert scene.get_attribute('data-bakery-door')=='open'
        t.travel([(411,378),(432,360)]);capture('toward-well')
        # Let the remaining trip use the same labelled door the player taps.
        t.go('publicWell','well');t.go('bucket')
        assert t.state()['story']['eastBellHeard'] and t.state()['silver']==13
        result=p.evaluate('window.bakeryLabelCheck')
        print(width,'full-screen route',json.dumps(result),flush=True)
        assert result['frames']>=24 and result['bad'] is None and not t.errors,(result,t.errors)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('width',type=int,choices=(320,393))
    parser.add_argument('--shots',type=Path);args=parser.parse_args()
    if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(walk['Quiet'],directory=str(ROOT))) as host,sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'),args=['--mute-audio'])
        route(browser,f'http://127.0.0.1:{host.server_port}',args.width,args.shots);browser.close()
