/* Animate the visible root in the existing Blackwater culvert painting.
   Coordinates are source pixels of blackwater-row.svg (1536 × 1024). */
(function (root) {
  'use strict';
  const crop = {x:1248, y:574, w:174, h:111};
  const rootLine = [[1338,608],[1331,612],[1324,617],[1321,623],[1316,629],
    [1311,636],[1305,642],[1297,647],[1292,651],[1286,657],[1283,664],[1279,671]];
  function trace(g, progress) {
    const end = Math.min(rootLine.length-1, progress*(rootLine.length-1));
    const start = Math.max(0, end-2.7);
    const sample = t => {
      const i=Math.min(rootLine.length-2,Math.floor(t)), f=t-i;
      return rootLine[i].map((p,j)=>p+(rootLine[i+1][j]-p)*f);
    };
    g.save();
    g.lineCap='round';g.lineJoin='round';
    for (const [lineWidth,color] of [[4,'rgba(187,124,44,.34)'],[1.65,'#d7a84e'],[.66,'#fff2a3']]) {
      g.beginPath();g.moveTo(...sample(start));
      for(let k=Math.ceil(start);k<end;k++)g.lineTo(...rootLine[k]);
      g.lineTo(...sample(end));g.lineWidth=lineWidth;g.strokeStyle=color;g.stroke();
    }
    g.restore();
  }
  function open(painting, iron, reduced) {
    const canvas=document.createElement('canvas');
    canvas.width=crop.w*2;canvas.height=crop.h*2;canvas.className='pip-grate-view';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','Beneath the grate, a gold thread slips down a black root into the culvert.');
    const g=canvas.getContext('2d'),started=performance.now();
    // One opening in the chapter’s transparent iron grille, viewed up close.
    // Cache the painted bars so the pulse travels visibly behind the iron.
    const rim=document.createElement('canvas');
    rim.width=canvas.width;rim.height=canvas.height;
    let rimReady=false,previous=-1;
    function draw(now) {
      // Two runs, then hold on the submerged tip. Reduced motion uses three still poses.
      const elapsed=Math.max(0,now-started);
      const t=reduced?Math.min(1,.22+.39*Math.floor(elapsed/700)):
        elapsed>=3500?1:Math.min(1,((elapsed%1750)+65)/1450);
      if(!rimReady&&iron.naturalWidth){
        const edge=rim.getContext('2d');
        edge.filter='brightness(.65)';
        edge.drawImage(iron,249,100,123,35,0,0,rim.width,rim.height);
        rimReady=true;previous=-1;
      }
      if(t===previous)return;
      previous=t;
      g.setTransform(2,0,0,2,-crop.x*2,-crop.y*2);
      g.drawImage(painting,crop.x,crop.y,crop.w,crop.h,crop.x,crop.y,crop.w,crop.h);
      trace(g,t);
      if(rimReady){
        g.setTransform(1,0,0,1,0,0);
        g.drawImage(rim,0,0);
      }
    }
    draw(started);
    return {canvas,draw};
  }
  function growl(){
    const Audio=root.AudioContext||root.webkitAudioContext;
    try {
      if(!Audio||!navigator.userActivation?.hasBeenActive||
        localStorage.getItem('willowmere-ambient-audio-v1')==='0'||
        localStorage.getItem('willowmere-overworld-music-enabled-v1')==='0')return;
      const audio=new Audio(),now=audio.currentTime;
      const voice=audio.createOscillator(),filter=audio.createBiquadFilter(),gain=audio.createGain();
      voice.type='sawtooth';voice.frequency.setValueAtTime(67,now);voice.frequency.linearRampToValueAtTime(46,now+.34);
      filter.type='lowpass';filter.frequency.value=240;
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.045,now+.09);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.35);
      voice.connect(filter);filter.connect(gain);gain.connect(audio.destination);
      voice.onended=()=>audio.close().catch(()=>{});
      voice.start();voice.stop(now+.36);audio.resume().catch(()=>audio.close().catch(()=>{}));
    } catch {/* His planted stance and visible growl also work in silence. */}
  }
  root.WillowmerePipGrate={open,growl};
})(window);
