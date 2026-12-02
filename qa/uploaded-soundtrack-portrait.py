"""Exercise recorded audio with native media and disposable portrait saves."""
import json
import os
import re
import math
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = Path(os.getenv('WM_SOUNDTRACK_OUTPUT', tempfile.mkdtemp(prefix='willowmere-soundtrack-qa-')))
OUTPUT.mkdir(parents=True, exist_ok=True)
KEY = 'math-quest-willowmere-v3'
PREFERENCE = 'willowmere-overworld-music-enabled-v1'
POSITION = 'willowmere-overworld-music-position-v1'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            pass


INSTRUMENT = """
window.wmAudio = [];
const NativeBlobURL = URL.createObjectURL;
window.wmMime = {};
URL.createObjectURL = (blob) => {
  const url=NativeBlobURL.call(URL, blob); wmMime[url]=blob.type; return url;
};
const NativeAudio = window.Audio;
window.Audio = new Proxy(NativeAudio, {construct(Target, args) {
  const audio = new Target(...args); window.wmAudio.push(audio); return audio;
}});
"""


def setup(page, seed, muted=False):
    page.add_init_script(INSTRUMENT)
    page.add_init_script(f"""if (!sessionStorage.wmSoundtrackFixture) {{
      sessionStorage.wmSoundtrackFixture = '1';
      localStorage.setItem('willowmere-selected-character-v1', '1');
      localStorage.setItem('{KEY}', {json.dumps(json.dumps(seed))});
      localStorage.setItem('{PREFERENCE}', '{'0' if muted else '1'}');
    }}
    if (sessionStorage.wmNextSoundtrackFixture) {{
      localStorage.setItem('{KEY}', sessionStorage.wmNextSoundtrackFixture);
      delete sessionStorage.wmNextSoundtrackFixture;
    }}""")


def playing(page):
    return page.evaluate('wmAudio.filter(a=>!a.paused).map(a=>({src:a.src,time:a.currentTime,duration:a.duration,volume:a.volume}))')


def only_one(page, duration=None):
    page.wait_for_function('wmAudio.filter(a=>!a.paused).length===1', timeout=15000)
    if duration:
        page.wait_for_function('d=>wmAudio.some(a=>!a.paused&&Math.abs(a.duration-d)<.2)', arg=duration)
    return playing(page)


def cue(page, name):
    page.wait_for_function('id=>{const s=WillowmereBattleMusic.status();return s.track===id&&s.unlocked&&!s.loading;}', arg=name, timeout=20000)
    only_one(page)


