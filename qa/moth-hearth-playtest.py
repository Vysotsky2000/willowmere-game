"""Cottage touch playtest at 393 × 852 and 320 × 680. Set MOTH_CHROME to use an installed Chromium."""
import asyncio
import json
import mimetypes
import os
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
LIVE = os.getenv("MOTH_LIVE_ORIGIN")
ORIGIN = (LIVE or "https://willowmere.test").rstrip("/")
GIFTS = ["mothHearthBell", "mothMoonButton", "mothHearthDrawing"]


async def serve(route):
    path = ROOT / urlparse(route.request.url).path.lstrip("/")
    if path.is_dir():
        path /= "index.html"
    if path.is_file():
        await route.fulfill(body=path.read_bytes(), content_type=mimetypes.guess_type(path.name)[0] or "application/octet-stream")
    else:
        await route.fulfill(status=404, body="Missing")


async def state(page):
    return await page.evaluate("WillowmereProfiles.readSlot(WillowmereProfiles.activeSlot())")


async def enter(page):
    await page.locator("#interact").filter(has_text="Moth").tap()
    await page.locator("#moth-hearth[open]").wait_for()


async def cure(page):
    await page.locator("#interact").filter(has_text="Moth").tap()
    await page.get_by_role("button", name="Talk to Moth").tap()
    await page.get_by_role("button", name="Tell me a riddle").tap()
    await page.get_by_role("button", name="A bell", exact=True).tap()
    await page.get_by_role("button", name="Back to Moth").tap()
    await page.get_by_role("button", name="Fight the possessing shade").tap()
    await page.wait_for_url("**/combat/**")
    victory = page.get_by_role("heading", name="Moth is free!")
    for _ in range(12):
        await page.locator("[data-combat-answer]:enabled, h2:has-text('Moth is free!')").first.wait_for()
        if await victory.is_visible():
            break
        question = await page.locator("#combat-question .question").inner_text()
        a, b, sign, c = re.fullmatch(r"(\d+) × (\d+) ([−+]) (\d+) = \?", question).groups()
        answer = int(a) * int(b) + (int(c) if sign == "+" else -int(c))
        await page.locator(f'[data-combat-answer="{answer}"]').tap()
        await page.wait_for_timeout(850)
    await victory.wait_for()
    await page.get_by_role("button", name="Continue the adventure").tap()
    await page.wait_for_url("**/healer/**")
    s = await state(page)
    assert s["story"]["healerCatFreed"] and not s["story"]["healerRescued"]
    assert "bell" in s["story"]["mothRiddlesSolved"] and "friend-of-moth" in s["badgeBook"]["earned"]


def solution(text):
    if "×" in text:
        a, b = map(int, text.split("×"))
        return a * b
    a, b, c, _ = text.split(", ")
    return int(c) + int(b) - int(a)


async def drag(page, source, target, cancel=False):
    session = await page.context.new_cdp_session(page)
    async def center(locator):
        box = await locator.bounding_box()
        assert min(box["height"], box["width"]) >= 44
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    x, y = await center(source)
    async def touch(kind, points):
        await session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    try:
        await touch("touchStart", [{"x": x, "y": y}])
        end_x, end_y = await center(target)
        for i in range(1, 9):
            await touch("touchMove", [{"x": x+(end_x-x)*i/8, "y": y+(end_y-y)*i/8}])
        final_x, final_y = await center(target)
        assert max(abs(final_x-end_x), abs(final_y-end_y)) < .25, (
            "Wool drifted after pickup", end_x, end_y, final_x, final_y, await source.get_attribute("aria-pressed"))
        await touch("touchCancel" if cancel else "touchEnd", [])
    finally:
        await session.detach()


