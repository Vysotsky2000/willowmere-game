/* Fullscreen is document-scoped. Offer the same action inside every room
 * without retrying automatically or changing the player's save. */
(() => {
  'use strict';
  const root = document.documentElement;
  const leave = document.querySelector(document.currentScript?.dataset.anchor || '#leave');
  if (!leave || !document.fullscreenEnabled ||
      typeof root.requestFullscreen !== 'function' ||
      typeof document.exitFullscreen !== 'function') return;

  const tools = document.createElement('div');
  tools.className = 'wm-room-controls';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'wm-room-fullscreen';
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fs-enter" d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><path class="fs-exit" d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/></svg>';
  leave.before(tools);
  tools.append(toggle, leave);
  const status = document.createElement('p');
  status.className = 'wm-room-fullscreen-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  document.body.append(status);

  let switching = false;
  let notice;
  function refresh() {
    const current = document.fullscreenElement;
    const active = current === root;
    toggle.hidden = !!current && !active;
    const label = active ? 'Exit full screen' : 'Full screen';
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-pressed', String(active));
  }

  toggle.addEventListener('click', async () => {
    if (switching || (document.fullscreenElement && document.fullscreenElement !== root)) return;
    switching = true;
    clearTimeout(notice);
    status.hidden = true;
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else await root.requestFullscreen({navigationUI: 'hide'});
    } catch {
      status.textContent = 'Could not switch full screen. You can keep playing.';
      status.hidden = false;
      notice = setTimeout(() => { status.hidden = true; }, 4500);
    } finally {
      switching = false;
      refresh();
    }
  });
  document.addEventListener('fullscreenchange', refresh);
  refresh();
})();
