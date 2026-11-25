"""Touch playtest at 393 × 852. Set MOTH_CHROME to use an installed Chromium."""
import asyncio
import json
import mimetypes
import os
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://willowmere.test"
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


async def hunt(page, wrong=True, first=True):
    await page.locator('[data-action="thread"]').tap()
    for i, (steps, correct) in enumerate([([4, 8, 12], 16), ([15, 12, 9], 6), ([3, 6, 12], 24)]):
        trail = page.locator(".mh-prints")
        await page.locator(".mh-trail small").filter(has_text=f"Trail {i+1}").wait_for()
        assert await trail.locator("span").all_text_contents() == [*map(str, steps), "?"]
        await page.wait_for_timeout(950)
        if i == 0 and wrong:
            await page.locator(".mh-targets button").filter(has_text="14").tap()
            await page.locator(".mh-bubble").filter(has_text="again").wait_for()
            assert await trail.locator("span").all_text_contents() == ["4", "8", "12", "?"]
        btn = page.locator(".mh-targets button").filter(has_text=str(correct))
        rect = await btn.bounding_box()
        assert rect["width"] >= 44 and rect["height"] >= 44
        await btn.tap()
        await page.locator(".mh-cat[data-motion=pounce]").wait_for()
    await page.locator('[data-action="thread"]').wait_for()
    assert await page.locator(".mh-badge").count() == int(first)


async def prepare(browser, old):
    ctx = await browser.new_context(viewport={"width":393, "height":852}, is_mobile=True, has_touch=True, device_scale_factor=1,
        user_agent="Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36")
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
    return ctx,page


async def exercise(browser, old):
    ctx,p = await prepare(browser, old)
    errors=[]
    p.on("pageerror", lambda e:errors.append(str(e)))
    await p.goto(ORIGIN+"/healer/")
    if not old:
        await cure(p)
    before=await state(p)
    await enter(p)
    await p.locator('[data-action="scratch"]').tap()
    await p.locator('.mh-cat[data-pose="chin"]').wait_for()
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
    await p.reload()
    await p.locator('.wmi-open').tap()
    await p.get_by_role("button",name="Finds",exact=True).tap()
    for title in ["Hearth bell","Moon-shaped button","Hearth drawing"]:
        card=p.locator("details").filter(has=p.locator("strong").filter(has_text=title))
        await card.locator("summary").tap()
        assert await card.locator("p").is_visible()
        await card.locator("summary").tap()
    await p.get_by_role("button",name="Close inventory").tap()
    # A reload starts at the cottage door; walk back to the cat.
    await p.keyboard.down("ArrowUp")
    await p.locator("#interact").filter(has_text="Moth").wait_for()
    await p.keyboard.up("ArrowUp")
    await enter(p)
    assert await p.locator('[data-action="sound"]').inner_text()=="Sound off"
    assert await p.locator('[data-action="fish"]').is_disabled()
    await p.locator('[data-action="scratch"]').tap()
    await p.wait_for_timeout(1350)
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
    assert await p.locator('[data-badge-action="riddle-start"]').first.is_visible()
    assert not errors, errors
    print(("Old cured" if old else "Newly cured")+" passed, including reload and replay.",flush=True)
    await ctx.close()


async def main():
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=os.getenv("MOTH_CHROME"))
        try:
            await exercise(browser,False)
            await exercise(browser,True)
        finally:
            await browser.close()


if __name__=="__main__":
    asyncio.run(main())
