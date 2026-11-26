(() => {
  'use strict';
  const button = document.getElementById('village-fullscreen');
  const message = document.getElementById('village-fullscreen-message');
  const root = document.documentElement;
  if (!button || !message || !document.fullscreenEnabled ||
      typeof root.requestFullscreen !== 'function' ||
      typeof document.exitFullscreen !== 'function') return;

  let pending = false;
  let messageTimer;
  const sync = () => {
    const active = document.fullscreenElement === root;
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Exit full screen' : 'Full screen';
    // Do not alter fullscreen requested by video or any other UI.
    button.hidden = !!document.fullscreenElement && !active;
  };

  button.addEventListener('click', async () => {
    if (pending || (document.fullscreenElement && document.fullscreenElement !== root)) return;
    pending = true;
    clearTimeout(messageTimer);
    message.textContent = '';
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else await root.requestFullscreen({navigationUI: 'hide'});
    } catch {
      message.textContent = 'Could not switch full screen. You can keep playing.';
      messageTimer = setTimeout(() => { message.textContent = ''; }, 4500);
    } finally {
      pending = false;
      sync();
    }
  });
  document.addEventListener('fullscreenchange', sync);
  sync();
})();
