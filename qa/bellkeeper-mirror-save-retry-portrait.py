"""Run against a Willowmere URL using a disposable touch profile."""
import os,json,sys
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1];key='math-quest-willowmere-v3'
s=dict(started=True,horrorQuiet=True,gold=17,xp=23,story=dict(healerRescued=True,tavernQuestComplete=True,libraryQuestComplete=True,shopDoorOpen=True,outfitterQuestComplete=True,cottageVisited=True,cottageJournalRead=True,cottageClockSet=True),villagePosition=dict(x=397,y=970,face='up'),cottagePosition=dict(x=666,y=489))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('WM_CHROME'))
 for w,h in ((393,852),(320,680)):
  with b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion='reduce') as ctx:
   p=ctx.new_page();p.set_default_timeout(23000)
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script(f"""if(!sessionStorage.seeded){{sessionStorage.seeded='1';localStorage.setItem('willowmere-selected-character-v1','1');localStorage.setItem('{key}',{json.dumps(json.dumps(s))});}}
     const savedSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){{if(window.denyMirror && k==={key!r} && JSON.parse(v).story?.cottageMirrorHeard && !JSON.parse(this.getItem(k)).story?.cottageMirrorHeard)throw new DOMException('QA blocked one transition','QuotaExceededError');return savedSet.call(this,k,v)}};""")
   def save():return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
   def btn(n):return p.get_by_role('button',name=n,exact=True)
   p.goto(base+'/village-2d/',wait_until='domcontentloaded',timeout=45000)
   btn('Enter the Bellkeeper’s Cottage').tap()
   expect(p).to_have_url(base+'/forest-cottage/')
   p.evaluate('window.denyMirror=true')
   btn('Lift the mirror cloth').tap()
   expect(p.get_by_text('Could not save the clue.',exact=True)).to_be_visible()
   expect(btn('Go to the blue handbell')).to_be_hidden()
   assert not save()['story'].get('cottageMirrorHeard')
   btn('Try saving the clue again').tap()
   expect(p.get_by_text('Could not save the clue.',exact=True)).to_be_visible()
   assert not save()['story'].get('cottageMirrorHeard')
   p.evaluate('window.denyMirror=false')
   btn('Try saving the clue again').tap()
   expect(btn('Go to the blue handbell')).to_be_visible()
   btn('Go to the blue handbell').tap()
   btn('Examine the blue handbell').tap()
   expect(p.get_by_role('heading',name='The missing twelfth note')).to_be_visible()
   assert save()['story']['cottageMirrorHeard'] and save()['xp']==23 and save()['gold']==17 and not errors
   print(f'PASS {w}x{h}: mirror stays retryable after two denied saves; recovery opens the real blue handbell',flush=True)
 b.close()
