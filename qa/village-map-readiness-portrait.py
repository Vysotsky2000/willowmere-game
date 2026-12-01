"""Race the actual Village Map control against a held campaign dependency."""
import asyncio
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

async def exercise(browser, base, returned):
    width, height = (320, 680) if returned else (393, 852)
    context = await browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True)
    page = await context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    state = {'started': True, 'story': {}, 'inventory': {}}
    if returned:
        flags = ('healerRescued', 'tavernQuestComplete', 'libraryQuestComplete',
                 'outfitterQuestComplete', 'cottageComplete', 'alchemistWorkshopComplete')
        state['story'] = dict.fromkeys(flags, True)
        state['story']['alchemistSearch'] = {'rescued': True}
        state['inventory']['gardenSurveySketch'] = True
    await page.add_init_script(f"""if(!sessionStorage.wmSeeded){{
      sessionStorage.wmSeeded=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem('{KEY}', {json.dumps(json.dumps(state))});
    }}""")
    if returned:
        await page.goto(base + '/alchemist-workshop/')
        await expect(page.locator('#hint')).to_have_text('The alchemist is safe.')
        await expect(page.get_by_role('button', name='View survey sketch', exact=True)).to_be_visible()

    campaign_seen, campaign_release = asyncio.Event(), asyncio.Event()
    artwork_seen, artwork_release = asyncio.Event(), asyncio.Event()
    async def hold_campaign(route):
        campaign_seen.set()
        await campaign_release.wait()
        await route.continue_()
    async def hold_artwork(route):
        artwork_seen.set()
        await artwork_release.wait()
        await route.continue_()
    await page.route('**/village-campaign.js*', hold_campaign)
    await page.route('**/willowmere-overworld-lamps-v2.png', hold_artwork)

    if returned:
        await page.locator('#leave').tap(no_wait_after=True)
        await page.wait_for_url(base + '/village-2d/', wait_until='commit')
    else:
        await page.goto(base + '/village-2d/', wait_until='commit')
    try:
        await asyncio.wait_for(campaign_seen.wait(), timeout=20)
        map_button = page.locator('#village-map')
        await expect(map_button).to_be_visible()
        await expect(map_button).to_be_disabled()
        await expect(map_button).to_have_text('Map loading…')
        target = await map_button.bounding_box()
        assert target['height'] >= 44
        assert await map_button.evaluate("el=>getComputedStyle(el).cursor") == 'wait'
        # Coordinates exercise a real early tap rather than a locator that waits to be enabled.
        await page.touchscreen.tap(target['x'] + target['width']/2, target['y'] + target['height']/2)
        await expect(page.get_by_label('Current objective')).to_have_count(0)
        if os.getenv('WM_MAP_READY_SHOT') and not returned:
            await page.screenshot(path=f'{os.environ["WM_MAP_READY_SHOT"]}-loading.png', timeout=4000)

        campaign_release.set()
        await asyncio.wait_for(artwork_seen.wait(), timeout=20)
        await expect(map_button).to_be_enabled()
        await expect(map_button).to_contain_text('Village Map')
        assert not artwork_release.is_set()
        # Opening the sheet shouldn't depend on the painting having loaded.
        await map_button.tap()
        goal = page.get_by_label('Current objective')
        await expect(goal).to_contain_text('Beneath Garrick’s Garden' if returned else 'Healer’s Cottage')
        if returned:
            await expect(goal).to_contain_text('Enter beneath the garden')
        else:
            await expect(goal.get_by_role('button', name='Battle now', exact=True)).to_be_in_viewport()
            await expect(page.get_by_role('button', name='Battle now', exact=True)).to_have_count(1)
            await expect(goal.get_by_role('button', name='Find battles · Western lane')).to_have_count(0)
            await expect(page.get_by_role('button', name='Find battles · Western lane')).to_be_attached()
        artwork_release.set()
        await expect(page.locator('#world')).to_have_attribute('data-ready-ms', re.compile(r'\d+'))
        if not returned:
            await expect(page.locator('#message')).to_have_text('Village Map → Battle now for lockpicks.')
        if os.getenv('WM_MAP_READY_SHOT'):
            await page.screenshot(path=f'{os.environ["WM_MAP_READY_SHOT"]}-{width}.png')
        assert not errors, errors
        print(f'PASS: {width} portrait, visibly disabled while campaign loads, first enabled tap opens the correct quest before the painting arrives.')
    finally:
        campaign_release.set()
        artwork_release.set()
        await context.close()

async def main(base):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(executable_path=os.getenv('WM_CHROME'))
        await exercise(browser, base, False)
        await exercise(browser, base, True)
        await browser.close()

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    asyncio.run(main(f'http://127.0.0.1:{server.server_port}'))
