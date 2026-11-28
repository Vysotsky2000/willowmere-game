/* Willowmere's original overworld theme. Music is local to the village map;
   settings and playback position survive navigation without touching saves. */
(() => {
  'use strict';
  const button = document.getElementById('music-toggle');
  if (!button) return;

  const preferenceKey = 'willowmere-overworld-music-enabled-v1';
  const positionKey = 'willowmere-overworld-music-position-v1';
  const theme = '/assets/willowmere-overworld-theme.mp3';
  const audio = new Audio();
  audio.loop = true;
  // Do not compete with the map for bandwidth before playback can begin.
  audio.preload = 'none';
  audio.setAttribute('playsinline', '');

  function read(storage, key) {
    try { return storage.getItem(key); } catch { return null; }
  }
  function write(storage, key, value) {
    try { storage.setItem(key, String(value)); } catch { /* Private browsing. */ }
  }

  let enabled = read(localStorage, preferenceKey) !== '0';
  let pending = false;
  let scene = '';
  let userGestureSeen = false;
  let sourceAssigned = false, metadataReady = false;
  const previousPosition = Number(read(sessionStorage, positionKey));

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(previousPosition) && previousPosition > 0 &&
        Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = Math.min(previousPosition, Math.max(0, audio.duration - 0.25));
    }
    metadataReady = true;
  }, { once: true });

  function isScareVisible() {
    return ['horror-veil', 'witness-veil'].some(id => {
      const veil = document.getElementById(id);
      return veil && !veil.hidden;
    });
  }
  let horrorDuck=0,targetVolume=.52;
  function updateVolume() {
    // The sound effects of scares need space to be heard.
    targetVolume = scene ? 0 : (isScareVisible() ? 0.06 : 0.52)*(1-horrorDuck);
  }
  window.WillowmereMusic={
    scene(value){
      if(scene===value)return;
      scene=value;updateVolume();updateButton();
      if(!scene&&userGestureSeen)void play();
    },
    horrorDuck(value){horrorDuck=Math.max(0,Math.min(.8,value));updateVolume();},
    tick(dt){
      audio.volume+=(targetVolume-audio.volume)*Math.min(1,dt*5);
      if(scene&&audio.volume<.008&&!audio.paused)audio.pause();
    }
  };
  audio.volume=.52;
  function updateButton() {
    const playing = enabled && (scene ? !!window.WillowmereBattleMusic?.status().unlocked : !audio.paused);
    button.textContent = !enabled ? '♫ Off' : playing ? '♫ On' : '♫ Play';
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', !enabled ? 'Turn on village music' :
      playing ? 'Turn off village music' : 'Play village music');
  }
  async function play() {
    if (scene || !enabled || document.hidden || pending || !audio.paused) return;
    pending = true;
    updateVolume();
    try {
      if (!sourceAssigned) { audio.src = theme; sourceAssigned = true; }
      await audio.play();
    } catch {
      // Android and iOS may require a tap after returning from an interior.
    } finally {
      pending = false;
      updateButton();
    }
  }

  button.addEventListener('click', () => {
    userGestureSeen = true;
    if (enabled && (scene ? window.WillowmereBattleMusic?.status().unlocked : !audio.paused)) {
      enabled = false;
      audio.pause();
    } else {
      enabled = true;
      void play();
    }
    write(localStorage, preferenceKey, enabled ? '1' : '0');
    if(scene){window.WillowmereBattleMusic?.sync();window.WillowmereBattleMusic?.resume().then(updateButton);}
    updateButton();
  });

  // Start on the first normal game gesture; never rely on forbidden autoplay.
  function onGameGesture(event) {
    if (event.target instanceof Element && event.target.closest('#music-toggle')) return;
    userGestureSeen = true;
    if (enabled) {
      if(scene)window.WillowmereBattleMusic?.resume().then(updateButton);
      else void play();
    }
  }
  document.addEventListener('pointerdown', onGameGesture, { passive: true });
  document.addEventListener('keydown', onGameGesture);

  const scareObserver = new MutationObserver(updateVolume);
  for (const id of ['horror-veil', 'witness-veil']) {
    const veil = document.getElementById(id);
    if (veil) scareObserver.observe(veil, { attributes: true, attributeFilter: ['hidden'] });
  }

  function rememberPosition() {
    if (metadataReady && Number.isFinite(audio.currentTime)) write(sessionStorage, positionKey, audio.currentTime);
  }
  window.addEventListener('pagehide', () => {
    rememberPosition();
    audio.pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      rememberPosition();
      audio.pause();
    } else if (enabled && userGestureSeen) {
      void play();
    }
    updateButton();
  });
  window.addEventListener('pageshow',()=>{if(userGestureSeen)void play();});
  audio.addEventListener('play', updateButton);
  audio.addEventListener('pause', updateButton);
  audio.addEventListener('error', () => {
    button.textContent = '♫ Error';
    button.setAttribute('aria-label', 'Village music could not be loaded');
  });
  updateButton();
})();
