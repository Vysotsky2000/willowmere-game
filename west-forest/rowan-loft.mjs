import {beam, ladder, stand, incoming} from './rowan-flight.mjs?v=loft1';

// The atlas contains isolated, transparent pieces. The ladder ends against
// the stall boards, above the first walkable pixel of the aisle.
const pieces = {
  ladder: [0, 0, 100, 360], joist: [100, 0, 440, 116],
  hay: [100, 116, 220, 120], lantern: [100, 236, 100, 124],
  dung: [200, 236, 140, 106]
};
function part(ctx, img, name, x, y, w, h) {
  if (!img) return;
  const crop = pieces[name];
  h ??= w * crop[3] / crop[2];
  ctx.drawImage(img, ...crop, x-w/2, y-h/2, w, h);
}
function light(ctx, x, y, radius, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(246,152,49,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = glow;
  ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
  ctx.restore();
}
function shade(ctx, x, y, size, alpha = .66) {
  window.WillowmereAppearance.floorContact(ctx, x, y, size, .24, alpha);
}
export function drawLoft(ctx, atlas, now, reduced) {
  if (!atlas) return;
  ctx.save();
  ctx.filter = 'brightness(.72) saturate(.78)';
  part(ctx,atlas,'joist',581,beam.y+19,200,45);
  part(ctx,atlas,'ladder',ladder.x,148,32,119);
  ctx.filter = 'none';
  // The lantern makes the upper ledge and the running boy readable even
  // when the hero's torch is well below him.
  const glow = 79 + (reduced ? 0 : Math.sin(now / 347) * 2);
  light(ctx,573,90,glow,'rgba(245,161,58,.20)');
  light(ctx,616,96,39,'rgba(255,161,38,.42)');
  part(ctx,atlas,'lantern',616,96,19,32);
  part(ctx,atlas,'hay',650,103,36,17);
  part(ctx,atlas,'hay',662,94,31,17);
  ctx.restore();
}

export function drawRowan(ctx, images, phase, boy, now, reduced) {
  const {x, y, frame = -1, flip} = boy;
  ctx.save();
  ctx.translate(x,y);
  if (phase === 'hidden') {
    shade(ctx,0,-1,35);
    const hay = images.rowanProps;
    if (hay) {
      const rustle = reduced ? 0 : Math.pow(Math.max(0, Math.sin(now/470)), 12);
      ctx.rotate(-.09);
      part(ctx,hay,'hay',0,-13,63,32);
      ctx.rotate(.21 + .09 * rustle);
      part(ctx,hay,'hay',-3,-26-2*rustle,55,26);
      light(ctx,-6,-16,31,'rgba(255,179,75,.23)');
    }
  } else if (frame < 0 && images.rowan) {
    shade(ctx,0,-1,25);
    light(ctx,14,-9,49,'rgba(255,180,82,.38)');
    const w = 55 * images.rowan.naturalWidth / images.rowan.naturalHeight;
    ctx.drawImage(images.rowan,-w*.49,-55,w,55);
  } else if (images.rowanRun) {
    const atlas = images.rowanRun;
    if (frame < 4 || frame >= 8) shade(ctx,0,0,19);
    if (flip) ctx.scale(-1,1);
    light(ctx,0,-32,40,'rgba(248,184,95,.14)');
    const tile = atlas.naturalWidth / 4;
    const h = frame < 4 ? 59 : 58;
    ctx.drawImage(atlas, frame % 4 * tile, Math.floor(frame/4) * tile, tile, tile,
      -h/2, -h+2, h, h);
  }
  ctx.restore();
}

function bundle(ctx, atlas, kind, shot) {
  const {x,y,size,angle} = shot;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (kind === 'dung') {
    light(ctx,0,0,size*.65,'rgba(255,219,137,.40)');
    part(ctx,atlas,kind,0,0,size*.76);
  } else part(ctx,atlas,kind,0,0,size*1.16);
  ctx.restore();
}
function straw(ctx, x, y, progress, reduced, kind, burst) {
  if (reduced) return;
  ctx.save();
  for (let i = 0; i < (burst ? 23 : 8); i++) {
    const t = burst ? progress : (progress * 6 + i * .371) % 1;
    const spread = burst ? (17 + (i % 6) * 8) * t : t * 14;
    ctx.globalAlpha = (1-t) * .94;
    ctx.save();
    ctx.translate(x + Math.cos(i*2.4) * spread - (burst ? 0 : t * 10),
      y + Math.sin(i*2.4) * spread + (burst ? 41*t*t-18*t : -t * 32));
    ctx.rotate(i + t*5);
    ctx.fillStyle = kind === 'hay' ? (i % 2 ? '#ffd674' : '#c99442') : '#d4bb77';
    ctx.fillRect(0,0,kind === 'hay' ? 3 + i % 6 : 1.8, .9);
    ctx.restore();
  }
  ctx.restore();
}

export function drawThrow(ctx, images, action) {
  const {game, reduced, boy} = action;
  const {phase, time, kind, guard, progress} = game;
  const atlas = images.rowanProps;
  if (!['aim','fall','bounce','land'].includes(phase)) return;
  const hit = incoming(1,reduced);
  if (guard) {
    const lift = guard * (2-guard);
    const strike = phase === 'bounce' && !reduced ? Math.sin(Math.min(time/.22,1)*Math.PI) : 0;
    const x = stand.x - 11 - 6 * lift + 3 * strike, y = stand.y - 19 - 24 * lift + strike * 3;
    ctx.save();
    ctx.translate(x,y);
    light(ctx,0,0,42,'rgba(157,228,255,.50)');
    ctx.rotate(-.24 + .13*strike);
    ctx.scale(.87,1);
    const d = 28 + 19 * lift;
    ctx.drawImage(images.rowanShield, -d/2, -d/2, d, d);
    ctx.restore();
  }
  if (phase === 'aim') {
    const hand = boy.frame === 8 ? [13,-32] : boy.frame === 9 ? [-16,-52] : [29,-39];
    bundle(ctx,atlas,kind,{x:beam.x+hand[0],y:beam.y+hand[1],size:22,angle:-.32});
  }
  if (phase === 'fall') {
    const shot = incoming(progress,reduced);
    // Its shadow closes up and darkens as it reaches the hero.
    shade(ctx,shot.x - 25*(1-progress),stand.y - 48*(1-progress), 26 - 10*progress, .48 + .5*progress);
    straw(ctx,shot.x,shot.y,progress,reduced,kind,false);
    bundle(ctx,atlas,kind,shot);
  }
  if (phase === 'bounce') {
    const t = Math.min(1,time/.83);
    light(ctx,hit.x,hit.y+5,47,'rgba(255,224,123,' + (.68*(1-t)) + ')');
    ctx.save();
    ctx.globalAlpha = Math.max(0,1-1.3*t);
    ctx.strokeStyle = '#ffefb6';ctx.lineWidth = 1.7;
    ctx.beginPath();ctx.arc(hit.x,hit.y+5,12+ (reduced ? 5 : 26*t),0,Math.PI*2);ctx.stroke();
    ctx.restore();
    straw(ctx,hit.x,hit.y,t,reduced,kind,true);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1-t)*4);
    bundle(ctx,atlas,kind,{...hit,x:hit.x-(reduced?33:94)*t,
      y:hit.y+42*t-(reduced?85:231)*t*(1-t),angle:hit.angle-(reduced?0:6*t)});
    ctx.restore();
  }
  if (phase === 'land') {
    const t = Math.min(1,time/.31);
    const y = hit.y + 54*t, x = hit.x - 16*t;
    shade(ctx,x,stand.y-1,23);
    bundle(ctx,atlas,kind,{x,y,size:37,angle:-.14});
    if (t===1) straw(ctx,x,y,(time-.31)/.45,reduced,kind,true);
  }
}

