"""Tap the East Village's real Pack and Saves controls with disposable profiles."""
import json
import os
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
bell = runpy.run_path(str(ROOT / 'qa/bell-beneath-well-portrait.py'))
KEY = 'math-quest-willowmere-v3'
SELECTED = 'willowmere-selected-character-v1'
PACK = 'Open hero collection and equipment'
SAVES = 'Choose saved character'


def run(page, base):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    first, second = bell['old_save'](), bell['old_save']()
    first['villagePosition'] = {'x': 1102, 'y': 656, 'face': 'right'}
    first['story']['eastHouses'] = {'dog': 'trail'}
    first['shopOwned'] = {'buckler': True}
    second['story']['eastHouses'] = {'dog': 'home'}
    second['eastVillagePosition'] = {'room': 'orenHome'}
    second['xp'] = 77
    opening = {'started': True, 'className': 'Rogue', 'level': 1, 'story': {}, 'inventory': {}}
    slots = {KEY: first, KEY + '-slot-2': second, KEY + '-slot-3': opening,
             'willowmere-character-names-v1': {'1': 'Rowan', '2': 'Alder', '3': 'Violet'}}
    page.add_init_script(f"""if (!localStorage.getItem('{KEY}')) {{
      for (const [k,v] of Object.entries({json.dumps(slots)}))localStorage.setItem(k,JSON.stringify(v));
      localStorage.setItem('{SELECTED}','1');
    }}""")
    # Walk the real bridge, then tap Enter East Village.
    bell['enter_district'](page, base, False)
    bell['wait_room'](page, 'street')
    pack, saves = button(PACK), button(SAVES)
    for control in (pack, saves):
        bell['viewport'](page, control)
        bounds=control.bounding_box()
        assert bounds['width']>=44 and bounds['height']>=44,bounds

    scene=page.locator('#east-scene')
    bx, by, zoom = map(float,scene.get_attribute('data-camera').split(','))
    vw,vh=page.locator('#east-view').evaluate("e => [e.clientWidth,e.clientHeight]")
    cover=max(vw/1000,vh/(1000*1024/1536))
    assert abs(zoom/cover-1.08)<.001,(zoom,cover)
    assert bx>=0 and by>=0
    bell['viewport'](page,button('Return to the bridge'))
    position=scene.get_attribute('data-hero')
    pack.tap()
    inventory=page.get_by_role('dialog', name='Hero collection and equipment')
    expect(inventory).to_be_visible()
    bell['shot'](page,'east-shared-pack')
    page.keyboard.press('ArrowRight')
    expect(scene).to_have_attribute('data-hero', position)
    inventory.get_by_role('button', name='Gear', exact=True).tap()
    buckler=inventory.locator('[data-wc-id="buckler"]')
    expect(buckler).to_be_visible()
    buckler.tap()
    inventory.locator('[data-wmi-equip="buckler"]').tap()
    assert page.evaluate("()=>WillowmereInventory.wornId(WillowmereProfiles.readSlot(1),'shield')") == 'buckler'
    button('Close inventory').tap()
    expect(inventory).to_be_hidden()
    expect(pack).to_be_focused()

    saves.tap()
    picker=page.get_by_role('dialog',name='Your characters')
    expect(picker).to_be_visible()
    bell['shot'](page,'east-save-picker')
    page.keyboard.press('ArrowLeft')
    expect(scene).to_have_attribute('data-hero', position)
    expect(picker.get_by_role('button',name='Rowan Slot 1 · Level 8 · Playing now')).to_be_visible()
    button('Close saves').tap()
    expect(saves).to_be_focused()
    page.keyboard.down('ArrowRight')
    page.wait_for_function("previous=>document.querySelector('#east-scene').dataset.hero!==previous", arg=position)
    page.keyboard.up('ArrowRight')
    saves.tap()
    last_x,last_y=map(float,scene.get_attribute('data-hero').split(','))
    before = page.evaluate("()=>WillowmereProfiles.readSlot(1)")
    assert before['story']['eastHouses']['dog']=='trail'
    checkpoint=before['eastVillagePosition']
    street_version=page.evaluate("()=>WillowmereEastLayout.rooms.street.checkpointVersion")
    assert street_version and checkpoint['streetVersion']==street_version,checkpoint
    assert abs(checkpoint['x']-last_x)<=1 and abs(checkpoint['y']-last_y)<=1, (checkpoint,last_x,last_y)
    picker.get_by_role('button',name='Alder Slot 2 · Level 8').tap()
    bell['wait_room'](page,'orenHome')
    assert page.evaluate("()=>WillowmereEastLayout.rooms.orenHome.cameraZoom")==None
    assert page.evaluate("()=>WillowmereProfiles.activeSlot()")==2
    assert page.evaluate("()=>WillowmereProfiles.readSlot(1)")==before
    assert page.evaluate("()=>WillowmereProfiles.readSlot(2).xp")==77
    assert page.evaluate("()=>WillowmereProfiles.readSlot(2).story.eastHouses.dog")=='home'
    pack.tap()
    expect(inventory).to_be_visible()
    expect(inventory.locator('#wmi-summary')).to_contain_text('Alder')
    button('Close inventory').tap()
    saves.tap()
    picker.get_by_role('button',name='Rowan Slot 1 · Level 8').tap()
    bell['wait_room'](page,'street')
    resumed_x,resumed_y=map(float,scene.get_attribute('data-hero').split(','))
    assert abs(resumed_x-checkpoint['x'])<=1 and abs(resumed_y-checkpoint['y'])<=1, (resumed_x,resumed_y,checkpoint)
    assert page.evaluate("()=>WillowmereProfiles.readSlot(1).story.eastHouses.dog")=='trail'
    saves.tap()
    picker.get_by_role('button',name='Violet Slot 3 · Level 1').tap()
    expect(page).to_have_url(base+'/village-2d/')
    assert page.evaluate("()=>WillowmereProfiles.activeSlot()")==3
    assert not errors,errors


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(bell['Quiet'],directory=str(ROOT))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),args=['--mute-audio'])
        for width,height in ((393,852),(320,680)):
            with browser.new_context(viewport={'width':width,'height':height},is_mobile=True,
                                     has_touch=True,reduced_motion='reduce',user_agent=bell['AGENT']) as ctx:
                page=ctx.new_page()
                page.set_default_timeout(12000)
                run(page,f'http://127.0.0.1:{host.server_port}')
                print(f'PASS {width}×{height}: Pack equipment, locked movement, isolated saves, East and village resumes.',flush=True)
        browser.close()
