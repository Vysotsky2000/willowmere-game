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

    def new_save(story, pos=None):
        ctx = b.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,reduced_motion='reduce')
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
    assert not errors, errors
    b.close()
    print('PASS: 393×852 touch, actual intro and journal, reload, readable short guidance through all cottage stages.')