// Use only the existing room bus. Mute, volume and visibility are handled
// by WillowmereBattleMusic, including when the browser suspends audio.
export function loftSound(name) {
  globalThis.WillowmereBattleMusic?.effect((audio, bus) => {
    const now = audio.currentTime;
    function tone(from, to, seconds, level, delay=0, type='sine') {
      const t = now + delay, wave = audio.createOscillator(), gain = audio.createGain();
      wave.type = type;
      wave.frequency.setValueAtTime(from,t);
      wave.frequency.exponentialRampToValueAtTime(to,t+seconds);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(level,t+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,t+seconds);
      wave.connect(gain).connect(bus);
      wave.start(t);
      wave.stop(t+seconds+.02);
    }
    if (name === 'dung' || name === 'plop') {
      tone(290,74,.28,.32,0,'triangle');
      tone(163,87,.17,.23,.17);
    } else if (name === 'hay' || name === 'puff') {
      const buffer = audio.createBuffer(1,Math.ceil(audio.sampleRate*.28),audio.sampleRate);
      const noise = buffer.getChannelData(0);
      for (let i=0; i<noise.length; i++) noise[i] = (Math.random()-.5) * .16 * (1-i/noise.length);
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter();
      src.buffer=buffer;
      filter.type='bandpass';
      filter.frequency.setValueAtTime(name==='hay'?3200:1200,now);
      filter.frequency.exponentialRampToValueAtTime(560,now+.26);
      src.connect(filter).connect(bus);
      src.start();
    } else if (name === 'raise') tone(392,784,.27,.14);
    else if (name === 'block') {
      tone(149,93,.19,.30,0,'triangle');
      tone(1175,1032,.41,.13,.02);
      tone(1568,1568,.38,.08,.075);
    } else if (name === 'step') tone(178,77,.1,.17,0,'triangle');
    else if (name === 'tap') tone(207,171,.11,.1);
  });
}
