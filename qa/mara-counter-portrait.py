"""Exercise Mara through the production pages at phone size. Set MARA_CHROME to use a local Chromium binary."""
import asyncio
import os
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[1]

class Quiet(SimpleHTTPRequestHandler):

    def log_message(self, *a):
        pass

def server():
    http = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
    Thread(target=http.serve_forever, daemon=True).start()
    return http

async def run():
    http = server()
    url = os.getenv('MARA_BASE',f'http://127.0.0.1:{http.server_port}').rstrip('/')
    async with async_playwright() as pw:
        launch=dict(executable_path=os.getenv('MARA_CHROME'), args=['--single-process', '--no-zygote'] if os.getenv('MARA_SINGLE_PROCESS') else [])
        if trust:=os.getenv('WM_TRUST_HOME'):
            launch.update(proxy={'server':os.environ['HTTPS_PROXY']},env={**os.environ,'HOME':trust})
        browser = await pw.chromium.launch(**launch)
        width=int(os.getenv('MARA_WIDTH','393'))
        ctx = await browser.new_context(viewport={'width': width, 'height': 680 if width==320 else 852}, device_scale_factor=1, is_mobile=True, has_touch=True)
        p = await ctx.new_page()
        p.set_default_timeout(5500)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        await p.add_init_script("if(!sessionStorage.seeded){sessionStorage.seeded=1;\n    localStorage.setItem('willowmere-selected-character-v1','1');\n    localStorage.setItem('math-quest-willowmere-v3', JSON.stringify({started:true,className:'Fighter',hp:3,maxHp:6,gold:2,silver:3,xp:4,level:2,inventory:{riverPerch:true,riverPerchCount:5},story:{tavernVisited:true,healerRescued:true},tavernPosition:{x:646,y:515},villagePosition:{x:534,y:921,face:'up'}}));}\n  ")

        def do(act):
            return p.locator('#mara-counter [data-do="' + act + '"]')

        def bt(name):
            return p.get_by_role('button', name=name, exact=True)

        async def state():
            return await p.evaluate('WillowmereProfiles.readSlot(1)')

        async def trade_fits():
            main = p.locator('.mc-main')
            assert await main.evaluate('(el)=>el.scrollTop') == 0
            region = await main.bounding_box()
            for name in ('confirm','menu','add-0','add-1','add-2'):
                btn = await do(name).bounding_box()
                assert min(btn['width'],btn['height'])>=44,(name,btn)
                assert btn['y']>=region['y'] and btn['y']+btn['height']<=region['y']+region['height']+.5,(name,btn,region)


        async def talk():
            await p.locator('#interact').tap()
            await bt('Mara’s counter').tap()
            if not await p.locator('#mara-counter').is_visible():
                await bt('Mara’s counter').tap()

        async def many(act, n, delay=95):
            for i in range(n):
                await do(act).tap()
                await p.wait_for_timeout(delay)
        try:
            await p.goto(url + '/tavern/')
            await talk()
            assert await p.evaluate('WillowmereBattleMusic.status().battle') == 'mara-counter'
            await do('tab-Sell').tap()
            await do('sell-riverPerch').tap()
            await trade_fits()
            before=await state()
            assert await do('confirm').is_disabled()
            await do('confirm').evaluate('(b)=>b.click()')
            assert (await state())==before
            await do('add-0').tap()
            await do('add-0').tap()
            assert await do('confirm').is_enabled()
            returned = do('remove-0')
            await returned.focus()
            await p.keyboard.press('Enter')
            assert await returned.locator('b').inner_text() == '×1'
            assert await returned.evaluate('b=>document.activeElement===b')
            await p.keyboard.press('Enter')
            assert await returned.count() == 0
            assert await do('add-0').evaluate('b=>document.activeElement===b')
            await trade_fits()
            assert await do('confirm').is_disabled()
            if shot:=os.getenv('MARA_TRAY_SHOT'):
                await p.screenshot(path=f'{shot}-{width}.png')
            await many('add-1', 3)
            await do('confirm').tap()
            await p.get_by_text('Received 3 silver.').wait_for()
            wallet = await state()
            assert (wallet['gold'], wallet['silver'], wallet['copper']) == (3, 0, 5)
            await do('menu').tap()
            await do('tab-Cook').tap()
            await do('cook-perch').tap()
            await many('add-1', 7)
            await do('confirm').tap()
            await do('eat-perch').wait_for()
            await do('eat-perch').tap()
            await do('tab-Cook').wait_for()
            assert (await state())['hp'] == 5
            await do('cook-perch').tap()
            await trade_fits()
            assert 'You paid 1 gold. Dinner cost 7 silver. Take your change.' in await p.locator('.mc-trade h2').inner_text()
            await many('add-1', 2)
            await many('add-0', 10, 25)
            await do('confirm').tap()
            await do('eat-perch').wait_for()
            await do('eat-perch').tap()
            await do('tab-Cook').wait_for()
            assert (await state())['hp'] == 6
            prev = await state()
            await do('cook-perch').tap()
            await do('add-2').tap()
            await do('confirm').evaluate('(b)=>{b.click();b.click()}')
            await p.locator('.mc-slapped').wait_for()
            await p.wait_for_timeout(120)
            z = await state()
            assert z['hp'] == 5 and [z[k] for k in ['gold', 'silver', 'copper', 'inventory']] == [prev[k] for k in ['gold', 'silver', 'copper', 'inventory']]
            await do('menu').tap()
            await do('cook-stew').tap()
            assert 'Dive and gather a clam' in await p.locator('.mc-note').inner_text()
            await do('sound').tap()
            assert not await p.evaluate('WillowmereBattleMusic.status().enabled')
            await do('leave').tap()
            assert await p.evaluate('WillowmereBattleMusic.status().battle') == 'tavern'
            assert not await p.evaluate('WillowmereBattleMusic.status().enabled')
            await p.reload()
            assert (await state())['maraCounter']['recipes']['perch']
            await p.goto(url + '/village-2d/')
            await p.get_by_text('Search the campsite', exact=True).tap()
            await p.get_by_role('button', name='Pick wild mint').tap()
            assert (await state())['inventory']['wildMint'] == 1
            await p.goto(url + '/tavern/')
            await talk()
            await do('tab-Brew').tap()
            await do('cook-mint').tap()
            await many('add-1', 1)
            await many('add-0', 2)
            await do('confirm').tap()
            await do('eat-mint').wait_for()
            await p.reload()
            await talk()
            await do('ready-mint').tap()
            await do('eat-mint').tap()
            await do('tab-Cook').wait_for()
            z = await state()
            assert 'wildMint' not in z['inventory'] and z['hp'] == 6 and (z['maraCounter']['servings']['mint'] == 0) and z['maraCounter']['recipes']['mint']
            await do('tab-Cook').tap()
            await do('cook-soup').tap()
            await many('add-1', 5)
            await do('confirm').tap()
            await p.get_by_text('Wrapped for Alden, Nell or Ilya.').wait_for()
            assert (await state())['inventory']['riverFishSoup']
            assert not errors, errors
            print('PASS: sale, purse migration, exact, mixed change, eating and capped healing, double confirmation, missing ingredient clue, cue switching and mute, gathering from camp, tea brewing, preserved serving/recipes across reload, delivery soup.', flush=True)
        except Exception:
            print(p.url, (await p.locator('body').inner_text())[-2500:], errors, flush=True)
            raise
        finally:
            await ctx.close()
            await browser.close()
            http.shutdown()
            http.server_close()
if __name__ == '__main__':
    asyncio.run(run())
