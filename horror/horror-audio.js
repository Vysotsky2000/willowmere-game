/* One gesture-unlocked context. Cached noise, bounded voices, no audio timers. */
(()=>{'use strict';
function create(){
 let ctx=null,master=null,water=null,waterGain=null,buffer=null,enabled=true,waterLevel=0;
 const voices=new Set(),listener={x:0,y:0};
 try{enabled=localStorage.getItem('willowmere-ambient-audio-v1')!=='0';}catch{}
 function unlock(){
  if(!enabled)return;
  try{if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();master=ctx.createGain();master.gain.value=.22;master.connect(ctx.destination);
    buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const samples=buffer.getChannelData(0);let seed=781;for(let i=0;i<samples.length;i++){seed=(1664525*seed+1013904223)>>>0;samples[i]=(seed/4294967296*2-1)*.65;}
    water=ctx.createBufferSource();water.buffer=buffer;water.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=780;waterGain=ctx.createGain();waterGain.gain.value=0;water.connect(filter);filter.connect(waterGain);waterGain.connect(master);water.start();
   }if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
 }
 function sound(kind,x,y,strength=1){
  if(!ctx||ctx.state!=='running'||!enabled||voices.size>=5)return;
  const d=Math.hypot(x-listener.x,y-listener.y),attenuation=Math.max(0,1-d/600);if(!attenuation)return;
  const specs={step:[100,.16,.16],run:[140,.12,.19],knock:[380,.11,.16],scrape:[950,.9,.075],breath:[460,1.4,.07],cloth:[1600,.65,.055],impact:[75,.65,.23]};
  const [hz,duration,level]=specs[kind]||specs.cloth,t=ctx.currentTime;
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.();
  source.buffer=buffer;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=kind==='knock'?5:.8;
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level*attenuation*Math.min(1,strength),t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  source.connect(filter);filter.connect(gain);if(pan){pan.pan.value=Math.max(-.85,Math.min(.85,(x-listener.x)/280));gain.connect(pan);pan.connect(master);}else gain.connect(master);
  const voice={source,gain};voices.add(voice);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();pan?.disconnect();voices.delete(voice);};source.start(t);source.stop(t+duration+.04);
 }
 function tick(hero,blocked,riverSilence=0){listener.x=hero.x;listener.y=hero.y;if(!ctx)return;
  const t=ctx.currentTime;master.gain.cancelScheduledValues(t);waterGain.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(enabled&&!blocked?.22:0,t,.18);
  waterLevel=Math.max(0,1-Math.hypot(hero.x-1280,hero.y-735)/420)*.07*(1-riverSilence);
  waterGain.gain.setTargetAtTime(blocked?0:waterLevel,t,.6);
 }
 function hush(){for(const v of voices){try{v.gain.gain.setTargetAtTime(0,ctx.currentTime,.04);v.source.stop(ctx.currentTime+.15);}catch{}}}
 function hide(){hush();if(ctx)ctx.suspend().catch(()=>{});}
 function dispose(){hush();document.removeEventListener('pointerdown',unlock);document.removeEventListener('keydown',unlock);document.removeEventListener('visibilitychange',visibility);try{water?.stop();ctx?.close();}catch{}}
 function visibility(){if(document.hidden)hide();else if(enabled)unlock();}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',hide);
 return{sound,tick,hush,dispose,unlock,enabled:()=>enabled,toggle(){enabled=!enabled;try{localStorage.setItem('willowmere-ambient-audio-v1',enabled?'1':'0');}catch{}if(enabled)unlock();else hush();return enabled;},status:()=>({unlocked:!!ctx,voices:voices.size,enabled,waterLevel})};
}
window.WillowmereHorrorAudio={create};
})();
