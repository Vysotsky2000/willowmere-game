"""Exercise recorded audio with native media and disposable portrait saves."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = Path(os.getenv('WM_SOUNDTRACK_OUTPUT', '/workspace/scratch/f34c05c68e51/soundtrack-qa'))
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
        assert any('/village1/' in url for url in requests), requests
        results['checks'].append('fresh village: lazy original uploaded MP3 starts on tap')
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
        page.evaluate('([key,save])=>localStorage.setItem(key,JSON.stringify(save))', [KEY, old_save])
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
                        story={'cottageComplete': True, 'alchemistWorkshopComplete': True,
                               'alchemistSearch': {'rescued': True, 'clues': 1023},
                               'alchemistChase': {'beat': 'done', 'step': 0}},
                        inventory={'gardenSurveySketch': True})
        page.evaluate('([key,save])=>localStorage.setItem(key,JSON.stringify(save))', [KEY, finished])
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

        page.goto(base + '/combat/?villageEncounter=crow&adventure=soundtrack-qa', wait_until='domcontentloaded')
        music = page.locator('#battle-music-button')
        expect(music).to_be_visible(timeout=45000)
        music.tap()
        cue(page, 'birds')
        only_one(page, 48)
        page.screenshot(path=str(OUTPUT / f'crow-{width}.png'))
        music.tap()
        page.wait_for_function('wmAudio.every(a=>a.paused)')
        results['checks'].append('actual crow encounter uses birds MP3; mute stops playback')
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
