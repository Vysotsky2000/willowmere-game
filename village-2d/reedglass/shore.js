/* The Village supplies its shore, modal and save contract. Neither the room
   nor its return trip needs a Dive session, a river depth, or new coordinates. */
window.WillowmereReedglass = {
  attach({beside, available, read, write, key, saveBank, open, close}) {
    const button = document.createElement('button');
    button.id = 'cave-button';
    button.type = 'button';
    button.hidden = true;
    button.textContent = 'Cave · Lantern glint';
    button.setAttribute('aria-label', 'Cave · Follow the lantern glint');
    beside.after(button);
    let active = null;

    button.addEventListener('click', async () => {
      const state = read();
      if (active || !available() || state.testKit || state.story?.riverDiveLearned !== true) return;
      const entryKey = key();
      saveBank();
      const root = open();
      active = root;
      const valid = () => root.isConnected && key() === entryKey;
      const exit = () => { if (root.isConnected) close(); };
      // Give Android Back the same outcome as Surface. Reload naturally opens
      // the Village over the existing saved bank position.
      const token = 'reedglass-' + Date.now();
      try { history.pushState({...history.state, reedglassVisit: token}, ''); } catch {}
      const back = () => exit();
      window.addEventListener('popstate', back);
      const dialog = root.closest('[role="dialog"]');
      const observer = new MutationObserver(() => {
        if (root.isConnected) return;
        observer.disconnect();
        if (dialog?.getAttribute('aria-labelledby') === 'rg-title') dialog.removeAttribute('aria-labelledby');
        window.removeEventListener('popstate', back);
        active = null;
        if (history.state?.reedglassVisit === token) history.back();
        if (available()) {
          button.hidden = false;
          button.focus({preventScroll: true});
        }
      });
      observer.observe(root.parentElement, {childList: true});

      try {
        if (!document.querySelector('link[data-reedglass-style]')) {
          const css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = '/village-2d/reedglass/caves.css?v=night1';
          css.dataset.reedglassStyle = '';
          document.head.append(css);
        }
        const {mount} = await import('/village-2d/reedglass/room.js?v=next-brood1');
        if (valid()) mount(root, {read, write, valid, exit, entryKey});
        else exit();
      } catch {
        if (valid()) root.innerHTML = '<p>The cave could not open.</p><button data-sheet-action="close">Surface at the riverbank</button>';
      }
    });
    return {
      show(onBank, save) {
        button.hidden = !onBank || !!save.testKit || save.story?.riverDiveLearned !== true;
      }
    };
  }
};