async def pet_moth(page, first=True):
    await page.locator('[data-action="scratch"]').tap()
    field = page.locator('.mh-scratch-field')
    count = page.locator('.mh-scratch-count')
    cat = page.locator('.mh-cat')
    old = await state(page)
    async def divisor():
        return int((await field.get_attribute("aria-label")).split()[-1])
    table = await divisor()
    assert await count.inner_text() == "0 / 5 good scratches"
    if first:
        await page.locator('[data-action="back"]').tap()
        assert not await field.count()
        await page.locator('[data-action="scratch"]').tap()
        assert await divisor() == (4 if table == 3 else 3)
        table = await divisor()
    spots = await field.locator('.mh-scratch-spot').all()
    assert len(spots) == 10
    tiles = []
    for spot in spots:
        box = await spot.bounding_box()
        assert min(box['height'],box['width']) >= 44 and box['y'] > 70
        assert box['x'] >= 0 and box['x']+box['width'] <= page.viewport_size['width']
        assert box['y']+box['height'] <= page.viewport_size['height']
        tiles.append((spot,int(await spot.inner_text()),box['x']+box['width']/2,box['y']+box['height']/2,box['width']/2))
    good = [i for i in tiles if i[1]%table==0]
    assert len(good) == 5 and len(set(t[1] for t in tiles)) == 10
    assert min(t[1] for t in good) >= 12
    if shot := os.getenv('MOTH_PET_SHOTS'):
        await page.screenshot(path=f"{shot}-{page.viewport_size['width']}-pet.png")
    wrong = next(t for t in tiles if t[1]%table)
    await wrong[0].tap()
    assert await cat.get_attribute('data-motion') == 'wince'
    assert await wrong[0].get_attribute('data-reaction') == 'wince'
    assert str(wrong[1]) in await page.locator('.mh-bubble').inner_text()
    assert await count.inner_text() == "0 / 5 good scratches" and await state(page) == old
    after = await wrong[0].bounding_box()
    assert abs(after["y"]+after["height"]/2-wrong[3]) < .5, "Feedback moved the targets"

    def clear(a,b):
        dx,dy=b[2]-a[2],b[3]-a[3]
        for c in tiles:
            if c in (a,b): continue
            t=max(0,min(1,((c[2]-a[2])*dx+(c[3]-a[3])*dy)/(dx*dx+dy*dy)))
            if ((a[2]+dx*t-c[2])**2+(a[3]+dy*t-c[3])**2)**.5<=c[4]+2: return False
        return True
    a,b=next((x,y) for x in good for y in good if x!=y and clear(x,y))
    cdp = await page.context.new_cdp_session(page)
    async def touch(kind,x=0,y=0):
        await cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind in ('touchEnd','touchCancel') else [dict(x=x,y=y)]))
    try:
        box=await field.bounding_box()
        await touch('touchStart',box['x']+box['width']/2,box['y']+box['height']*.43)
        await touch('touchCancel')
        assert await count.inner_text() == "0 / 5 good scratches"
        await touch('touchStart',a[2],a[3])
        await touch('touchMove',b[2],b[3])
        await touch('touchMove',a[2],a[3])
        await touch('touchEnd')
        assert await count.inner_text() == "2 / 5 good scratches"
        assert await cat.get_attribute('data-motion') == 'rub'
    finally:
        await cdp.detach()
    await page.wait_for_timeout(120)
    remaining=[t for t in good if t not in (a,b)]
    await remaining[0][0].focus()
    await page.keyboard.press('Enter')
    assert await count.inner_text() == "3 / 5 good scratches"
    for t in remaining[1:]:
        await t[0].tap()
    await page.locator('[data-action="thread"]').wait_for()
    await page.locator('.mh-cat[data-pose="sleep"]').wait_for()
    if not first:
        assert await state(page) == old


async def hunt(page, wrong=True, first=True):
    await page.locator('[data-action="thread"]').tap()
    game = page.locator(".mh-yarn-game")
    knot = game.locator(".mh-knot")
    balls = game.locator(".mh-wool")
    before = await state(page)
    for i in range(3):
        await game.locator(".mh-count").filter(has_text=f"{i+1} / 3").wait_for()
        text = await knot.inner_text()
        value = solution(text)
        right = balls.filter(has_text=re.compile(f"^{value}$"))
        if i == 0 and wrong:
            values = list(map(int, await balls.all_text_contents()))
            other = balls.nth(next(n for n,v in enumerate(values) if v != value))
            await drag(page, knot, right, cancel=True)
            assert await knot.get_attribute("aria-pressed") == "false"
            await drag(page, knot, other)
            await game.locator(".mh-announcement").filter(has_text="slipped").wait_for()
            assert await knot.inner_text() == text and await state(page) == before
        if i == 1:
            await knot.tap()
            assert await knot.get_attribute("aria-pressed") == "true"
            await right.tap()
        else:
            await drag(page, knot, right)
    await page.locator('[data-action="thread"]').wait_for()
    assert await page.locator(".mh-badge").count() == int(first)


