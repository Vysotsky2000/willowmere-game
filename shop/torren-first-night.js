/* Torren remembers the lane outside his shop. The caller owns the hero save. */
(() => {
  'use strict';

  const beats = [
    ['I watched the sun sink behind the hill.', 'The sun is halfway behind the hill. The Worn Shield sign hangs over an empty lane.'],
    ['Morning came, but the sky stayed dark.', 'Under the same sign, a rooster crows and fresh bread is out. Stars still fill the sky.'],
    ['Then I saw creatures coming down our lane.', 'Two shaggy, long-legged creatures step out of the shadows into that same lane.']
  ];

  function firstMeeting(story) {
    return !(story.torrenNightSeen || story.outfitterQuest || story.outfitterQuestComplete ||
      story.outfitterStage || story.outfitterBench || story.wornShieldLedger);
  }

  function open(back) {
    if (document.querySelector('.torren-night')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'torren-night';
    dialog.setAttribute('aria-labelledby', 'torren-night-title');
    dialog.innerHTML = `
      <div class="torren-memory">
        <h2 id="torren-night-title">Torren Ash</h2>
        <div class="torren-picture" role="img"></div>
        <div class="torren-teller">
          <img src="./torren-blacksmith-v1.webp" alt="">
          <p class="torren-words" aria-live="polite" aria-atomic="true"></p>
        </div>
        <div class="torren-controls">
          <button type="button" class="torren-skip">Skip</button>
          <span class="torren-count"></span>
          <button type="button" class="torren-next" autofocus>Next</button>
        </div>
      </div>`;
    const picture = dialog.querySelector('.torren-picture');
    const words = dialog.querySelector('.torren-words');
    const count = dialog.querySelector('.torren-count');
    const next = dialog.querySelector('.torren-next');
    let beat = 0;
    let lastTap;

    function show() {
      picture.style.backgroundPosition = 'center ' + (beat * 50) + '%';
      picture.setAttribute('aria-label', beats[beat][1]);
      words.textContent = beats[beat][0];
      count.textContent = (beat + 1) + ' / ' + beats.length;
      next.textContent = beat === beats.length - 1 ? 'Talk' : 'Next';
    }

    function finish() {
      dialog.close();
      dialog.remove();
      back();
    }

    next.onclick = event => {
      // A mobile double-tap at the same spot should turn only one picture.
      if (event.detail && lastTap && event.timeStamp - lastTap.time < 300 &&
          Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 12) return;
      lastTap = event.detail ? {time: event.timeStamp, x: event.clientX, y: event.clientY} : null;
      if (beat === beats.length - 1) finish();
      else { beat++; show(); }
    };
    dialog.querySelector('.torren-skip').onclick = finish;
    dialog.oncancel = event => { event.preventDefault(); finish(); };
    dialog.onkeydown = event => {
      // Keep room movement keys in the modal and suppress held activation keys.
      event.stopPropagation();
      if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
    };
    show();
    document.body.append(dialog);
    dialog.showModal();
  }

  window.TorrenFirstNight = { firstMeeting, open };
})();
