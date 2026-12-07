/* Mark a building question's controls with data-building-puzzle. The cue
   belongs to the whole puzzle view, not to an answer or redraw. */
(() => {
  'use strict';
  const music = window.WillowmereBattleMusic;
  const speech = document.getElementById('east-speech');
  if (!music || !speech) return;
  const ambient = 'willowmere-ambient-audio-v1';
  const score = 'willowmere-overworld-music-enabled-v1';
  let selected = false;
  function muted(){
    try { return localStorage.getItem(ambient) === '0' || localStorage.getItem(score) === '0'; }
    catch { return false; }
  }
  function update(){
    const playing = !speech.hidden && Boolean(speech.querySelector('[data-building-puzzle]')) && !muted();
    if (playing === selected) return;
    selected = playing;
    if (playing) music.scene('puzzle');
    else music.stop();
  }
  const watch = new MutationObserver(update);
  watch.observe(speech, {attributes:true, attributeFilter:['hidden','data-building-puzzle'], childList:true, subtree:true});
  // The shared transport pauses on backgrounding/pagehide, and resumes only
  // if still selected. Re-read preference changes made in other game tabs.
  window.addEventListener('storage', e => {
    if (!e.key || e.key === ambient || e.key === score) update();
  });
  update();
})();
