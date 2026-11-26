"""Independent portrait smoke of Bellkeeper's Cottage objective states."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    b = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'))
    url = f'http://127.0.0.1:{host.server_port}/forest-cottage/'
    errors = []

    def new_save(story, pos=None, width=393, height=852):
        ctx = b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        data = {'started': True, 'story': {'outfitterQuestComplete': True, **story}}
        if pos:
            data['cottagePosition'] = dict(zip(('x','y'), pos))
        page.add_init_script(f"""if(!localStorage.getItem('{KEY}')){{
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(data))});
        }}""")
        page.goto(url, wait_until='domcontentloaded')
        return ctx, page

    def check(page, clue):
        hud = page.locator('#hint')
        leave = page.get_by_role('button',name='↶ Village')
        expect(hud).to_be_visible()
        expect(hud).to_have_text(clue)
        a, z = hud.bounding_box(), leave.bounding_box()
        assert z['y'] + z['height'] < a['y']
        music = page.get_by_role('button',name='♫ Music on')
        if music.is_visible():
            m = music.bounding_box()
            assert m['y'] + m['height'] < a['y']
        assert z['height'] >= 44

    c, page = new_save({})
    expect(page.get_by_text('Read the journal on the workbench. In the dark, a voice whispers, “Remember my name.”')).to_be_visible()
    page.get_by_role('button',name='Search the workshop').tap()
    check(page,'Read the journal on the workbench.')
    if os.getenv('WM_BELL_SHOT'):
        page.screenshot(path=os.environ['WM_BELL_SHOT'])
    c.close()

    c, page = new_save({'cottageVisited':True}, (286,494))
    page.get_by_role('button',name='Read workbench journal').tap()
    expect(page.get_by_role('heading',name='Ilya’s journal · The last night')).to_be_visible()
    page.get_by_role('button',name='Turn the page').tap()
    page.get_by_role('button',name='Close the journal').tap()
    check(page,'Examine the stopped clock.')
    page.reload()
    check(page,'Examine the stopped clock.')
    c.close()

    def center(target):
        box = target.bounding_box()
        return (box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)

    def clock_touch_handoff(width, height):
        ctx, page = new_save({'cottageVisited': True, 'cottageJournalRead': True}, (493,442), width, height)
        page.get_by_role('button', name='Examine the stopped clock').tap()
        dial = page.get_by_role('slider', name='Clock hand')
        expect(dial).to_be_visible()
        clock = page.locator('dialog.clock-echo')
        session = ctx.new_cdp_session(page)
        # Chrome can omit its synthetic mouse click on the tap following a drag.
        # Make that browser outcome deterministic for just the first catch.
        clock.locator('.echo-seat').evaluate('''button=>button.addEventListener('touchend',
            event=>event.preventDefault(), {once:true, passive:false})''')

        def finger(event, point=None):
            touches = [] if point is None else [dict(x=point[0], y=point[1], id=1)]
            session.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': touches})

        previous = 12
        for catches, hour in enumerate((3, 6, 12), 1):
            a = center(clock.locator(f'[data-hour="{previous}"]'))
            z = center(clock.locator(f'[data-hour="{hour}"]'))
            finger('touchStart', a)
            finger('touchMove', ((a[0] + z[0]) / 2, (a[1] + z[1]) / 2))
            finger('touchMove', z)
            finger('touchEnd')
            # No wait between lifting the dragging finger and the next real tap.
            page.touchscreen.tap(*center(clock.locator('.echo-seat')))
            page.wait_for_function(
                '([key,n])=>JSON.parse(localStorage.getItem(key)).story.cottageClockEcho?.catches===n',
                arg=[KEY, catches], timeout=1500)
            previous = hour
        session.detach()

        page.evaluate('window.qaClockRandom=Math.random; Math.random=()=>.95')
        clock.get_by_role('button', name='Turn the winding key').tap()
        page.evaluate('Math.random=window.qaClockRandom; delete window.qaClockRandom')
        page.evaluate('''window.qaRoomClicks=0; document.addEventListener('click', e=>{
            if(!e.target.closest('.clock-echo')) window.qaRoomClicks++;
        })''')
        clock.get_by_role('button', name='Go to the mirror').tap()
        expect(clock).to_have_count(0)
        mirror = page.get_by_role('button', name='Lift the mirror cloth')
        expect(mirror).to_be_visible()
        expect(page.locator('#dialog-shade')).to_be_hidden()
        assert page.evaluate('window.qaRoomClicks') == 0, 'clock release sent a click into the room'
        mirror.tap()
        expect(page.get_by_role('heading', name='A face in the dark glass')).to_be_visible()
        assert page.evaluate('window.qaRoomClicks') == 1, 'the next intentional room tap must work'
        ctx.close()
        print(f'PASS {width}×{height}: fast clock drag then Set catch; one intentional tap opens the mirror.')

    for width, height in ((393, 852), (320, 680)):
        clock_touch_handoff(width, height)

    story = {'cottageVisited':True, 'cottageJournalRead':True}
    for flag, hint in (
        ('cottageClockSet','Lift the mirror cloth.'),
        ('cottageMirrorHeard','Examine the blue handbell by the door.'),
        ('cottageBellTuned','Ring the blue handbell again.'),
        ('cottageShadeDefeated','Talk to Ilya Thorn.'),
        ('cottageComplete','Next: Visit the Alchemist’s Workshop.'),
    ):
        story[flag] = True
        c, page = new_save(story)
        check(page,hint)
        c.close()
    for width, height in ((320, 680), (393, 852)):
        c, page = new_save({'cottageVisited':True,'cottageShadeDefeated':True,'cottageComplete':True}, width=width, height=height)
        toast, hud = page.locator('#note'), page.locator('#hint')
        music, leave = page.locator('#battle-music-button'), page.locator('#leave')
        expect(toast).to_have_class('note show')
        check(page, 'Next: Visit the Alchemist’s Workshop.')
        expect(music).to_be_visible()
        a, t, m, z = (el.bounding_box() for el in (hud, toast, music, leave))
        assert a['y'] + a['height'] < t['y'], (width, a, t)
        assert max(m['y'] + m['height'], z['y'] + z['height']) < a['y']
        assert m['x'] + m['width'] < z['x']
        assert t['x'] >= 0 and t['x'] + t['width'] <= width
        if width == 320:
            assert hud.evaluate("el=>{const r=document.createRange();r.selectNodeContents(el);return r.getClientRects().length}") >= 2
        if os.getenv('WM_BELL_TOAST_SHOT'):
            page.wait_for_function("Number(getComputedStyle(document.querySelector('#note')).opacity) > 0.95")
            page.screenshot(path=f'{os.environ["WM_BELL_TOAST_SHOT"]}-{width}.png')
        music.tap()
        expect(music).to_have_attribute('aria-pressed','true')
        music.tap()
        expect(music).to_have_attribute('aria-pressed','false')
        leave.tap()
        expect(page).to_have_url(url.replace('/forest-cottage/','/village-2d/'))
        c.close()
    print('PASS: visible entrance toast never overlaps the wrapping objective; Music and Village work at 320 and 393 portrait widths.')
    assert not errors, errors
    b.close()
    print('PASS: 393×852 touch, actual intro and journal, reload, readable short guidance through all cottage stages.')
