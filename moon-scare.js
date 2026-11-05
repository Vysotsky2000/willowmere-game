/* An original, skippable Moon Shade apparition shared by the painted interiors.
   Visual and physical intensity are deliberately independent of combat difficulty. */
(()=>{'use strict';
 const preference='willowmere-moon-scare-intensity-v1';
 const allowed=new Set(['full','soft','off']);
 const image='/assets/moon-shade-hollow-choir-v1.webp';
 let playing=false;
 function getMode(){try{const saved=localStorage.getItem(preference);return allowed.has(saved)?saved:'full';}catch(e){return 'full';}}
 function setMode(value){if(!allowed.has(value))return false;try{localStorage.setItem(preference,value);}catch(e){}return true;}
 function reduced(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
 function armAudio(){
  try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return null;
   const ctx=new Ctx();ctx.resume().catch(()=>{});return ctx;
  }catch(e){return null;}
 }
 function sound(soft,ctx){
  try{
   if(!ctx)return;
   const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-19;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.2;
   const out=ctx.createGain();out.gain.value=soft?.055:.15;out.connect(limiter);limiter.connect(ctx.destination);
   const start=ctx.currentTime+.01;
   for(const [shape,from,to,volume,duration] of [['sine',83,39,.9,.8],['sawtooth',280,72,.20,.46]]){
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=shape;
    osc.frequency.setValueAtTime(from,start);osc.frequency.exponentialRampToValueAtTime(to,start+duration);
    gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(Math.max(.003,volume),start+.035);
    gain.gain.exponentialRampToValueAtTime(.001,start+duration);osc.connect(gain);gain.connect(out);osc.start(start);osc.stop(start+duration+.025);
   }
   const length=Math.floor(ctx.sampleRate*.7),buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(.8-i/length*.6);
   const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),noiseGain=ctx.createGain();noise.buffer=buffer;filter.type='lowpass';filter.frequency.value=560;
   noiseGain.gain.setValueAtTime(.001,start);noiseGain.gain.linearRampToValueAtTime(.2,start+.025);noiseGain.gain.exponentialRampToValueAtTime(.001,start+.65);
   noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(out);noise.start(start);noise.stop(start+.68);
  }catch(e){/* Browsers without audio permission still show the scare. */}
 }
 function play(options={}){
  const mode=getMode();if(mode==='off'||playing)return Promise.resolve(false);
  playing=true;
  const apparition=options.image||image;
  const gentle=mode==='soft'||reduced();
  // Arm while the Investigate/Preview click still has user activation. Mobile
  // browsers otherwise refuse to play a stinger after the suspense delay.
  const audioContext=armAudio();
  // Load once in advance; it also improves first-encounter responsiveness.
  const preload=new Image();preload.src=apparition;
  const root=document.createElement('div');root.className='wm-scare'+(gentle?' wm-scare-gentle':'');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','A Moon Shade emerges');
  const omen=document.createElement('div');omen.className='wm-scare-omen';omen.textContent=options.omen||'The room falls silent.';
  const portrait=document.createElement('img');portrait.className='wm-scare-portrait';portrait.src=apparition;portrait.alt=options.alt||'A moon-pale creature, its face hollowed into several silent screams';
  const glare=document.createElement('div');glare.className='wm-scare-glare';
  const skip=document.createElement('button');skip.className='wm-scare-skip';skip.textContent='Skip scare';
  root.append(omen,portrait,glare,skip);document.body.append(root);
  return new Promise(resolve=>{
   let strikeTimer=null,endTimer=null,removeTimer=null,ended=false;
   const finish=()=>{if(ended)return;ended=true;clearTimeout(strikeTimer);clearTimeout(endTimer);clearTimeout(removeTimer);document.removeEventListener('keydown',onKey);root.classList.add('is-ending');
    if(audioContext)setTimeout(()=>audioContext.close().catch(()=>{}),950);
    removeTimer=setTimeout(()=>{root.remove();playing=false;resolve(true);},gentle?150:280);};
   const onKey=e=>{if(e.key==='Escape'){e.preventDefault();finish();}};
   document.addEventListener('keydown',onKey);skip.onclick=finish;
   strikeTimer=setTimeout(()=>{if(ended)return;root.classList.add('is-strike');sound(gentle,audioContext);endTimer=setTimeout(finish,gentle?1170:1540);},gentle?450:820);
  });
 }
 window.WillowmereMoonScare={getMode,setMode,play,image};
})();
