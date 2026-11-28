"""Browser regression for the actual riverbank at 393 × 852. Requires Playwright Chromium."""
import asyncio
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.async_api import async_playwright


async def play():
    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self, *_):
            pass

    repo = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(repo)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        async with async_playwright() as pw:
            headed = bool(os.getenv("FISH_HEADED"))
            browser = await pw.chromium.launch(executable_path=os.getenv("FISH_CHROME"), headless=not headed)
            ctx = await browser.new_context(viewport={"width": int(os.getenv("FISH_WIDTH","393")), "height": int(os.getenv("FISH_HEIGHT","852"))}, is_mobile=True, has_touch=True)
            page = await ctx.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            # Seed only the disposable profile and its position. All fishing goes through touch input.
            await page.add_init_script("""if (!sessionStorage.seeded) {
              const key='math-quest-willowmere-v3';
              localStorage.setItem(key,JSON.stringify({started:true,story:{},inventory:{lockpickTools:false,riverPerch:true},
                villagePosition:{x:1301,y:574,face:'up'}}));
              localStorage.setItem('willowmere-selected-character-v1','1');sessionStorage.seeded=1;
            }
            window.fishWrites=0;window.visibilityLog=[];
            document.addEventListener('visibilitychange',()=>visibilityLog.push(document.visibilityState));
            const put=Storage.prototype.setItem;
            Storage.prototype.setItem=function(k,v){
              if(k==='math-quest-willowmere-v3' && this.getItem(k)){
                const before=JSON.parse(this.getItem(k)).inventory, after=JSON.parse(v).inventory;
                const count=i=>i?.riverPerchCount||(i?.riverPerch?1:0);
                if(count(after)>count(before)||(!before?.riverBoot&&after?.riverBoot)||(!before?.riverPearl&&after?.riverPearl)){
                  if(window.failFishSave)throw Error('Playtest storage failure');
                  fishWrites++;
                }
              }
              return put.call(this,k,v);
            }""")
            await page.goto(f"http://127.0.0.1:{server.server_port}/village-2d/")
            fish = page.locator("#fish-button")
            scene = page.locator(".fish-scene")
            await fish.tap()
            assert await scene.get_attribute("data-stage") == "water"
            assert not await scene.locator("meter").count()
            snapshot = await page.evaluate("WillowmereProfiles.readSlot(1).inventory")
            # In a headed browser, switch real tabs. A headless shell keeps even background
            # targets visible, so deliver the same Page Visibility signal and keep frames running.
            if headed:
                other = await ctx.new_page()
                await other.bring_to_front()
            else:
                await page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
                  Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
                  document.dispatchEvent(new Event('visibilitychange'));""")
            assert await page.evaluate("document.hidden")
            frozen_water = await scene.locator(".fish-surface").evaluate("c=>c.toDataURL()")
            # The untouched line escapes after 46 foreground seconds.
            await asyncio.sleep(48)
            assert await scene.locator(".fish-surface").evaluate("c=>c.toDataURL()") == frozen_water
            if headed:
                await page.bring_to_front()
                await other.close()
            else:
                await page.evaluate("""delete document.hidden;delete document.visibilityState;
                  document.dispatchEvent(new Event('visibilitychange'));""")
            await page.wait_for_timeout(180)
            assert await scene.get_attribute("data-stage") == "water"
            assert "hidden" in await page.evaluate("visibilityLog")
            assert await page.evaluate("document.visibilityState") == "visible"

            async def tap(n):
                box = await scene.locator(f'.fish-bubble[value="{n}"]').bounding_box()
                assert box and min(box["width"], box["height"]) >= 48
                await page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)

            first = await scene.locator(".fish-bubble").evaluate_all("bs=>bs.map(b=>+b.value)")
            for n in (value for value in first if value % 4):
                await tap(n)
            await page.locator('[data-stage="escaped"]').wait_for(timeout=26000)
            assert await scene.locator(".fish-die").is_hidden()
            assert await page.evaluate("WillowmereProfiles.readSlot(1).inventory") == snapshot
            await scene.locator(".fish-action").tap()
            for table in (4, 6, 7):
                assert await scene.locator("h2").inner_text() == f"Pop multiples of {table}."
                buttons = scene.locator(".fish-bubble")
                values = await buttons.evaluate_all("bs=>bs.map(b=>+b.value)")
                correct = [n for n in reversed(values) if n % table == 0]
                assert len(set(values)) == 6 and len(correct) == 3
                await tap(correct[0])
                if table == 4:
                    assert min(correct) >= 12
                    await tap(next(n for n in values if n % 4))
                    assert await scene.locator(".fish-bubble:disabled").count() == 2
                    assert await page.evaluate("fishWrites") == 0
                await tap(correct[1])
                if table == 7:
                    await page.evaluate("window.failFishSave=true")
                await tap(correct[2])
            assert await scene.get_attribute("data-stage") == "landing"
            assert await scene.locator(".fish-die").is_hidden()
            await page.locator('[data-stage="saveerror"]').wait_for()
            assert await page.evaluate("WillowmereProfiles.readSlot(1).inventory") == snapshot
            await page.evaluate("window.failFishSave=false")
            await scene.locator(".fish-action").tap()
            await page.locator('[data-stage="done"]').wait_for()
            assert await page.evaluate("fishWrites") == 1
            bag = await page.evaluate("WillowmereProfiles.readSlot(1).inventory")
            await page.reload()
            assert await page.evaluate("WillowmereProfiles.readSlot(1).inventory") == bag
            assert not errors, errors
            await browser.close()
            print("PASS: portrait touch, background pause, escape and recast, three waves, landing, save retry and reload")
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    asyncio.run(play())
