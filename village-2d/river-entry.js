/* A short bank cutaway shared by water activities. The caller owns the
   activity, its clock and all persistence. This renderer owns only its art. */
(() => {
  'use strict';
  const art = new Image();
  art.decoding = 'async';
  art.src = './river-entry-poses.svg';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const beatMs = 850;
  // Each key selects a painted pose and the screen position of its contact
  // point. Interpolate travel between poses, keeping boots clear of the bank.
  // [time, atlas cell, horizontal centre, lowest visible point]
  const step = [[0,0,142,116],[.32,1,154,121],[.72,1,169,132],[1,1,173,140]];
  const streamline = [[0,2,143,118],[.28,4,160,105],[.67,5,199,124],[1,5,202,139]];
  const tuck = [[0,2,143,118],[.23,3,158,89],[.49,4,180,94],[.72,5,205,124],[1,5,207,139]];
  const bottom = [122,118,117,91,108,115];
  let dismiss;

  function play({rank, deepBank = false, map, host}) {
    dismiss?.();
    if (motion.matches || !art.naturalWidth || !map.width) return;
    const path = rank >= 4 && deepBank ? tuck : rank >= 2 ? streamline : step;
    const overlay = document.createElement('button');
    overlay.type = 'button';
    overlay.className = 'river-entry-beat' + (host ? ' in-scene' : '');
    overlay.setAttribute('aria-label', 'Skip water entry animation');
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 300;
    overlay.append(canvas);
    (host || document.body).append(overlay);
    const ink = canvas.getContext('2d');
    ink.scale(2, 2);
    const started = performance.now();
    let frame;

    function stop() {
      cancelAnimationFrame(frame);
      overlay.remove();
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', outside, true);
      document.removeEventListener('visibilitychange', stop);
      motion.removeEventListener('change', stop);
      dismiss = null;
    }
    function outside(event) {
      if (!overlay.contains(event.target)) stop();
    }
    function paint(now) {
      const t = Math.min(1, (now - started) / beatMs);
      if (t >= 1 || !overlay.isConnected) { stop(); return; }
      let i = 0;
      while (i + 2 < path.length && t >= path[i + 1][0]) i++;
      const [time, cell, x, y] = path[i], next = path[i + 1];
      const u = (t - time) / (next[0] - time);
      const cx = x + (next[2] - x) * u, feet = y + (next[3] - y) * u;

      ink.drawImage(map, 1282, 502, 145, 68, 0, 0, 320, 150);
      ink.save();
      // Submerge only the late pose in the close-up. The small water crests
      // are part of each painted cell and their gaps show the real river.
      const waterline = 129;
      ink.beginPath();
      ink.rect(0, 0, 320, waterline);
      ink.clip();
      ink.globalAlpha = Math.min(1, (1 - t) / .18);
      ink.drawImage(art, cell % 3 * 128, Math.floor(cell / 3) * 128, 128, 128,
        cx - 58, feet - bottom[cell] * 116 / 128, 116, 116);
      ink.restore();
      overlay.style.opacity = String(Math.min(1, (1 - t) / .12));
      frame = requestAnimationFrame(paint);
    }
    dismiss = stop;
    overlay.onclick = stop;
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', outside, true);
    document.addEventListener('visibilitychange', stop);
    motion.addEventListener('change', stop);
    paint(started);
  }

  window.WillowmereRiverEntry = {play};
})();
