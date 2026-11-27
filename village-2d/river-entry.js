/* A cosmetic cut on actual water entry. The skill check, breath and rewards
   stay with their callers. Only successful overworld travel waits for the cut. */
(() => {
  'use strict';
  const art = new Image();
  const ready = new Promise(resolve => {
    art.onload = () => resolve(true);
    art.onerror = () => resolve(false);
  });
  art.src = './river-entry-poses.svg';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const beatMs = 1400;
  // [time, painted cell, horizontal centre, lowest visible point]
  const step = [[0,0,130,114],[.32,1,154,121],[.74,1,169,132],[1,1,173,140]];
  const streamline = [[0,2,137,118],[.28,4,160,105],[.69,5,199,124],[1,5,202,139]];
  const tuck = [[0,2,137,118],[.23,3,158,89],[.50,4,180,94],[.75,5,205,124],[1,5,207,139]];
  const bottom = [122,118,117,91,108,115];
  let active;

  function play({rank, deepBank = false, map, fallback, onDone}) {
    active?.('replaced');
    const path = rank >= 4 && deepBank ? tuck : rank >= 2 ? streamline : step;
    const cut = document.createElement('dialog');
    cut.className = 'river-entry-beat';
    const title = path === tuck ? 'Tucked river entry' : path === streamline ? 'Streamline entry' : 'Step into the river';
    cut.setAttribute('aria-label', title);
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 300;
    canvas.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = title;
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = 'Skip';
    bar.append(label, skip);
    cut.append(canvas, bar);
    document.body.append(cut);
    cut.showModal();
    const ink = canvas.getContext('2d');
    ink.scale(2, 2);
    let frame, timer;
    function stop(reason='played') {
      if (active !== stop) return;
      active = null;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pageGone);
      cut.close();
      cut.remove();
      onDone?.(reason);
    }
    function visibility() { if (document.hidden) stop('hidden'); }
    function pageGone() { stop('pagehide'); }
    active = stop;
    skip.onclick = () => stop('skip');
    cut.oncancel = event => { event.preventDefault(); stop('cancel'); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pageGone);

    function bank() {
      ink.drawImage(map, 1282, 502, 145, 68, 0, 0, 320, 150);
    }
    bank();
    // On a cold connection the bank and current painted hero appear at once.
    // The pose clock starts only after the atlas is drawable, even on Firefox.
    if (fallback?.naturalWidth || fallback?.width) {
      const w = fallback.width / 4, h = fallback.height / 3;
      ink.drawImage(fallback, w, h, w, h, 76, 5, 111, 111);
    }
    // A stalled image request must also release the player without a tap.
    timer = setTimeout(stop, 4000);
    ready.then(loaded => {
      if (active !== stop) return;
      clearTimeout(timer);
      if (!loaded) { timer = setTimeout(stop, beatMs); return; }
      const started = performance.now();
      function paint(now) {
        const still = motion.matches;
        const t = still ? .4 : Math.min(1, (now - started) / beatMs);
        if (t >= 1) { stop(); return; }
        let i = 0;
        while (i + 2 < path.length && t >= path[i + 1][0]) i++;
        const [time, cell, x, y] = path[i], next = path[i + 1];
        const u = (t - time) / (next[0] - time);
        const cx = x + (next[2] - x) * u, feet = y + (next[3] - y) * u;
        bank();
        ink.save();
        ink.beginPath();
        ink.rect(0, 0, 320, 132);
        ink.clip();
        ink.globalAlpha = Math.min(1, (1 - t) / .13);
        ink.drawImage(art, cell % 3 * 128, Math.floor(cell / 3) * 128, 128, 128,
          cx - 64, feet - bottom[cell], 128, 128);
        ink.restore();
        if (still) timer = setTimeout(stop, beatMs);
        else frame = requestAnimationFrame(paint);
      }
      paint(started);
    });
  }

  window.WillowmereRiverEntry = {play, isPlaying: () => !!active};
})();
