/* The shared battle renderer supplies the hero's feet and the attacker's position. */
(() => {
  'use strict';
  function coils(c, x, y, enemyX, width, animation, time, quiet) {
    if (['victory', 'defeat', 'enemy-hit', 'attack'].includes(animation)) return;
    const breath = quiet ? 0 : Math.sin(time / 460),
      tight = animation === 'enemy-attack' || animation === 'shield-ready';
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let i = 0; i < 2; i++) {
      const boot = x + width * (i * 0.15 - 0.07),
        ankle = y - width * (0.09 + i * 0.006),
        turn = tight ? 0.78 : 1;
      const points = [];
      for (let j = 0; j <= 60; j++) {
        const t = j / 60,
          arc = t * Math.PI * (2.5 + i * 0.3),
          reach = (enemyX - boot) * Math.pow(1 - t, 4.6);
        points.push([
          boot + reach + Math.sin(arc) * width * 0.25 * turn * Math.sqrt(t),
          ankle -
            width * 0.12 * Math.cos(arc) * t +
            width * 0.1 * Math.sin(t * 9 + i) +
            width * 0.009 * breath * Math.sin(t * 6),
        ]);
      }
      for (let j = 1; j < points.length; j++) {
        const [px, py] = points[j - 1],
          [xx, yy] = points[j],
          t = j / 60,
          thickness = width * (0.036 * (1 - t) + 0.004);
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(xx, yy);
        c.lineWidth = thickness;
        c.strokeStyle = '#382a19';
        c.stroke();
        c.beginPath();
        c.moveTo(px, py - thickness * 0.16);
        c.lineTo(xx, yy - thickness * 0.16);
        c.lineWidth = thickness * 0.42;
        c.strokeStyle = j % 6 < 3 ? '#947049' : '#866139';
        c.stroke();
        if (j % 8 === 3) {
          c.beginPath();
          c.moveTo(px, py);
          c.quadraticCurveTo(
            px - width * 0.013,
            py - width * 0.025,
            px + width * 0.024,
            py - width * 0.055,
          );
          c.lineTo(xx + width * 0.015, yy);
          c.fillStyle = '#775231';
          c.fill();
        }
      }
    }
    c.restore();
  }
  function pods(battle, rows, cols) {
    let web = battle.querySelector('.pod-web');
    if (!web) {
      web = document.createElement('figure');
      web.className = 'pod-web';
      battle.prepend(web);
    }
    web.classList.remove('web-broken');
    web.setAttribute('aria-label', rows + ' rows of ' + cols + ' glowing seed pods');
    const threads = [],
      seeds = [];
    const x = (col, row) => 29 + (col * 178) / (cols - 1) + Math.sin(row * 0.55 + col) * 1.6;
    const y = (col, row) => 19 + (row * 73) / (rows - 1) + 3 * Math.sin((col / (cols - 1)) * Math.PI);
    for (let col = 0; col < cols; col++) {
      let silk = 'M' + (x(col, 0) + (col - cols / 2) * 2) + ' 0';
      for (let row = 0; row < rows; row++) {
        const px = x(col, row).toFixed(1),
          py = y(col, row).toFixed(1);
        silk += ' L' + px + ' ' + py;
        seeds.push('<use href="#glass-seed" x="' + px + '" y="' + py + '"/>');
      }
      threads.push(silk + ' Q' + x(col, rows) + ' 111 ' + (220 - (cols - col) * 4) + ' 128');
    }
    for (let row = 0; row < rows; row++) {
      let silk = 'M4 ' + (y(0, row) - 4);
      for (let col = 0; col < cols; col++) silk += ' L' + x(col, row) + ' ' + y(col, row);
      threads.push(silk + ' L228 ' + (y(cols - 1, row) - 4));
    }
    web.innerHTML =
      '<figcaption><b>' +
      rows +
      ' rows</b><span>' +
      cols +
      ' per row</span></figcaption><svg viewBox="0 0 232 129" aria-hidden="true"><defs><radialGradient id="garden-pod" cx="33%" cy="30%"><stop stop-color="#ffeb9c"/><stop offset=".44" stop-color="#badca1"/><stop offset="1" stop-color="#4c8f89"/></radialGradient><g id="glass-seed"><path d="M0 -3.1Q4.7 -1.5 2.4 2.8Q0 6.4 -1.5 4Q-4 0 0 -3.1Z" fill="url(#garden-pod)" stroke="#d7d99b" stroke-width=".45"/><path d="M-.8 -.9l-.2 1.7" stroke="#fff8c6" stroke-width=".75"/></g></defs><path fill="none" stroke="#cfd9be" opacity=".66" stroke-width=".65" d="' +
      threads.join(' ') +
      '"/><g class="silk-seeds">' +
      seeds.join('') +
      '</g></svg>';
  }
  window.WillowmereGardenBattleArt = { coils, pods };
})();
