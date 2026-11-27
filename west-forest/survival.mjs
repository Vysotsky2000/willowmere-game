const otherTables = [[8, 6], [7, 9], [8, 8], [6, 7], [9, 8]];
const attempts = new Map();

export function showSurvival(passage, save, {show, panel, illustrate, resolve}) {
  const count = attempts.get(passage.id) || 0;
  attempts.set(passage.id, count + 1);
  const [a, b] = count ? otherTables[(count - 1) % otherTables.length] : passage.factors;
  const product = a * b, options = [product - a, product, product + b];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  show('<div class="brush-card"><canvas class="brush-view" width="440" height="176" role="img"></canvas>' +
    '<h2>Survival check</h2><p class="brush-line">' + passage.words + '</p>' +
    '<div class="brush-question"><strong>' + a + ' × ' + b + '</strong><div class="brush-answers">' +
    options.map(n => '<button type="button" data-product="' + n + '">' + n + '</button>').join('') +
    '</div><p class="brush-hint" role="status"></p></div></div>');
  const picture = panel.querySelector('.brush-view');
  picture.setAttribute('aria-label', passage.words);
  illustrate(picture);
  panel.querySelector('[data-product]').focus();
  const start = performance.now();
  let misses = 0;
  panel.onclick = event => {
    const button = event.target.closest('[data-product]');
    if (!button) return;
    if (Number(button.dataset.product) !== product) {
      misses++;
      button.disabled = true;
      panel.querySelector('.brush-hint').textContent = 'Try another answer.';
      return;
    }
    panel.onclick = null;
    const wisdom = Number(save?.stats?.WIS ?? 10);
    const rank = Number(save?.skills?.Survival ?? 0);
    const skill = (Number.isFinite(wisdom) ? Math.floor((wisdom - 10) / 2) : 0) +
      (Number.isFinite(rank) ? Math.floor(rank) : 0);
    const result = window.WillowmereSkillChallenge.quickRoll(misses, (performance.now() - start) / 1000, skill, 11);
    const saved = resolve(result.success);
    const message = result.success ? (saved ? passage.passed : 'The path could not be saved. Step back and try again.') : passage.failed;
    const question = panel.querySelector('.brush-question');
    question.innerHTML = '<div class="brush-roll"><img class="brush-die" src="/assets/carved-d20-roll.gif" alt="Rolling a d20">' +
      '<strong role="status"></strong></div><details><summary>Roll details</summary><p></p></details>';
    const details = question.querySelector('details');
    details.hidden = true;
    details.querySelector('p').textContent = 'Die ' + result.roll + ' · Survival ' + skill +
      ' · Math +' + result.mathBonus + ' = ' + result.total + ' / DC 11';
    const settle = () => {
      if (!details.closest('dialog[open]')) return;
      const die = question.querySelector('img');
      die.src = '/assets/carved-d20-still.webp';
      die.alt = '';
      question.querySelector('strong').textContent = message;
      details.hidden = false;
      if (result.success && saved) document.getElementById('leave').textContent = passage.action;
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) settle();
    else setTimeout(settle, 900);
  };
}
