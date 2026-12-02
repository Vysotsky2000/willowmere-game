"""Copy a disposable hero from Saves, play a real fight, and verify isolation."""
import importlib.util
import json
import os
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zoneinfo import ZoneInfo
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import expect,sync_playwright

root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('hunts',root/'qa/todays-hunt-portrait.py')
hunts=importlib.util.module_from_spec(spec);spec.loader.exec_module(hunts)
key='math-quest-willowmere-v3'
source=key
target=key+'-slot-4'
state=dict(started=True,className='Fighter',level=6,xp=28,hp=24,maxHp=24,gold=55,weapon=2,
           story={'cottageComplete':True,'healerRescued':True,'alchemistWorkshopComplete':True},
           inventory={'bellkeeperCharm':True},villagePosition={'x':787,'y':544,'face':'down'})
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def copyfile(self,a,b):
        try: super().copyfile(a,b)
        except (BrokenPipeError,ConnectionResetError): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    options={'executable_path':os.getenv('WM_CHROME')}
    if trust:=os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
    browser=pw.chromium.launch(**options)
    base=os.getenv('WM_COPY_BASE',f'http://127.0.0.1:{server.server_port}').rstrip('/')
    for w,h in ((393,852),(320,680)):
        with browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce',timezone_id='Europe/Moscow') as ctx:
            p=ctx.new_page()
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('response',lambda r:os._exit(49) if r.status==429 else None)
            p.clock.set_fixed_time(datetime(2026,12,4,18,tzinfo=ZoneInfo('Europe/Moscow')))
            p.add_init_script(f"""if(!sessionStorage.wmCopyFixture){{
              sessionStorage.wmCopyFixture=1;
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('willowmere-character-names-v1','{{"1":"Rowan","2":"Ash","3":"Fern"}}');
              for(const k of {json.dumps([source,key+'-slot-2',key+'-slot-3'])})
                localStorage.setItem(k,{json.dumps(json.dumps(state))});
              localStorage.setItem('{source}-west-forest-light-v1','daylight');
            }}""")
            p.goto(base+'/village-2d/',wait_until='domcontentloaded')
            save_button=p.get_by_role('button',name='Choose saved character')
            save_button.tap(timeout=30000)
            card=lambda n:p.locator(f'[data-save-card="{n}"]')
            read=lambda k:p.evaluate('k=>localStorage.getItem(k)',k)
            original=read(source)
            copy=card(1).get_by_role('button',name='Copy save')
            assert copy.bounding_box()['height']>=44
            p.evaluate("""key=>{
              const set=Storage.prototype.setItem;
              Storage.prototype.setItem=function(k,v){
                if(k===key&&!window.deniedCopy){window.deniedCopy=true;throw new DOMException('Full','QuotaExceededError');}
                return set.call(this,k,v);
              };
            }""", target)
            copy.tap()
            expect(card(1)).to_contain_text('Could not save the copy. The original is unchanged.')
            expect(card(4)).to_contain_text('Empty')
            assert read(target) is None and read(target+'-west-forest-light-v1') is None
            assert read('willowmere-character-slots-v1') is None
            assert read(source)==original
            copy.tap()
            clone=card(4)
            expect(clone).to_contain_text('Rowan (copy)')
            expect(clone).to_contain_text('Copy saved. The original is unchanged.')
            expect(clone.get_by_role('button',name='Play this character')).to_be_focused()
            expect(card(5)).to_contain_text('Empty')
            assert read(target+'-west-forest-light-v1')=='daylight'
            copied=json.loads(read(target))
            assert copied.pop('localSaveCopy') is True
            assert copied==json.loads(original)
            assert p.evaluate('WillowmereProfiles.activeSlot()')==1
            if folder:=os.getenv('WM_COPY_SHOTS'):
                path=Path(folder);path.mkdir(parents=True,exist_ok=True)
                p.screenshot(path=path/f'{w}-copy.png')
            with p.expect_navigation(wait_until='load'):
                clone.get_by_role('button',name='Play this character').tap()
            p.wait_for_function('window.WillowmereProfiles?.activeSlot()===4')
            p.locator('#village-map').tap()
            p.get_by_role('button',name='Today’s Hunt').tap()
            hunts.find(p)
            kind=parse_qs(urlparse(p.url).query).get('dailyHunt',[None])[0]
            assert kind in ('carry','sixes','block'),p.url
            panel=hunts.solve(p,kind)
            expect(panel).to_contain_text(('2' if kind=='sixes' else '1')+'/6 enemies defeated')
            hunts.continue_play(p)
            after=json.loads(read(target))
            assert after['gold']>state['gold'] and after['localSaveCopy']
            assert after['story']['alchemistWorkshopComplete']
            assert read(source)==original
            assert not errors,errors
            print(f'PASS {w}: failed copy rolls back, fourth-slot copy opens, real fight updates only its own save',flush=True)
    browser.close()
