import asyncio, os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.async_api import async_playwright

ROOT=Path(__file__).resolve().parents[1]

async def run():
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self,*args): pass
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        async with async_playwright() as p:
            browser=await p.chromium.launch(executable_path=os.getenv('NELL_CHROME'))
            ctx=await browser.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,reduced_motion='reduce')
            page=await ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.set_default_timeout(18000)
            await page.add_init_script("""if(!sessionStorage.seeded){
                sessionStorage.seeded=1;
                localStorage.setItem('willowmere-selected-character-v1','1');
                localStorage.setItem('math-quest-willowmere-v3',JSON.stringify({
                  started:true,className:'Fighter',hp:4,maxHp:6,gold:9,story:{healerRescued:true},
                  inventory:{lastMorningLetter:true,riverFishSoup:true}
                }));
            }""")
            def btn(name): return page.get_by_role('button',name=name,exact=True)
            async def read():
                return await page.evaluate("JSON.parse(localStorage.getItem('math-quest-willowmere-v3'))")
            async def approach():
                await page.keyboard.down('ArrowUp')
                await btn('Speak to Nell').wait_for()
                await page.keyboard.up('ArrowUp')
            async def check_art(part):
                img=page.locator('.wood-prop')
                await img.evaluate('(i)=>i.decode()')
                assert part in await img.get_attribute('src')
                assert (await img.bounding_box())['width']>70
                assert await page.evaluate('document.querySelector("dialog").getBoundingClientRect().right <= innerWidth')
            await page.goto(f'http://127.0.0.1:{server.server_port}/west-cottage/')
            original=await read()
            await approach()
            assert await btn('Bring Nell the soup').is_visible()
            await btn('Speak to Nell').tap()
            await check_art('wood-basket')
            await btn('Come back later').tap()
            assert await read()==original
            await btn('Speak to Nell').tap()
            await btn('Go with Nell').tap()
            await check_art('wood-note')
            assert await read()==original
            await btn('Listen to Garrick').tap()
            await check_art('wood-bundle')
            saved=await read()
            assert saved=={**original,'story':{**original['story'],'nellFirewoodDone':True}}
            if os.getenv('NELL_SCREENSHOT'):
                await page.screenshot(path=os.getenv('NELL_SCREENSHOT'))
            await btn('Close').tap()
            await page.reload()
            await approach()
            await btn('Speak to Nell').tap()
            await page.get_by_role('heading',name='Putting it right').wait_for()
            await btn('Close').tap()
            await btn('See the sunrise again').tap()
            await page.locator('.dawn-story').evaluate('(i)=>i.decode()')
            assert await read()==saved
            assert not errors,errors
            print('PASS: portrait touch, optional exit, three art beats, one saved outcome, reload, untouched soup, and independent sunrise replay.')
    finally:
        server.shutdown()

if __name__=='__main__': asyncio.run(run())
