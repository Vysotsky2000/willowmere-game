/* Optional side paths. Roll once on approach, and fight only on contact with a visible creature. */
(() => {
  'use strict';
  const spots = [
    { id: 'briar-husk', x: 317, y: 930, width: 112 },
    { id: 'seedglass-spider', x: 716, y: 1080, width: 125 },
  ];
  const states = spots.map(() => ({ near: false, missed: false, awake: false }));
  const images = spots.map((spot) => {
    const img = new Image();
    img.src = './art/' + spot.id + '.svg';
    return img;
  });
  const restKey = 'willowmere-garden-rest:' + window.WillowmereProfiles.saveKey();
  let walked = 0,
    threshold = 120;
  try {
    if (sessionStorage.getItem(restKey)) threshold = 340;
  } catch {}
  function rest() {
    try {
      sessionStorage.setItem(restKey, '1');
    } catch {}
  }

  function step(hero, distance) {
    if (distance <= 0) return null;
    walked += distance;
    if (walked < threshold) return null;
    if (threshold === 340) {
      threshold = 120;
      try {
        sessionStorage.removeItem(restKey);
      } catch {}
    }
    for (const [i, spot] of spots.entries()) {
      const s = states[i],
        d = Math.hypot(hero.x - spot.x, hero.y - spot.y);
      if (d > 185) {
        s.near = false;
        s.awake = false;
        continue;
      }
      if (d < 155 && !s.near) {
        s.near = true;
        s.awake = d > 65 && (s.missed || Math.random() < 0.67);
        s.missed = !s.awake;
      }
      if (s.awake && d < 39 && images[i].naturalWidth) return spot.id;
    }
    return null;
  }
  function draw(g, hero, behind) {
    spots.forEach((s, i) => {
      const im = images[i];
      if (!states[i].awake || !im.naturalWidth || s.y <= hero.y !== behind) return;
      const h = (s.width * im.naturalHeight) / im.naturalWidth;
      g.drawImage(im, s.x - s.width / 2, s.y - h, s.width, h);
    });
  }
  window.WillowmereGardenEncounters = { step, draw, rest };
})();