async def interrupt_hunt(page):
    before = await state(page)
    await page.locator('[data-action="thread"]').tap()
    await page.locator(".mh-knot").tap()
    await page.locator('[data-action="back"]').tap()
    await page.locator('[data-action="thread"]').tap()
    text = await page.locator(".mh-knot").inner_text()
    right = page.locator(".mh-wool").filter(has_text=re.compile(f"^{solution(text)}$"))
    await drag(page, page.locator(".mh-knot"), right)
    await page.locator('[data-action="leave"]').tap()
    await enter(page)
    await page.wait_for_timeout(850)
    assert not await page.locator(".mh-yarn-game").count()
    assert await state(page) == before


async def prepare(browser, old, size=(393,852), reduced=False):
    ctx = await browser.new_context(viewport={"width":size[0], "height":size[1]}, is_mobile=True, has_touch=True, device_scale_factor=2.625, reduced_motion="reduce" if reduced else "no-preference",
        user_agent="Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36")
    if not LIVE:
        await ctx.route(ORIGIN+"/**", serve)
    page = await ctx.new_page()
    # Use separate disposable profiles in the original slot format. No Test Kit or production save.
    s={"started":True,"className":"Fighter","level":5,"xp":0,"gold":27,"hp":20,"maxHp":20,"weapon":2,"armor":1,
       "inventory":{"lockpickTools":True,"riverPerch":True,"riverPerchCount":3},
       "story":{"healerDoorOpen":True,"healerShades":7,"healerCatFreed":old,"healerRescued":old}}
    if old:
        s["story"].update(mothRiddlesSolved=["whiskers"],mothKeepsakesAccepted=True,mothKeepsakesMask=1)
        s["badgeBook"]={"earned":["friend-of-moth"],"seen":["friend-of-moth"],"pinned":"friend-of-moth"}
    await page.add_init_script("""if(!sessionStorage.setupMoth){
        localStorage.setItem('math-quest-willowmere-v3', JSON.stringify("""+json.dumps(s)+"""));
        localStorage.setItem('willowmere-selected-character-v1','1');
        sessionStorage.setItem('willowmere-healer-return','{"x":553,"y":938}');
        sessionStorage.setupMoth=1;
    }""")
    await page.add_init_script("""window.effectStarts=0;
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(document.querySelector('#moth-hearth[open]'))window.effectStarts++;
        return start.apply(this,args);
      };""")
    # A narrow draw for each column used to split the painted fur at fractional pixel boundaries.
    await page.add_init_script("""window.poseBlits=0;window.slicedPoseBlits=0;
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(im,...args){
        if(this.canvas.className==='mh-cat' && im.src?.includes('moth-poses.svg')){
          window.poseBlits++;
          if(args[2]!==330 || args[3]!==330)window.slicedPoseBlits++;
        }
        return draw.call(this,im,...args);
      };""")
    return ctx,page


