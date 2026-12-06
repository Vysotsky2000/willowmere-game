"""Use the actual village door and retry the handbell save without redoing math."""
import json
import os
import re
import sys
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1].rstrip('/')
reproduce = '--reproduce' in sys.argv
key = 'math-quest-willowmere-v3'
state = dict(started=True, horrorQuiet=True, gold=17, xp=23, stats={'WIS': 19},
             skills={'Spot': 6}, villagePosition=dict(x=397, y=970, face='up'),
             cottagePosition=dict(x=176, y=1298, face='up'),
             story=dict.fromkeys(('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
                'shopDoorOpen', 'outfitterQuestComplete', 'cottageVisited', 'cottageJournalRead',
                'cottageClockSet', 'cottageMirrorHeard'), True))
with sync_playwright() as pw:
    opts = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        opts.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**opts)
    for w, h in ((393, 852), (320, 680)):
        with browser.new_context(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True,
                                 reduced_motion='reduce') as context:
            page = context.new_page()
            page.set_default_timeout(23000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.add_init_script(f"""if (!sessionStorage.seeded) {{
              sessionStorage.seeded = '1';
              localStorage.setItem('willowmere-selected-character-v1','1');
              localStorage.setItem('{key}', {json.dumps(json.dumps(state))});
            }}
            const put = Storage.prototype.setItem;
            Storage.prototype.setItem = function(k,v) {{
              if(window.denyBell && k==={key!r} && JSON.parse(v).story?.cottageBellTuned &&
                 !JSON.parse(this.getItem(k)).story?.cottageBellTuned)
                throw new DOMException('QA blocked one transition','QuotaExceededError');
              return put.call(this,k,v);
            }};""")
            def btn(name):
                return page.get_by_role('button', name=name, exact=True)
            def save():
                return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', key)
            page.goto(base+'/village-2d/', wait_until='domcontentloaded', timeout=45000)
            btn('Enter the Bellkeeper’s Cottage').tap()
            expect(page).to_have_url(base+'/forest-cottage/')
            btn('Examine the blue handbell').tap()
            expect(page.get_by_role('heading', name='The missing twelfth note')).to_be_visible()
            page.evaluate('window.denyBell = true')
            btn('Restore the note · math & Spot').tap()
            overlay = page.locator('.wm-check-overlay')
            expect(overlay).to_be_visible()
            for q in overlay.locator('[data-q]').all():
                a, b = map(int, re.findall(r'\d+', q.inner_text()))
                q.tap()
                overlay.get_by_role('button', name=f'Answer {a*b}', exact=True).tap()
            if reproduce:
                expect(btn('Stand and fight')).to_be_visible()
                assert not save()['story'].get('cottageBellTuned')
                print(f'REPRO {w}x{h}: boss offered despite failed write', flush=True)
                continue
            retry = btn('Try saving the note again')
            for _ in range(2):
                expect(page.get_by_text('Could not save the note.', exact=True)).to_be_visible()
                expect(btn('Stand and fight')).to_be_hidden()
                assert not save()['story'].get('cottageBellTuned')
                if _ == 0:
                    retry.tap()
            page.evaluate('window.denyBell = false')
            retry.tap()
            expect(btn('Stand and fight')).to_be_visible()
            expect(overlay).to_be_hidden()
            assert save()['story']['cottageBellTuned']
            btn('Retreat for now').tap()
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#hint')).to_have_text('Ring the blue handbell again.')
            btn('Examine the blue handbell').tap()
            assert save()['xp']==23 and save()['gold']==17
            btn('Confront the Bellwraith').tap()
            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=bellwraith$'))
            assert not errors, errors
            print(f'PASS {w}x{h}: retry saved the note without replay; retreat and return work', flush=True)
    browser.close()
