/* The listening bell stops the chase. The same painted hero casts all three reflections. */
(() => {
  'use strict';
  const base = '/alchemist-workshop/';
  const panes = [[141,99,89,162], [249,98,94,163], [364,99,83,164]];
  const art = {};
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sceneWidth = 720, sceneHeight = 480;
  let current = null;

  function loadArt(id, src) {
    if (!art[id]) {
      art[id] = new Image();
      art[id].src = src;
    }
    return art[id];
  }
  function ready(image) { return image?.complete && image.naturalWidth > 0; }
  function ring() {
    window.WillowmereBattleMusic?.effect?.((ctx, output) => {
      const at = ctx.currentTime;
      [422, 725, 1036].forEach((hz, i) => {
        const tone = ctx.createOscillator(), gain = ctx.createGain();
        tone.frequency.value = hz;
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(.045 / (i + 1), at + .012);
        gain.gain.exponentialRampToValueAtTime(.0001, at + .75);
        tone.connect(gain); gain.connect(output); tone.start(at); tone.stop(at + .76);
      });
    });
  }
  function close() {
    if (!current) return;
    cancelAnimationFrame(current.raf);
    current.dialog.close();
    current.dialog.remove();
    current = null;
  }
  function create(callbacks) {
    close();
    const dialog = document.createElement('dialog');
    dialog.id = 'chase-reveal';
    dialog.setAttribute('aria-label', 'The alchemist’s refuge');
    const stage = document.createElement('div'); stage.className = 'cr-stage';
    const canvas = document.createElement('canvas');
    canvas.width = sceneWidth; canvas.height = sceneHeight;
    canvas.setAttribute('role','img');
    const speech = document.createElement('p'); speech.className = 'cr-speech'; speech.setAttribute('aria-live','polite');
    const footer = document.createElement('div'); footer.className = 'cr-footer';
    const line = document.createElement('p'); line.className = 'cr-line'; line.setAttribute('role','status');
    const controls = document.createElement('div'); controls.className = 'cr-actions';
    stage.append(canvas, speech); footer.append(line, controls); dialog.append(stage, footer);
    document.body.append(dialog); dialog.showModal();
    const c = {dialog, stage, canvas, speech, line, controls, callbacks, elapsed:0, visualTime:0, last:0,
      position:0, reflected:[0,0,0], raf:0, drag:null, moved:0, offered:false};
    current = c;
    dialog.addEventListener('cancel', e => {
      e.preventDefault();
      if (dialog.dataset.beat === 'sketch') finishSketch(c, callbacks.onExplore);
      else close();
    });
    return c;
  }
  function button(c, text, action, secondary=false) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    if (secondary) b.className = 'cr-secondary';
    b.addEventListener('click', action); c.controls.append(b);
    return b;
  }
  function beat(c, name, line='', words='') {
    c.dialog.dataset.beat = name; c.elapsed = 0;
    c.line.textContent = line; c.line.hidden = !line;
    c.speech.textContent = words; c.speech.hidden = !words;
    c.controls.replaceChildren();
  }
  function finishSketch(c, action) {
    if (action?.() === false) {
      c.line.textContent='Couldn’t save. Try again.';
      return;
    }
    if (current === c) close();
  }
  function sketch(c, opts) {
    cancelAnimationFrame(c.raf);
    beat(c, 'sketch', 'Garrick’s Cottage');
    c.dialog.setAttribute('aria-label','The garden survey sketch');
    const paper = new Image(); paper.src = base + 'chase-survey-cottage.svg';
    paper.alt = 'The alchemist’s survey sketch. His finger points to the flower-lined door of Garrick’s riverside cottage.';
    c.stage.replaceChildren(paper);
    if(opts.actionLabel!=='Finish replay'){
      const clue=document.createElement('figure');
      clue.className='cr-dead-lamp';
      const lamp=new Image();lamp.src='/garden-roots/art/workshop-dead-lamp.svg';
      lamp.alt='A cold wick behind cloudy glass. Forked black roots run out of the mortar under the lamp.';
      const caption=document.createElement('figcaption');
      caption.textContent='I followed this root from my dead lamp to Garrick’s garden wall.';
      clue.append(lamp,caption);c.stage.append(clue);
    }
    button(c, opts.actionLabel || 'Go to Garrick’s Cottage', () => finishSketch(c,opts.onAction));
    if (opts.onExplore) button(c, 'Keep exploring', () => finishSketch(c,opts.onExplore), true);
  }
  function showSketch(opts={}) { sketch(create(opts), opts); }

  function presentTorch(c) {
    beat(c, 'torch');
    c.canvas.setAttribute('aria-label','Three shadowy figures in violet panes. Move your torch to see what they do.');
    button(c, 'Move your torch', () => moveTorch(c));
  }
  function moveTorch(c) {
    if (c.dialog.dataset.beat !== 'torch') return;
    beat(c,'reflection'); c.drag = null; c.moved = c.position;
    button(c, 'Move your torch', () => {}).disabled = true;
    c.canvas.setAttribute('aria-label','The torch moves. Each shadow follows the same hand.');
  }
  function recognition(c) {
    beat(c,'recognition','','It was your torch.');
    c.canvas.setAttribute('aria-label','The alchemist lowers his last vial and looks at you.');
    button(c,'Offer your hand', () => {
      const offer=c.callbacks.onOffer;
      close();offer?.();
    });
  }
  function thanks(c) {
    c.offered=true;
    beat(c,'thanks','','You stayed. Thank you.');
    c.canvas.setAttribute('aria-label','The alchemist sets down his vial and leans towards your open hand.');
    button(c,'Take the sketch',()=>sketch(c,{actionLabel:c.callbacks.sketchActionLabel,onAction:c.callbacks.onHandoff,onExplore:c.callbacks.onExplore}));
  }
  function showThanks(callbacks={}) {
    const c=create(callbacks);
    prepareArt(c);c.position=1;c.reflected.fill(1);
    thanks(c);c.raf=requestAnimationFrame(t=>frame(c,t));
  }
  function drawHero(g, x, y, height, face, frame=1) {
    return window.WillowmereAppearance?.draw(g, {x,y,height,face,frame,row:1,fallback:art.hero,grounded:true});
  }
  function reflections(c, g) {
    const p = c.reflectionCanvas;
    if(!c.hasSilhouette) {
      const v = p.getContext('2d'); v.clearRect(0,0,p.width,p.height);
      c.hasSilhouette = drawHero(v,77,158,162,'right');
      v.save(); v.globalCompositeOperation='source-atop'; v.fillStyle='rgba(116,89,143,.62)';
      v.fillRect(0,0,p.width,p.height); v.restore();
    }
    for (let i=0; i<panes.length; ++i) {
      const [x,y,w,h]=panes[i], tall=122+i*10;
      const offset=(i===1?-1:1)*(c.reflected[i]-.45)*40;
      const cx=x+w*(i===0?.37:i===1?.46:.49)+offset;
      const ground=y+h+9;
      g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip();
      g.translate(cx,ground); g.scale(i===1?-1:1,1);
      g.globalAlpha=[.71,.89,.67][i];
      g.drawImage(p,-tall/2,-tall,tall,tall);
      const flameX=tall*.19, flameY=-tall*.82;
      const pulse=reduced()?0:Math.sin(c.visualTime*12+i)*.04;
      const light=g.createRadialGradient(flameX,flameY,1,flameX,flameY,21);
      light.addColorStop(0,'rgba(255,230,153,.94)'); light.addColorStop(.21,'rgba(244,180,91,.58)');
      light.addColorStop(1,'rgba(227,139,79,0)');
      g.globalCompositeOperation='screen'; g.globalAlpha=.91+pulse; g.fillStyle=light;
      g.fillRect(flameX-22,flameY-22,44,44); g.restore();
    }
  }
  function draw(c) {
    const g = c.canvas.getContext('2d'), name = c.dialog.dataset.beat;
    // Accepting his hand brings the camera up to the visitor’s own eye level.
    const closer = name==='thanks' ? (reduced()?1:Math.min(1,c.elapsed/.56)) : 0;
    g.save();
    if(closer) { g.translate(-sceneWidth*.22*closer,-sceneHeight*.09*closer); g.scale(1+.26*closer,1+.26*closer); }
    const calm = name==='recognition'||name==='thanks';
    g.fillStyle='#1f181a'; g.fillRect(0,0,sceneWidth,sceneHeight);
    if(ready(art.raised)) g.drawImage(art.raised,0,0,sceneWidth,sceneHeight);
    if(calm && ready(art.lowered)) {
      g.globalAlpha=reduced()||name==='thanks'?1:Math.min(1,c.elapsed/.34);
      g.drawImage(art.lowered,0,0,sceneWidth,sceneHeight); g.globalAlpha=1;
    }
    reflections(c,g);
    const x=80+c.position*85, y=454;
    g.globalAlpha=1-closer;
    drawHero(g,x,y,258,'right', name==='reflection' && c.elapsed<.9 ? [1,2,1,0][Math.floor(c.elapsed*6)%4] : 1);
    g.globalAlpha=1;
    if(name==='bell' && ready(art.bell)) {
      const swing=reduced()?0:Math.sin(c.elapsed*19)*Math.exp(-c.elapsed*2)*.49;
      const bx=x+24, by=y-125;
      g.save(); g.translate(bx,by); g.rotate(swing); g.drawImage(art.bell,-17,-3,34,62); g.restore();
      // Expanding rings remain visible against the dark brick with the sound off.
      for(const delay of [0,.28,.56]) {
        const t=c.elapsed-delay; if(t<0||t>1) continue;
        g.save(); g.strokeStyle=`rgba(157,202,223,${(1-t)*.68})`; g.lineWidth=2;
        g.beginPath(); g.ellipse(bx,by+42,19+t*89,12+t*54,0,0,Math.PI*2); g.stroke(); g.restore();
      }
    }
    g.restore();
    if(c.offered && ready(art.hand)) {
      const t=reduced()?1:Math.min(c.elapsed/.56,1);
      g.save(); g.translate(195,581-t*87); g.scale(-1,1); g.rotate(.12); g.drawImage(art.hand,-201,-147,201,158); g.restore();
    }
  }
  function frame(c, now) {
    if(current!==c || c.dialog.dataset.beat==='sketch') return;
    c.raf=requestAnimationFrame(t=>frame(c,t));
    const dt=document.hidden?0:Math.min(.06,(now-(c.last||now))/1000); c.last=now;
    if(!ready(art.raised) || !ready(art.lowered) || !ready(art.bell)) {
      const lost = ['raised','lowered','bell'].some(id=>art[id].complete && !art[id].naturalWidth);
      if(lost && c.dialog.dataset.beat!=='unloaded') {
        beat(c,'unloaded','The picture could not load.');
        button(c,'Try again',()=>{
          for(const id of ['raised','lowered','bell']) if(!ready(art[id])) delete art[id];
          const callbacks=c.callbacks; const saved=c.offered; close();
          if(saved)showThanks(callbacks);else open(callbacks);
        });
        button(c,'Back to the room',close,true);
      }
      return;
    }
    c.elapsed+=dt; c.visualTime+=dt;
    const name=c.dialog.dataset.beat;
    if(name==='bell' && c.elapsed>=1.15) { presentTorch(c); if(c.torchQueued) moveTorch(c); }
    if(name==='reflection') {
      // The visitor's hand moves first. The panes follow a fraction of a beat later.
      const slide=Math.min(1,c.elapsed/.83);
      c.position=c.moved+(1-c.moved)*(slide*slide*(3-2*slide));
      if(c.elapsed>=1.65) recognition(c);
    }
    for(let i=0;i<3;i++) c.reflected[i]+=(c.position-c.reflected[i])*Math.min(1,dt*(8-i*1.35));
    draw(c);
  }
  function prepareArt(c) {
    loadArt('raised',base+'chase-vial-raised.svg'); loadArt('lowered',base+'chase-vial-lowered.svg');
    loadArt('bell',base+'chase-listening-bell.svg'); loadArt('hand','/tavern/mara-hand.svg');
    loadArt('hero','/assets/hero-walk-painterly-v1.webp');
    c.reflectionCanvas=document.createElement('canvas'); c.reflectionCanvas.width=164; c.reflectionCanvas.height=164;
  }
  function open(callbacks={}) {
    if(current) return;
    const c=create(callbacks); prepareArt(c);
    beat(c,'bell');
    button(c,'Move your torch', () => { c.torchQueued=true; });
    c.canvas.setAttribute('aria-label','Ilya’s blue bell rings. The alchemist holds still.');
    c.canvas.addEventListener('pointerdown', e=>{
      if(c.dialog.dataset.beat!=='torch') return;
      c.drag={id:e.pointerId,x:e.clientX}; c.canvas.setPointerCapture(e.pointerId);
    });
    c.canvas.addEventListener('pointermove', e=>{
      if(c.drag?.id!==e.pointerId) return;
      const amount=Math.abs(e.clientX-c.drag.x)/Math.max(1,c.canvas.clientWidth);
      c.position=Math.min(.68,amount*2.7);
      if(amount>.11) moveTorch(c);
    });
    c.canvas.addEventListener('pointerup', e=>{if(c.drag?.id===e.pointerId) moveTorch(c);});
    c.canvas.addEventListener('pointercancel', ()=>{c.drag=null;});
    ring(); c.raf=requestAnimationFrame(t=>frame(c,t));
  }
  window.WillowmereChaseReveal=Object.freeze({open,showThanks,showSketch,get active(){return !!current?.dialog.open;}});
})();