async def exercise(browser, old, size, reduced=False):
    ctx,p = await prepare(browser, old, size, reduced)
    errors=[]
    p.on("pageerror", lambda e:errors.append(str(e)))
    if LIVE:
        p.on("response", lambda r:os._exit(49) if r.status==429 else None)
    await p.goto(ORIGIN+"/healer/")
    if not old:
        await cure(p)
    before=await state(p)
    await enter(p)
    await interrupt_hunt(p)
    await pet_moth(p)
    await p.get_by_role('button',name='Keepsake found. Inspect Hearth bell').tap()
    await p.get_by_role("button", name="Back to Moth").tap()
    assert await p.evaluate("effectStarts")>0
    await hunt(p)
    await p.locator('[data-action="quiet"]').tap()
    await p.get_by_role('button',name='Keepsake found. Inspect Hearth drawing').wait_for()
    await p.get_by_role("button",name="Touch Moth’s ear").tap()
    await p.locator('.mh-bubble').filter(has_text="…mrr.").wait_for()
    fish = p.locator('[data-action="fish"]')
    assert await fish.inner_text() == "Offer 1 river perch\n3 in your pack"
    await fish.tap()
    assert await fish.is_disabled()
    s=await state(p)
    assert s["inventory"]["riverPerchCount"]==2 and s["story"]["mothFishGift"]
    assert all(s["inventory"][gift] for gift in GIFTS)
    assert s["badgeBook"]["earned"].count("thread-hunter")==1
    assert all(s[key]==before[key] for key in ["xp","hp","gold"])
    assert all(s["story"][k]==v for k,v in before["story"].items())
    await p.locator('[data-action="sound"]').tap()
    assert not await p.evaluate("WillowmereBattleMusic.status().enabled")
    await p.locator('[data-action="leave"]').tap()
    assert await p.evaluate("poseBlits>0 && slicedPoseBlits===0")
    await p.reload()
    await p.locator('.wmi-open').tap()
    await p.get_by_role("button",name="Finds",exact=True).tap()
    for gift,title in zip(GIFTS, ["Hearth bell","Moon-shaped button","Hearth drawing"]):
        await p.locator(f'[data-wc-id="{gift}"]').tap()
        assert await p.get_by_role("heading", name=title, exact=True).is_visible()
        assert await p.locator(".wc-detail p").is_visible()
        await p.locator("[data-wc-back]").tap()
    await p.get_by_role("button",name="Close inventory").tap()
    # A reload starts at the cottage door; walk back to the cat.
    await p.keyboard.down("ArrowUp")
    await p.locator("#interact").filter(has_text="Moth").wait_for()
    await p.keyboard.up("ArrowUp")
    await enter(p)
    assert await p.locator('[data-action="sound"]').inner_text()=="Sound off"
    assert await p.locator('[data-action="fish"]').is_disabled()
    await pet_moth(p,first=False)
    assert not await p.locator('[data-action="inspect"]').count()
    await hunt(p,wrong=False,first=False)
    await p.locator('[data-action="quiet"]').tap()
    await p.wait_for_timeout(1600)
    assert await state(p)==s and not await p.locator('[data-action="inspect"]').count()
    assert await p.evaluate("effectStarts")==0
    await p.locator('[data-action="leave"]').tap()
    await p.goto(ORIGIN+"/village-2d/")
    await p.locator("#character").tap()
    await p.locator('[data-sheet-action="show-badge-book"]').tap()
    assert await p.locator('[data-badge-id="thread-hunter"].earned').is_visible()
    assert await p.locator('[data-badge-id="friend-of-moth"].earned').is_visible()
    await p.locator('[data-badge-action="riddle-start"]').first.tap()
    for i in range(2):
        answer = p.locator(".badge-riddle-answers button").filter(
            has_text=re.compile(r"^(A bell|Whiskers|A candle|A comb|Footprints)$"))
        await answer.tap()
        if i == 0:
            await p.locator('[data-badge-action="riddle-next"]').tap()
    assert await p.locator('[data-badge-id="riddlekeeper"].earned').is_visible()
    assert not errors, errors
    print(f"{size}, reduced motion={reduced}, old save={old}: cure state, input, rewards, sound and replay passed.",flush=True)
    await ctx.close()


async def main():
    async with async_playwright() as pw:
        launch=dict(executable_path=os.getenv("MOTH_CHROME"))
        if trust:=os.getenv("WM_TRUST_HOME"):
            launch.update(proxy={"server":os.environ["HTTPS_PROXY"]},env={**os.environ,"HOME":trust})
        browser=await pw.chromium.launch(**launch)
        try:
            if os.getenv('MOTH_POST_CURE_ONLY'):
                await exercise(browser,True,(320,680))
                await exercise(browser,True,(393,852),reduced=True)
            else:
                await asyncio.gather(exercise(browser,False,(393,852)),exercise(browser,True,(320,680)),
                                     exercise(browser,True,(393,852),reduced=True))
        finally:
            await browser.close()


if __name__=="__main__":
    asyncio.run(main())