def portrait(browser, base, width, height):
    results = {'viewport': [width, height], 'checks': []}
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True) as ctx:
        page = ctx.new_page()
        page.set_default_timeout(20000)
        errors, requests = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: requests.append(request.url) if '/assets/music/' in request.url else None)
        setup(page, {'started': True, 'className': 'Fighter', 'hp': 6, 'maxHp': 6, 'horrorQuiet': True})
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        expect(page.locator('#music-toggle')).to_be_visible()
        expect(page.locator('#village-map')).to_be_enabled(timeout=45000)
        assert not requests, requests
        page.locator('#music-toggle').tap()
        only_one(page, 144)
        assert playing(page)[0]['src'].startswith('blob:'), playing(page)
        assert any('/village1-loop/' in url for url in requests), requests
        assert page.evaluate("wmMime[wmAudio.find(a=>!a.paused).src]") == 'audio/ogg'
        page.evaluate("const a=wmAudio.find(a=>!a.paused); a.currentTime=a.duration-.10")
        page.wait_for_function('wmAudio.some(a=>!a.paused&&a.currentTime<1)', timeout=5000)
        results['checks'].append('fresh village: lazy uploaded Opus starts on tap and loops natively')
        page.locator('#music-toggle').tap()
        page.wait_for_function('wmAudio.every(a=>a.paused)')
        assert page.evaluate(f"localStorage.getItem('{PREFERENCE}')") == '0'
        page.locator('#music-toggle').tap()
        only_one(page, 144)
        page.evaluate('wmAudio.find(a=>!a.paused).currentTime=17.5')
        requests.clear()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#music-toggle')).to_be_visible()
        assert not requests, requests
        assert float(page.evaluate(f"sessionStorage.getItem('{POSITION}')")) >= 17.5
        page.locator('#music-toggle').tap()
        only_one(page, 144)
        assert playing(page)[0]['time'] >= 17.5
        page.screenshot(path=str(OUTPUT / f'village-{width}.png'))
        results['checks'].append('mute, unmute and navigation bookmark restore')

        old_save = dict(started=True, className='Fighter', hp=6, maxHp=6, gold=19, xp=11,
                        horrorQuiet=True, inventory={'lockpickTools': True},
                        story={'firstNightWarningSeen': True, 'riverDiveLearned': True},
                        villagePosition={'x': 1301, 'y': 574, 'face': 'up'})
        page.evaluate('s=>sessionStorage.wmNextSoundtrackFixture=JSON.stringify(s)', old_save)
        page.reload(wait_until='domcontentloaded')
        cave, room = page.locator('#cave-button'), page.locator('.rg-room')
        expect(cave).to_be_visible(timeout=45000)
        cave.tap()
        expect(room).to_have_attribute('data-phase', 'arrival')
        cue(page, 'strange1')
        room.get_by_role('button', name='Follow lantern', exact=True).tap()
        expect(room).to_have_attribute('data-phase', 'drift')
        cue(page, 'puzzle1')
        page.screenshot(path=str(OUTPUT / f'reedglass-puzzle-{width}.png'))
        room.get_by_role('button', name='Air pocket', exact=True).tap()
        expect(room).to_have_attribute('data-phase', 'rest')
        cue(page, 'strange1')
        room.get_by_role('button', name='↑ Surface', exact=True).tap()
        expect(room).to_have_count(0)
        page.wait_for_function("WillowmereBattleMusic.status().battle===''")
        only_one(page, 144)
        results['checks'].append('old save: Reedglass discovery, puzzle, rest, Surface; one media track after each transition')

        finished = dict(started=True, className='Fighter', hp=12, maxHp=12, xp=10, gold=20, horrorQuiet=True,
                        story={'healerRescued': True, 'tavernQuestComplete': True, 'libraryQuestComplete': True,
                               'outfitterQuestComplete': True, 'cottageComplete': True, 'alchemistWorkshopComplete': True,
                               'alchemistSearch': {'rescued': True, 'clues': 1023},
                               'alchemistChase': {'beat': 'done', 'step': 0}},
                        inventory={'gardenSurveySketch': True})
        page.evaluate('s=>sessionStorage.wmNextSoundtrackFixture=JSON.stringify(s)', finished)
        page.goto(base + '/alchemist-workshop/', wait_until='domcontentloaded')
        music = page.locator('#battle-music-button')
        expect(music).to_be_visible(timeout=45000)
        music.tap()
        cue(page, 'alchemist1')
        only_one(page, 90.5)
        page.screenshot(path=str(OUTPUT / f'alchemist-{width}.png'))
        page.get_by_role('button', name='Help the alchemist', exact=True).tap()
        page.get_by_role('button', name='Catch the spilled extract', exact=True).tap()
        expect(page.locator('dialog.ac-action')).to_be_visible()
        cue(page, 'puzzle1')
        page.get_by_role('button', name='Step back', exact=True).tap()
        expect(page.locator('dialog.ac-action')).to_have_count(0)
        cue(page, 'alchemist1')
        music.tap()
        page.wait_for_function('wmAudio.every(a=>a.paused)')
        results['checks'].append('Alchemist standalone music control, repair puzzle and return, mute')

        road = dict(started=True, className='Fighter', hp=15, maxHp=15, level=2,
                    horrorQuiet=True, gold=12, xp=3, shopOwned={'shortbow': True},
                    villagePosition={'x': 787, 'y': 544, 'face': 'left'})
        page.evaluate('s=>sessionStorage.wmNextSoundtrackFixture=JSON.stringify(s)', road)
        # Reproducible crow roll, without skipping any of the player's normal route.
        page.add_init_script("if(location.pathname==='/village-2d/') Math.random=()=>.68")
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        expect(page.locator('#village-map')).to_be_enabled(timeout=45000)
        page.locator('#village-map').tap()
        page.get_by_role('button',name='Find battles · Western lane',exact=True).tap()
        page.wait_for_url(re.compile(r'/combat/\?villageEncounter=crow'), timeout=45000)
        page.wait_for_function('window.MQ?.battle?.id==="crow" && !MQ.battle.busy')
        question = page.locator('#combat-question .question')
        expect(question).to_be_visible()
        left,right = question.inner_text().split('=')
        nums = list(map(int,re.findall(r'\d+',left)))
        answer = int(right.strip()) // nums[0] if '?' in left else (
            math.prod(nums) if '×' in left else nums[0]-nums[1] if '−' in left else sum(nums))
        if page.locator('#cn-src').is_visible():
            for _ in range(answer):
                page.locator('#cn-src').tap()
            page.locator('#cn-feed').tap()
        else:
            page.locator('[data-combat-answer]:enabled').filter(has_text=re.compile(rf'^\s*{answer}\s*$')).tap()
        page.wait_for_function('MQ.battleDone || !MQ.battle.busy')
        music = page.locator('#battle-music-button')
        expect(music).to_be_visible(timeout=45000)
        if not playing(page):
            music.tap()
        cue(page, 'birds')
        only_one(page, 48)
        page.screenshot(path=str(OUTPUT / f'crow-{width}.png'))
        music.tap()
        page.wait_for_function('wmAudio.every(a=>a.paused)')
        results['checks'].append('real Western lane crow accepts arithmetic and uses birds Opus; mute stops playback')
        assert not errors, errors
        results['page_errors'] = errors
        print(json.dumps(results), flush=True)
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True) as ctx:
        page = ctx.new_page()
        requests = []
        page.on('request', lambda request: requests.append(request.url) if '/assets/music/' in request.url else None)
        setup(page, {'started': True, 'horrorQuiet': True}, muted=True)
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        expect(page.locator('#village-map')).to_be_enabled(timeout=45000)
        page.locator('#village-map').tap()
        expect(page.locator('#music-toggle')).to_have_attribute('aria-label', 'Turn on village music')
        assert not requests, requests
        assert not playing(page)
        results['checks'].append('saved mute: ordinary gesture does not fetch or play music')
    # A missing optimized part must not leave the player with silent music.
    with browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True) as ctx:
        page = ctx.new_page()
        page.route('**/assets/music/village1-loop/part-01.b64', lambda route: route.fulfill(status=404, body=''))
        requests = []
        page.on('request', lambda request: requests.append(request.url) if '/assets/music/' in request.url else None)
        setup(page, {'started': True, 'horrorQuiet': True})
        page.goto(base + '/village-2d/', wait_until='domcontentloaded')
        expect(page.locator('#village-map')).to_be_enabled(timeout=45000)
        assert not requests
        page.locator('#music-toggle').tap()
        only_one(page, 144)
        assert page.evaluate("wmMime[wmAudio.find(a=>!a.paused).src]") == 'audio/mpeg'
        assert sum('/village1/' in url for url in requests) == 8
        results['checks'].append('missing compact part: original MP3 plays and normal HUD does not wait on audio')
    return results


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'),
                                     args=['--autoplay-policy=document-user-activation-required'])
        results = []
        try:
            for width, height in ((393, 852), (320, 680)):
                results.append(portrait(browser, f'http://127.0.0.1:{server.server_port}', width, height))
        finally:
            for context in browser.contexts:
                for index, page in enumerate(context.pages):
                    try:
                        page.screenshot(path=str(OUTPUT / f'last-state-{index}.png'))
                        (OUTPUT / f'last-state-{index}.txt').write_text(page.locator('body').inner_text())
                    except Exception:
                        pass
            browser.close()
        (OUTPUT / 'results.json').write_text(json.dumps(results, indent=2))
