"""Record a normal 393×852 riverbank-to-clapper playthrough with a disposable slot."""
import base64, json, os, subprocess, tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
KEY='math-quest-willowmere-v3'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,i,o):
        try:super().copyfile(i,o)
        except (BrokenPipeError,ConnectionResetError):pass

dest=Path(os.environ['WM_CURRENT_DIVE_CLIP']).resolve()
with tempfile.TemporaryDirectory() as frames_dir, ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT))) as host,sync_playwright() as pw:
    Thread(target=host.serve_forever,daemon=True).start()
    base=os.getenv('WM_CURRENT_DIVE_URL',f'http://127.0.0.1:{host.server_port}').rstrip('/')
    opt=dict(executable_path=os.getenv('WM_CHROME'))
    if trust:=os.getenv('WM_TRUST_HOME'):
        opt.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**opt)
    ctx=browser.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,device_scale_factor=1)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    seed={'started':True,'hp':4,'maxHp':8,'gold':11,'xp':5,'inventory':{},'skills':{'Swim':4},
          'story':{'firstNightWarningSeen':True,'gardenRootsComplete':True,'riverDiveLearned':True,'thirdStepRecovery':'looking'},
          'villagePosition':{'x':1301,'y':574,'face':'up'}}
    page.add_init_script(f"""if(!sessionStorage.diveRecSeed){{sessionStorage.diveRecSeed=1;localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});}}""")
    page.goto(base+'/village-2d/',wait_until='domcontentloaded')
    dive=page.locator('#dive-button');expect(dive).to_be_visible(timeout=25000)
    page.evaluate("""async()=>Promise.all(['./dive-stone-bank-v1.svg','./dive-hero-v1.svg'].map(async s=>{const a=new Image();a.src=s;await a.decode();}))""")
    page.wait_for_timeout(400)
    session=ctx.new_cdp_session(page)
    frames=[]
    def frame(event):
        name=f'{len(frames):05d}.jpg'
        (Path(frames_dir)/name).write_bytes(base64.b64decode(event['data']))
        frames.append((name,event['metadata'].get('timestamp',None)))
        session.send('Page.screencastFrameAck',{'sessionId':event['sessionId']})
    session.on('Page.screencastFrame',frame)
    session.send('Page.startScreencast',{'format':'jpeg','quality':88,'maxWidth':393,'maxHeight':852})
    page.wait_for_timeout(550)
    dive.tap()
    expect(page.get_by_role('dialog',name='Tucked river entry')).to_be_visible()
    panel=page.get_by_role('dialog',name='Under the river')
    expect(panel).to_have_attribute('data-phase','descent')
    def press(name):
        panel.get_by_role('button',name=name,exact=True).tap()
    def stroke(delay=950):
        page.wait_for_timeout(delay)
        a,op,b=panel.locator('.wm-dive-question').inner_text().split()
        a,b=int(a),int(b)
        answer={'×':a*b,'+':a+b,'−':a-b}[op]
        panel.locator(f'[data-dive-answer="{answer}"]').tap()
    for _ in range(4):stroke()
    expect(panel).to_have_attribute('data-phase','bed');page.wait_for_timeout(1300)
    press('Lift the clapper');page.wait_for_timeout(900);press('Surface now')
    stroke();stroke()
    expect(panel).to_have_attribute('data-phase','surfaced')
    finish=page.get_by_role('button',name='Hang up the clapper')
    finish.wait_for();page.wait_for_timeout(700);finish.tap()
    expect(page.get_by_role('heading',name='The Third Step · Complete')).to_be_visible();page.wait_for_timeout(1700)
    session.send('Page.stopScreencast');ctx.close();browser.close()
    assert not errors,errors
    assert len(frames)>40,len(frames)
    listfile=Path(frames_dir)/'shots.txt'
    with listfile.open('w') as out:
        for i,(name,t) in enumerate(frames):
            nt=frames[i+1][1] if i+1<len(frames) else None
            dur=min(1.7,max(.012,nt-t)) if nt is not None and t is not None else .18
            out.write(f"file '{name}'\nduration {dur:.4f}\n")
        out.write(f"file '{frames[-1][0]}'\n")
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(listfile),
        '-vf','fps=24,pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-movflags','faststart',str(dest)],check=True)
    print(f'PASS portrait clip ({len(frames)} captured frames): {dest}')
