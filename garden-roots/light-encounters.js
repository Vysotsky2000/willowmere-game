/* The window and the snare share a lantern, but each acts on its own painting. */
(() => {
  'use strict';
  const windowBeats = [
    {panes: 8, rays: 9, lost: 27, stops: [54, 45, 35], step: 'lower'},
    {panes: 7, rays: 8, lost: 19, stops: [37, 47, 39], step: 'upper'}
  ];
  const snare = {sparks: 83, drained: 47, channels: [46, 36, 34]};
  const element = (tag, cls, words) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (words !== undefined) node.textContent = words;
    return node;
  };
  function button(label, action) {
    const node = element('button', '', label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function measure(value, label) {
    const group = element('span', 'light-measure');
    group.append(element('b', '', value), element('small', '', label));
    return group;
  }
  function open(kind, read, write) {
    const windowGame = kind === 'window';
    const limit = windowGame ? windowBeats.length : 1;
    const field = windowGame ? 'gardenMirrorSteps' : 'gardenSnareReleased';
    const progress = save => windowGame ? Math.max(0, Math.min(limit, Math.trunc(Number(save.story?.[field])) || 0)) : Number(!!save.story?.[field]);
    let stage = progress(read()), misses = 0, replay = false;
    const dialog = element('dialog', 'light-encounter');
    dialog.dataset.kind = kind;
    if (read().horrorQuiet) dialog.classList.add('light-quiet');
    dialog.setAttribute('aria-labelledby', 'light-title');
    const title = element('h2'); title.id = 'light-title'; title.tabIndex = -1;
    const picture = element('div', 'light-tableau');
    const paint = element('div', 'light-paint');
    const nextPaint = element('div', 'light-next-paint');
    const movement = element('i', 'light-movement');
    const wound = element('i', 'light-break');
    const siphon = element('i', 'light-siphon');
    const demo = element('span', 'light-demo');
    // Tiny instruction diagrams use the same mirror, step and split cord as the painting.
    const diagram = windowGame
      ? '<path d="M2 8h12l5 7 9-9m-9 13 5-9m2 13h6v-4h6v-4h6"/><path class="demo-ray" d="M2 8h12l5 7 9-9"/>'
      : '<path d="M2 8q5 6 9 0l4-5m8 17 7-7 10 3M18 17l4-12 4-1-4 9z"/><path class="demo-cut" d="m14 11 3 2m2 3 2 2"/>';
    demo.innerHTML='<svg viewBox="0 0 46 26" aria-hidden="true">'+diagram+'</svg>';
    const caption = element('span', 'light-destination');
    paint.setAttribute('role', 'img');
    picture.append(paint, nextPaint, movement, wound, siphon, demo, caption);
    const math = element('div', 'light-quantity');
    const prompt = element('p', 'light-prompt');
    prompt.setAttribute('aria-live', 'polite');
    const rail = element('div', 'light-choices');
    const footer = element('div', 'light-footer');
    const leave = button(windowGame ? 'Back to Garrick' : 'Back to the wall', () => dialog.close());
    const again = button('Try again', () => { stage = 0; replay = true; ask(); });
    footer.append(again, leave);
    dialog.append(title, picture, math, prompt, rail, footer);
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    document.body.append(dialog);
    const currentBeat = () => windowBeats[Math.min(stage, limit - 1)];
    function view(level) {
      picture.style.setProperty('--paint-position', (level / limit) * 100 + '%');
      picture.style.setProperty('--previous-position', (Math.max(0, level - 1) / limit) * 100 + '%');
      picture.style.setProperty('--petal-gold', .14 + .14 * Math.min(3, level + misses));
      picture.style.setProperty('--light-loss', Math.min(.36, (windowGame ? .08 * level : 0) + .12 * misses));
    }
    function ask() {
      misses = 0;
      dialog.dataset.state = 'ask';
      view(stage);
      const beat = currentBeat();
      title.textContent = windowGame ? 'The window bloom' : 'The lantern snare';
      paint.setAttribute('aria-label', windowGame ? 'A shutter admits light. A flower leans into it. A hinged mirror reflects the stone steps.' :
        'A taut black root splits into three channels below the lantern. The handle tips toward the wall.');
      caption.textContent = windowGame ? (stage ? 'Upper step' : 'Lower step') : 'Lantern caught';
      math.replaceChildren(...(windowGame ? [
        measure(beat.panes + ' × ' + beat.rays, 'panes × rays each'), measure('− ' + beat.lost, 'rays swallowed')
      ] : [measure(snare.sparks, 'sparks in the lamp'), measure('− ' + snare.drained, 'sparks drained')]));
      math.hidden = false;
      demo.hidden = false;
      if (!windowGame) picture.append(rail);
      prompt.textContent = windowGame ? 'Set the mirror to the number of rays left.' : 'Cut the root carrying the sparks left.';
      again.hidden = true;
      const choices = windowGame ? beat.stops : snare.channels;
      rail.replaceChildren(...choices.map((n, i) => {
        const b = button(String(n), () => choose(n, b));
        const where = windowGame ? 'Mirror stop' : ['Left root', 'Middle root', 'Right root'][i];
        b.setAttribute('aria-label', where + ', ' + n);
        b.append(element('small', '', windowGame ? 'mirror stop' : where.toLowerCase()));
        return b;
      }));
    }
    function choose(n, control) {
      if (dialog.dataset.state !== 'ask') return;
      const beat = currentBeat();
      if (n !== (windowGame ? beat.panes * beat.rays - beat.lost : snare.sparks - snare.drained)) {
        misses++; view(stage);
        control.classList.remove('light-miss'); void control.offsetWidth; control.classList.add('light-miss');
        prompt.textContent = windowGame ? 'The beam misses the step. Try another stop.' : 'The root pulls tighter. Try another cut.';
        return;
      }
      const next = stage + 1;
      if (!replay) {
        const save = read();
        if (progress(save) < next) {
          (save.story ??= {})[field] = windowGame ? next : true;
          if (!write(save)) { prompt.textContent = 'Couldn’t save. Tap your answer again.'; return; }
        }
      }
      stage = next;
      result(true);
    }
    function result(moved) {
      misses = 0; view(stage);
      dialog.dataset.state = moved ? 'release' : 'rest';
      title.textContent = windowGame ? 'The window bloom' : 'The lantern snare';
      const destination = stage === 1 ? 'lower' : 'upper';
      caption.textContent = windowGame ? destination + ' step lit' : 'Middle root severed';
      paint.setAttribute('aria-label', windowGame ? 'A blade of light crosses the mirror and reaches the ' + destination + ' stone step.' :
        'The middle cord has parted. The lantern has lifted clear of the two cut ends.');
      prompt.textContent = windowGame ? 'The ' + destination + ' step catches the light.' : 'The cut ends fall apart. Your lantern lifts.';
      math.hidden = true;
      demo.hidden = true;
      dialog.insertBefore(rail,footer);
      rail.replaceChildren();
      if (stage < limit) rail.append(button('Light the upper step', ask));
      again.hidden = stage < limit;
      title.focus({preventScroll:true});
    }
    if (stage === limit) result(false); else ask();
    dialog.showModal();
    title.focus({preventScroll:true});
  }
  window.WillowmereLightEncounters = {open};
})();
