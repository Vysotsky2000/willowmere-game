"""Profile production combat locally with a reproducible mobile network preset.

WM_CHROME=/path/to/chromium python qa/combat-cold-load-profile.py
Optionally pass --root to profile an older checkout with the same harness.
These are desktop browser emulation measurements, not physical-device timings.
"""
import argparse
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from statistics import median
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
KEY = 'math-quest-willowmere-v3'
HERO = '/assets/hero-combat-unshielded-v1.svg'
FOES = {'rat': os.getenv('WM_RAT_ART', '/combat/road-rat-v1.svg'),
        'hound': '/assets/creature-shadow-hound-v1.webp'}
SEED = {'started': True, 'className': 'Fighter', 'hp': 12, 'maxHp': 12,
        'level': 3, 'roamWins': 7, 'streetWins': 7, 'horrorQuiet': True}
TRACE = r"""
() => {
  const starts = window.wmStarts = {question: 0, actors: 0, tasks: []};
  new PerformanceObserver(list => starts.tasks.push(...list.getEntries().map(e => ({
    from: e.startTime, duration: e.duration
  })))).observe({type:'longtask', buffered:true});
  const watch = new MutationObserver(() => {
    const n = document.querySelector('#combat-question [data-combat-answer]:not(:disabled)');
    if (n?.offsetHeight && document.querySelector('#battle:not(.hidden)')) {
      starts.question = performance.now();
      watch.disconnect();
    }
  });
  watch.observe(document, {subtree:true, childList:true, attributes:true});
  const proto = CanvasRenderingContext2D.prototype, draw = proto.drawImage, clear = proto.clearRect;
  const cutouts = new WeakMap();
  let frame = new Set();
  proto.clearRect = function(...args) {
    if (this.canvas.id === 'battle-canvas' && !starts.actors) frame = new Set();
    return clear.apply(this, args);
  };
  proto.drawImage = function(source, ...args) {
    const result = draw.call(this, source, ...args);
    if (starts.actors) return result;
    const asset = source instanceof HTMLImageElement
      ? new URL(source.currentSrc || source.src, location.href).pathname
      : cutouts.get(source);
    if (this.canvas.id === 'battle-canvas') {
      if (asset) frame.add(asset);
      if (frame.has(window.wmHero) && frame.has(window.wmFoe)) starts.actors = performance.now();
    } else if (asset === window.wmFoe && this.canvas instanceof HTMLCanvasElement) {
      // Road rats are cropped into a small intermediate canvas.
      cutouts.set(this.canvas, asset);
    }
    return result;
  };
}
"""


class LocalAssets(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def end_headers(self):
        # Keep repeat static assets cached; revalidate the HTML document.
        target = urlparse(self.path).path
        self.send_header('Cache-Control', 'no-cache' if target.endswith(('/', '.html')) else 'public, max-age=600')
        super().end_headers()

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (BrokenPipeError, ConnectionResetError):
            pass


def profile(browser, base, size, foe):
    w, h = size
    with browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True,
                             has_touch=True, device_scale_factor=2) as ctx:
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        cdp.send('Network.enable')
        cdp.send('Network.setBlockedURLs', {'urls': ['https://fonts.googleapis.com/*', 'https://fonts.gstatic.com/*']})
        cdp.send('Network.emulateNetworkConditions', dict(offline=False, latency=100,
                 downloadThroughput=500000, uploadThroughput=125000))
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        page.add_init_script(f"""
          if(!sessionStorage.wmProfileSeed){{
            sessionStorage.wmProfileSeed='1';
            localStorage.setItem('willowmere-selected-character-v1','1');
            localStorage.setItem('{KEY}',{json.dumps(json.dumps(SEED))});
          }}
          Math.random=()=>.31;
          window.wmHero={json.dumps(HERO)};
          window.wmFoe={json.dumps(FOES[foe])};
          ({TRACE})();
        """)
        for mode in ('cold', 'repeat'):
            page.goto(f'{base}/combat/?villageEncounter={foe}', wait_until='domcontentloaded', timeout=45000)
            page.wait_for_function('() => wmStarts.question > 0 && wmStarts.actors > 0', timeout=45000)
            yield mode, page.evaluate("""() => {
              const {question,actors,tasks} = wmStarts;
              const nav=performance.getEntriesByType('navigation')[0];
              const resources=performance.getEntriesByType('resource').filter(r=>r.responseEnd<=actors);
              const longest = Math.max(0,...tasks.filter(x=>x.from<=actors).map(x=>x.duration));
              return {firstAnswerMs:Math.round(question), actorsDrawnMs:Math.round(actors),
                bytesThroughActors:resources.reduce((n,r)=>n+r.transferSize,nav.transferSize),
                longestTaskThroughActorsMs:Math.round(longest),
                top:resources.sort((a,b)=>b.transferSize-a.transferSize).slice(0,5)
                  .map(r=>[new URL(r.name).pathname,r.transferSize,Math.round(r.responseEnd)])};
            }""")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--samples', type=int, default=3)
    parser.add_argument('--width', type=int, choices=[393, 320], default=393)
    parser.add_argument('--foes', nargs='+', choices=FOES, default=list(FOES))
    args = parser.parse_args()
    if args.samples < 1:
        parser.error('--samples must be positive')
    size = (args.width, 852 if args.width == 393 else 680)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalAssets, directory=str(args.root))) as host, sync_playwright() as pw:
        Thread(target=host.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('WM_CHROME'), args=['--mute-audio'])
        base = f'http://127.0.0.1:{host.server_port}'
        print(json.dumps({'chromium': browser.version, 'viewport': size, 'samples': args.samples,
                         'latencyMs': 100, 'downloadMbps': 4, 'cpuSlowdown': 4, 'remoteFonts': 'blocked'}), flush=True)
        for foe in args.foes:
            timings = {'cold': [], 'repeat': []}
            for run in range(args.samples):
                for mode, value in profile(browser, base, size, foe):
                    timings[mode].append(value)
                    print(json.dumps(dict(foe=foe, mode=mode, sample=run+1, **value)), flush=True)
            for mode, values in timings.items():
                numbers = {key: median(v[key] for v in values) for key in values[0] if key != 'top'}
                print(json.dumps(dict(foe=foe, mode=mode, median=numbers)), flush=True)
        browser.close()
