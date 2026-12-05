"""Play the sketch road, lantern catches and optional path encounters on disposable saves."""

import os
import re
import runpy
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
lantern = runpy.run_path(str(ROOT / "qa/garden-lantern-portrait.py"))
old=lantern["old"]
button, save, seed, shot = (lantern[name] for name in ("button","save","seed","shot"))


def sketch_road(p, base):
    p.goto(base + "/alchemist-workshop/")
    button(p, "View survey sketch").tap()
    button(p, "Go to Garrick’s Cottage").tap()
    for _ in range(7):
        step = p.wait_for_function(
            "()=>document.querySelector('.garden-visit')?'garden':location.pathname==='/combat/'?'battle':false",
            timeout=65000,
        ).json_value()
        if step == "garden":
            break
        old["finish_road_encounter"](p)
        button(p, "Resume to Garrick’s Cottage").tap()
    if button(p, "Talk to Garrick").is_visible():
        button(p, "Talk to Garrick").tap()
    button(p, "Enter beneath the garden").tap()
    expect(p.locator("#hint")).to_have_text("Tap the copper ring.", timeout=20000)


if __name__ == "__main__":
    with (
        ThreadingHTTPServer(("127.0.0.1", 0), partial(old["Quiet"], directory=str(ROOT))) as host,
        sync_playwright() as pw,
    ):
        Thread(target=host.serve_forever, daemon=True).start()
        base = os.getenv("WM_GARDEN_LANTERN_URL", f"http://127.0.0.1:{host.server_port}")
        opts = dict(executable_path=os.getenv("WM_CHROME"), args=["--disable-gpu"])
        if trust := os.getenv("WM_TRUST_HOME"):
            opts.update(proxy={"server": os.environ["HTTPS_PROXY"]}, env={**os.environ, "HOME": trust})
        browser = pw.chromium.launch(**opts)
        for w, h in ((393, 852), (320, 680)):
            for cleared in (False,):
                with browser.new_context(
                    viewport=dict(width=w, height=h),
                    is_mobile=True,
                    has_touch=True,
                    reduced_motion="reduce" if w == 320 else "no-preference",
                ) as ctx:
                    p = ctx.new_page()
                    p.set_default_timeout(12000)
                    p.on("response", lambda r: os._exit(49) if r.status == 429 else None)
                    errors = set()
                    p.on("pageerror", lambda e: errors.add(str(e)))
                    seed(p, cleared)
                    cdp = ctx.new_cdp_session(p)
                    try:
                        if cleared:
                            p.goto(base + "/garden-roots/")
                            expect(p.locator("#find-mill")).to_be_visible()
                        else:
                            sketch_road(p, base)
                        button(p, "Light the moth lantern").tap()
                        def catch(n):
                            target = button(p, "Moth " + str(n))
                            expect(target).to_be_visible()
                            p.touchscreen.tap(*lantern["point"](target))
                            expect(target).to_have_count(0, timeout=5000)
                        if w == 320:
                            p.evaluate("""() => {
                              window.baseSet=Storage.prototype.setItem;
                              Storage.prototype.setItem=function(k,v){
                                if(this===localStorage&&k==='math-quest-willowmere-v3'&&JSON.parse(v).story?.gardenLanternRounds===1)
                                  throw new DOMException('Full','QuotaExceededError');
                                return window.baseSet.call(this,k,v);
                              };
                            }""")
                        catch(42)
                        if w == 320:
                            retry=button(p, "Retry save")
                            expect(retry).to_be_visible()
                            retry.tap()
                            expect(retry).to_be_visible()
                            assert not save(p)["story"].get("gardenLanternRounds")
                            p.evaluate("() => { Storage.prototype.setItem=window.baseSet; }")
                            retry.tap()
                        expect(p.locator(".moth-round")).to_have_text("Round 2 of 3")
                        button(p, "Step back").tap()
                        p.reload(wait_until="domcontentloaded")
                        button(p, "Light the moth lantern").tap()
                        expect(p.locator(".moth-round")).to_have_text("Round 2 of 3", timeout=4000)
                        expect(p.locator(".willow-cage i")).to_have_count(1)
                        catch(56)
                        catch(64)
                        expect(p.locator(".moth-round")).to_have_text("Round 3 of 3")
                        button(p, "Step back").tap()
                        p.locator("#leave").tap()
                        p.wait_for_url("**/village-2d/**")
                        p.locator("#interact").tap(timeout=25000)
                        button(p, "Enter beneath the garden").tap()
                        button(p, "Light the moth lantern").tap()
                        expect(p.locator(".moth-round")).to_have_text("Round 3 of 3")
                        expect(p.locator(".willow-cage i")).to_have_count(3)
                        for n in (49,42,56):
                            catch(n)
                        expect(button(p, "Water the roots")).to_be_visible()
                        p.reload(wait_until="domcontentloaded")
                        button(p, "Light the moth lantern").tap()
                        expect(p.locator(".willow-cage i")).to_have_count(6)
                        button(p, "Water the roots").tap()
                        expect(p.locator("#root-equation")).to_have_text("4 × 5 − 3 = ?")
                        button(p, "17 drops").tap()
                        button(p, "See the rubbing").tap()
                        expect(p.locator("#mill-rubbing")).to_be_visible()
                        button(p, "Find the Old Mill").filter(visible=True).last.tap()
                        expect(p.get_by_label("Current objective")).to_contain_text(
                            "Take the stairs under the waterwheel."
                        )
                        landed=save(p)
                        assert landed["story"]["gardenRootsComplete"] and landed["inventory"]["millRootToken"]
                        assert "gardenLanternRounds" not in landed["story"]
                        assert not errors, errors
                    except Exception:
                        print(p.url, p.locator("body").inner_text()[:1300], errors, flush=True)
                        shot(p, "failure")
                        raise
                    print(
                        "PASS",
                        w,
                        h,
                        "cleared" if cleared else "arrival, encounters, Old Mill",
                        flush=True,
                    )
