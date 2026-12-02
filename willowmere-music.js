/* Willowmere's uploaded overworld theme. Music is local to the village map;
   settings and playback position survive navigation without touching saves. */
(() => {
  'use strict';
  const button = document.getElementById('music-toggle');
  if (!button) return;

  const preferenceKey = 'willowmere-overworld-music-enabled-v1';
  const positionKey = 'willowmere-overworld-music-position-v1';
  const fallbackTheme = '/assets/willowmere-overworld-theme.mp3';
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
  let pageActive = true, requestVersion = 0, sourceRequest = null;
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
    refreshButton:updateButton,
    scene(value){
      if(scene===value)return;
      cancelPending();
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
  function cancelPending() {
    requestVersion++;
    sourceRequest?.abort();
    sourceRequest=null;
    pending=false;
  }
  const mayPlay=()=>!scene&&enabled&&!document.hidden&&pageActive&&userGestureSeen;
  function updateButton() {
    const playing = enabled && (scene ? !!window.WillowmereBattleMusic?.status().unlocked : !audio.paused);
    const loading = enabled && (scene ? !!window.WillowmereBattleMusic?.status().loading : pending);
    button.textContent = !enabled ? '♫ Off' : playing ? '♫ On' : loading ? '♫ Loading' : '♫ Play';
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', !enabled ? 'Turn on village music' :
      playing||loading ? 'Turn off village music' : 'Play village music');
  }
  async function play() {
    if (!mayPlay() || pending || !audio.paused) return;
    const version=requestVersion;
    pending = true;
    updateVolume();
    updateButton();
    try {
      if (!sourceAssigned) {
        let source=fallbackTheme;
        if(window.WillowmereRecordedMusic){
          const controller=new AbortController();sourceRequest=controller;
          try { source=await window.WillowmereRecordedMusic.load('village1',{signal:controller.signal}); }
          catch(error){if(error.name==='AbortError')return;}
        }
        if(version!==requestVersion||!mayPlay())return;
        audio.src=source;sourceAssigned=true;
      }
      if(version!==requestVersion||!mayPlay())return;
      audio.volume=0;
      await audio.play();
      if(!mayPlay())audio.pause();
    } catch {
      // Android and iOS may require a tap after returning from an interior.
    } finally {
      if(version===requestVersion){pending=false;sourceRequest=null;}
      updateButton();
    }
  }

  button.addEventListener('click', () => {
    userGestureSeen = true;
    if (enabled && (scene ? (window.WillowmereBattleMusic?.status().unlocked||window.WillowmereBattleMusic?.status().loading) : (pending||!audio.paused))) {
      enabled = false;
      cancelPending();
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
    pageActive=false;
    cancelPending();
    rememberPosition();
    audio.pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelPending();
      rememberPosition();
      audio.pause();
    } else if (enabled && userGestureSeen) {
      void play();
    }
    updateButton();
  });
  window.addEventListener('pageshow',()=>{pageActive=true;if(userGestureSeen)void play();});
  audio.addEventListener('play', updateButton);
  audio.addEventListener('pause', updateButton);
  audio.addEventListener('error', () => {
    sourceAssigned=false;
    button.textContent = '♫ Error';
    button.setAttribute('aria-label', 'Village music could not be loaded');
  });
  updateButton();
})();
