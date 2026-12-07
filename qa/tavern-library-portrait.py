"""Play the tavern-to-library-to-Worn-Shield handoff with a disposable hero."""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = os.getenv('WM_URL', f'http://127.0.0.1:{host.server_port}').rstrip('/')
    options = dict(executable_path=os.getenv('WM_CHROME'))
    if trust := os.getenv('WM_TRUST_HOME'):
        options.update(proxy={'server': os.environ['HTTPS_PROXY']}, env={**os.environ, 'HOME': trust})
    browser = pw.chromium.launch(**options)
    for width, height in ((393, 852), (320, 680)):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                                  has_touch=True, reduced_motion='no-preference' if width == 393 else 'reduce')
        page = ctx.new_page()
        page.set_default_timeout(12000)
        # This suite checks the indoor handoffs and their scripted encounters.
        # The roaming-road suite separately forces and plays a real interruption.
        pacing = (ROOT / 'village-2d' / 'encounter-pacing.js').read_text()
        page.route('**/village-2d/encounter-pacing.js*',
                   lambda route: route.fulfill(content_type='application/javascript', body=pacing +
                   '\nwindow.WillowmereEncounterPacing = {...window.WillowmereEncounterPacing, nextDistance: () => 999999};'))
        seed = {'started': True, 'className': 'Fighter', 'level': 1, 'hp': 4, 'maxHp': 4,
                'stats': {'STR': 14, 'DEX': 12}, 'skills': {'Spot': 1}, 'feats': [],
                'inventory': {'lockpickTools': True, 'healerCottageMap': True},
                'xp': 6, 'gold': 0, 'horrorQuiet': True, 'tavernPosition': {'x': 646, 'y': 515},
                'villagePosition': {'x': 557, 'y': 308, 'face': 'down'},
                'story': {'healerRescued': True, 'tavernDoorOpen': True, 'tavernVisited': True,
                          'tavernRatScoutsDefeated': True, 'tavernRatsCleared': True,
                          'tavernClueRead': True, 'tavernShadeCleared': True}}
        page.add_init_script(f'''if(!sessionStorage.wmLibrarySeed){{
            sessionStorage.wmLibrarySeed=1;
            localStorage.setItem('willowmere-selected-character-v1','1');
            if ({width}===320)localStorage.setItem('willowmere-overworld-music-enabled-v1','0');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(seed))});
        }}''')

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def read():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

        page.goto(base + '/tavern/', wait_until='domcontentloaded', timeout=65000)
        interact = page.locator('#interact')
        expect(interact).to_have_text('Speak to Mara')
        interact.tap()
        expect(page.locator('#dialog-text')).to_have_text('Our candle is steady. I saw that silver trail in the open book at the House of Books.')
        button('Got it').tap()
        page.locator('#leave').tap()
        expect(page).to_have_url(base + '/village-2d/')
        map_button = page.locator('#village-map')
        expect(map_button).to_be_enabled(timeout=45000)
        map_button.tap()
        goal = page.get_by_label('Current objective')
        expect(goal).to_contain_text('House of Books')
        goal.get_by_role('button', name=re.compile(r'^Follow road to .*House of Books$')).tap()
        expect(page.locator('#message')).to_contain_text('Following the road')
        page.wait_for_function('''()=>{const p=document.querySelector('#world')?.dataset.hero?.split(',').map(Number);
                                  return p&&Math.hypot(p[0]-923,p[1]-296)<22}''', timeout=35000)
        interact.tap()
        expect(page).to_have_url(re.compile(r'/house-books/'))
        expect(page.locator('#dialog-text')).to_have_text('Read the open book on the left table.')
        button('Explore the reading hall').tap()
        hint = page.locator('#hint')
        marker = page.locator('#objective-marker')
        leave = page.locator('#leave')
        panel = page.locator('.wm-check-overlay')
        book = page.locator('#book-dialog')

        def watch_impact():
            page.evaluate('''() => {
                const music=window.WillowmereBattleMusic, effect=music.effect;
                window.bookImpacts=0;
                music.effect=play=>effect((audio,bus)=>{window.bookImpacts++;play(audio,bus);});
            }''')

        def photo(label):
            if shots := os.getenv('WM_LIBRARY_SHOTS'):
                page.screenshot(path=f'{shots}-{width}-{label}.png')


        def objective(text, step, glyph=None):
            expect(hint).to_have_text(text)
            expect(hint).to_be_in_viewport()
            assert hint.bounding_box()['y'] >= leave.bounding_box()['y'] + 45
            if step == 'exit':
                expect(marker).not_to_be_visible()
            else:
                expect(marker).to_be_in_viewport()
                assert marker.bounding_box()['y'] > hint.bounding_box()['y'] + hint.bounding_box()['height']
                if glyph:
                    expect(marker).to_have_text(glyph)
            if shots := os.getenv('WM_LIBRARY_SHOTS'):
                page.screenshot(path=f'{shots}-{width}-{step}.png')

        def walk(x, y):
            cam = page.locator('#scene').get_attribute('data-hero')
            cx, cy = map(int, cam.split(','))
            zoom = .84
            cx = max(width / (2 * zoom), min(1024 - width / (2 * zoom), cx))
            cy = max(height / (2 * zoom), min(1536 - height / (2 * zoom), cy))
            page.touchscreen.tap(width / 2 + (x - cx) * zoom, height / 2 + (y - cy) * zoom)
            page.wait_for_function('''([x,y])=>{const p=document.querySelector('#scene').dataset.hero.split(',').map(Number);
                                      return Math.hypot(p[0]-x,p[1]-y)<8}''', arg=[x, y], timeout=14000)
            # Let the painted camera catch up after the last step of the walk.
            page.wait_for_timeout(450)

        def follow_marker(action, label):
            expect(marker).to_have_attribute('aria-label', label)
            marker.tap()
            expect(interact).to_have_text(action, timeout=14000)
            expect(interact).to_be_visible()

        def quick_check(outcome):
            a, b = map(int, re.findall(r'\d+', panel.locator('.wm-quick-equation').inner_text()))
            roll = .999 if outcome == 'pass' else .001
            page.evaluate('roll=>{window.wmLibraryRandom=Math.random;Math.random=()=>roll}', roll)
            panel.get_by_role('button', name=str(a*b), exact=True).tap()
            page.evaluate('Math.random=window.wmLibraryRandom;delete window.wmLibraryRandom')
            expect(page.locator('.wm-die-outcome')).to_have_text('Lock opens' if outcome=='pass' else 'Still locked')

        def fight(foe, victory_text):
            expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=' + foe))
            question = page.locator('#combat-question')
            victory = button('Continue the adventure')
            expect(question.locator('.question')).to_be_visible()
            # Stabilize the guard roll while keeping the real weapon, math, damage and victory.
            page.evaluate('Math.random=()=>.05')
            for _ in range(9):
                ready = question.locator('button:enabled').first
                expect(ready.or_(victory)).to_be_visible()
                if victory.is_visible():
                    break
                expression = question.locator('.question').inner_text()
                a, b, *tail = map(int, re.findall(r'\d+', expression))
                if expression.lstrip().startswith('?'):
                    answer = b // a
                elif '×' in expression:
                    answer = a * b
                    if tail:
                        answer += -tail[0] if '−' in expression else tail[0]
                else:
                    answer = a - b if '−' in expression else a + b if '+' in expression else a // b
                question.get_by_role('button', name=str(answer), exact=True).tap()
            expect(victory).to_be_visible()
            expect(page.get_by_role('figure', name=victory_text, exact=True)).to_be_visible()
            victory.tap()
            expect(page).to_have_url(re.compile(r'/house-books/'))

        book_hint = 'Read the open book on the left table.'
        shelf_hint = 'Listen at the whispering shelf past the tables.'
        archive_hint = 'Open the archive cabinet at the back right.'
        boss_hint = 'Face the Librarian at the archive cabinet.'
        def exit_objective():
            expect(marker).not_to_be_visible()
            expect(page.locator('#next-shop')).to_be_in_viewport()
            expect(page.locator('#next-shop')).to_have_text('Find the Worn Shield')

        objective(book_hint, 'book', '!' if width == 393 else '↑')
        walk(534, 1050)
        expect(interact).to_have_text('Chained book (optional)')
        watch_impact()
        interact.tap()
        button('Read the warning').tap()
        button('Back').tap()
        button('Read aloud').tap()
        expect(book.get_by_role('heading', name='Chained book')).to_be_visible()

        def read_seal():
            a, b = map(int, re.findall(r'\d+', page.locator('#curse-question').inner_text()))
            page.locator('#curse-answer').fill(str(a*b))
            button('Read the next line').tap()

        read_seal()
        button('Close the book').tap()
        objective(book_hint, 'book-after-optional')
        assert page.evaluate('window.bookImpacts') == 0
        assert not read()['story'].get('cursedBookBattle')
        page.reload()
        expect(book).not_to_be_visible()
        assert not read()['story'].get('cursedBookBattle')
        watch_impact()

        expect(interact).to_have_text('Chained book (optional)')
        interact.tap()
        button('Read aloud').tap()
        for _ in range(4):
            read_seal()
        expect(book.locator('.book-seals')).to_have_attribute('aria-label', '4 of 5 seals open')
        expect(book.locator('.chained-cover')).not_to_be_visible()
        expect(book.locator('.chained-spread')).to_be_visible()
        photo('chained-open')
        if width == 393:
            page.wait_for_function("WillowmereBattleMusic.status().contextState==='running'")
        read_seal()
        if width == 393:
            expect(book.locator('.chained-stage')).to_have_class(re.compile(r'\bshutting\b'))
            page.wait_for_function("getComputedStyle(document.querySelector('.chained-cover')).transform!=='none'")
        expect(book.locator('.chained-stage')).to_have_class(re.compile(r'\bclosed\b'))
        expect(book.locator('.chained-cover')).to_be_visible()
        expect(book.locator('.book-feedback')).to_have_text('The book slams shut.')
        if width == 320:
            assert 'shutting' not in book.locator('.chained-stage').get_attribute('class')
        assert page.evaluate('window.bookImpacts') == (1 if width == 393 else 0)
        photo('chained-shut')
        button('Skip scare').tap()
        expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=moonshade'))
        assert page.evaluate("sessionStorage.getItem('willowmere-library-foe')") == 'library-cursed-book'
        fight('moonshade', 'The book gives up a silver bookmark.')
        objective(book_hint, 'book-after-optional-victory')
        assert read()['inventory']['silverBookmark'] and not read()['story'].get('libraryPageRead')

        walk(489, 861)
        expect(interact).to_have_text('Read the open book')
        interact.tap()
        expect(book.get_by_role('heading', name='Find the torn page')).to_be_visible()
        expect(marker).not_to_be_visible()
        expect(panel).not_to_be_visible()
        expect(book.get_by_role('img', name='4 rows of 6 marks')).to_be_visible()
        button('18 marks').tap()
        expect(book.locator('.book-feedback')).to_have_text('Try again. Each row is the same size.')
        expect(book.locator('.ink-groups')).to_have_class(re.compile('recount'))
        photo('page-wrong')
        button('24 marks').tap()
        expect(book.get_by_role('img', name='5 rows of 7 marks')).to_be_visible()
        rows = book.locator('.ink-row')
        expect(rows).to_have_count(5)
        group = book.locator('.ink-groups').bounding_box()
        for row in rows.all():
            expect(row.locator('i')).to_have_count(7)
            box = row.bounding_box()
            assert box['x'] >= group['x'] and box['x'] + box['width'] <= group['x'] + group['width']
            assert box['y'] >= group['y'] and box['y'] + box['height'] <= group['y'] + group['height']
        photo('page-second-beat')
        page.keyboard.press('Escape')
        expect(book).not_to_be_visible()
        objective(book_hint, 'book-after-cancel')
        assert read()['xp'] == 38 and not read()['story'].get('libraryPageRead')

        assert read()['story'].get('libraryFirstScrapPlaced') is True
        interact.tap()
        expect(book.get_by_role('img', name='5 rows of 7 marks')).to_be_visible()
        page.reload(wait_until='domcontentloaded')
        expect(interact).to_have_text('Read the open book')
        interact.tap()
        expect(book.get_by_role('img', name='5 rows of 7 marks')).to_be_visible()
        assert read()['xp'] == 38
        button('35 marks').tap()
        assert not read()['story'].get('libraryFirstScrapPlaced')
        expect(book.locator('.scrap-slot')).to_have_class(re.compile('torn-page'))
        expect(book.locator('.book-instruction')).to_have_text('The lamp still burned. A silver line carried its light down into a black root.')
        expect(book.locator('.book-feedback')).to_have_text('+4 XP')
        page.wait_for_function("Number(getComputedStyle(document.querySelector('.torn-page'),'::before').opacity)>.95")
        photo('page-found')
        button('Got it').tap()
        objective(shelf_hint, 'shelf', '↑')
        whisper = page.locator('#note')
        expect(whisper).to_have_text('The shelf whispers: “Come closer.”')
        page.wait_for_function("Number(getComputedStyle(document.querySelector('#note')).opacity) > .95")
        a, b = whisper.bounding_box(), interact.bounding_box()
        assert a['y'] + a['height'] <= b['y'], (width, a, b)
        if shots := os.getenv('WM_LIBRARY_SHOTS'):
            page.screenshot(path=f'{shots}-{width}-whisper.png')
        assert read()['xp'] == 42 and read()['story']['libraryPageRead']

        interact.tap()
        button('Read the note in the margin').tap()
        button('Back').tap()
        button('Close the book').tap()
        assert read()['xp'] == 42
        page.reload()
        objective(shelf_hint, 'shelf-after-reload')
        interact.tap()
        expect(page.get_by_role('heading', name='The torn page', exact=True)).to_be_visible()
        expect(book).not_to_be_visible()
        button('Close the book').tap()
        assert read()['xp'] == 42

        follow_marker('Listen at the whispering shelf', 'Walk to the whispering shelf')
        expect(marker).to_have_class('whispering')
        interact.tap()
        expect(page.locator('#note')).to_have_text('A shadow crosses behind the shelves.')
        button('Hear the whisper').tap()
        button('Back').tap()
        button('Step back').tap()
        objective(shelf_hint, 'shelf-after-back')
        interact.tap()
        button('Fight the Moon Shade').tap()
        fight('moonshade', archive_hint)
        objective(archive_hint, 'archive')
        assert read()['story']['libraryShadeDefeated'] and not read()['story'].get('libraryCabinetOpen')

        follow_marker('Open the archive cabinet', 'Walk to the archive cabinet')
        interact.tap()
        button('Skip scare').tap()
        button('Read the lock').tap()
        button('Back').tap()
        button('Pick the lock').tap()
        button('Cancel check').tap()
        objective(archive_hint, 'archive-after-cancel')
        interact.tap()
        button('Pick the lock').tap()
        quick_check('fail')
        objective(archive_hint, 'archive-after-fail')
        interact.tap()
        button('Pick the lock').tap()
        quick_check('pass')
        button('Listen to the Librarian').tap()
        button('Back').tap()
        button('Step back').tap()
        objective(boss_hint, 'librarian')
        expect(interact).to_have_text('Face the Librarian')
        assert read()['story']['libraryCabinetOpen'] and not read()['inventory'].get('libraryRootMap')

        page.reload()
        objective(boss_hint, 'librarian-resume')
        def start_boss():
            interact.tap()
            page.locator('#dialog-actions').get_by_role('button', name='Face the Librarian').tap()

        start_boss()
        expect(page).to_have_url(re.compile(r'/combat/\?villageEncounter=ink-wraith'))
        page.go_back(wait_until='domcontentloaded')
        objective(boss_hint, 'librarian-after-browser-back')
        assert not page.evaluate("sessionStorage.getItem('willowmere-library-foe')")
        assert not read()['inventory'].get('libraryRootMap')
        start_boss()
        fight('ink-wraith', 'Torren signed the Root Map. Ask him about the bell at the Worn Shield.')
        exit_objective()
        reward = read()
        assert not reward.get('testKit') and reward['story']['libraryQuestComplete'] and reward['inventory']['libraryRootMap']
        assert (reward['gold'], reward['xp'], reward['winCount']) == (24, 87, 3)

        interact.tap()
        button('Read the Root Map').tap()
        expect(page.locator('#dialog-text')).to_contain_text('roots below the garden')
        button('Back').tap()
        page.keyboard.press('Escape')
        page.reload()
        exit_objective()
        assert read()['xp'] == reward['xp'] and read()['gold'] == reward['gold']

        page.locator('#next-shop').tap()
        expect(page).to_have_url(re.compile('/village-2d/'))
        expect(map_button).to_be_enabled(timeout=45000)
        expect(goal).to_contain_text('Worn Shield')
        goal.get_by_role('button', name='Follow road to Worn Shield').tap()
        expect(page.locator('#message')).to_contain_text('Following the road')
        ctx.close()
        print(f'PASS {width}×{height}: Mara → book → shelf → archive → Librarian → Worn Shield route started; skip, cancel, retry, back, reload and one-time rewards.')
    browser.close()
