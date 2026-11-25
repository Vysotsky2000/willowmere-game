/* Original procedural dark-fantasy battle score. No network files, autoplay
   assumptions or additional animation loops; audio starts on a user gesture. */
(()=>{'use strict';
  // Battle music is independent of the quiet exploration score. Muting the
  // village must not silently disable the combat soundtrack on a new page.
  const preferenceKey='willowmere-battle-music-enabled-v2';
  let enabled=true;
  try{enabled=localStorage.getItem(preferenceKey)!=='0';}catch{}
  let context=null,master=null,echo=null,echoInput=null,echoFeedback=null;
  let battle='',step=0,nextTime=0,clock=null,button=null,unlocked=false;
  const noteHz=midi=>440*Math.pow(2,(midi-69)/12);
  const quiet=()=>document.hidden||!battle||!enabled;

  function interfaceButton(){
    if(button||!document.body)return;
    button=document.createElement('button');button.id='battle-music-button';button.type='button';
    button.setAttribute('aria-label','Toggle battle music');
    button.style.cssText='position:fixed;z-index:28;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);min-height:44px;padding:9px 13px;border-radius:9px;border:1px solid #d2ad72;background:#18272df2;color:#f4ddb7;font:650 13px system-ui,sans-serif;box-shadow:0 3px 15px #000a;touch-action:manipulation;';
    button.onclick=()=>{
      if(enabled&&!unlocked){void resume();return;}
      enabled=!enabled;
      try{localStorage.setItem(preferenceKey,enabled?'1':'0');}catch{}
      if(enabled)void resume();else if(master&&context)master.gain.setTargetAtTime(0,context.currentTime,.06);
      updateButton();
    };
    document.body.append(button);updateButton();
  }
  function updateButton(){
    if(!button)return;
    button.hidden=!battle;
    button.textContent=!enabled?'♫ Battle Off':!unlocked?'♫ Tap to hear battle music':
      (battle==='duke'?'♫ Duke Gnaw Music On':battle==='shades'?'♫ Moon Shades Music On':'♫ Battle Music On');
    button.setAttribute('aria-pressed',String(enabled&&unlocked));
  }
  function setup(){
    if(context)return;
    const Engine=window.AudioContext||window.webkitAudioContext;if(!Engine)return;
    context=new Engine();
    const compressor=context.createDynamicsCompressor();compressor.threshold.value=-17;
    compressor.knee.value=12;compressor.ratio.value=2.5;compressor.attack.value=.006;compressor.release.value=.23;
    compressor.connect(context.destination);
    master=context.createGain();master.gain.value=0;master.connect(compressor);
    // A short dark echo makes the string and bell figures blend into a score,
    // without washing over the sounds of a sword strike or correct answer.
    echo=context.createDelay(.7);echo.delayTime.value=.28;
    echoFeedback=context.createGain();echoFeedback.gain.value=.14;
    const echoTone=context.createBiquadFilter();echoTone.type='lowpass';echoTone.frequency.value=1200;
    echo.connect(echoTone);echoTone.connect(echoFeedback);echoFeedback.connect(echo);
    echoInput=context.createGain();echoInput.gain.value=.18;
    echoInput.connect(echo);echo.connect(master);
  }
  function voice(midi,when,duration,volume,kind='strings'){
    if(!context)return;
    const env=context.createGain();env.gain.setValueAtTime(.0001,when);
    const attack=kind==='pluck'?.008:kind==='bell'?.012:kind==='drone'?.22:kind==='reed'?.035:.055;
    env.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),when+attack);
    env.gain.setTargetAtTime(.0001,when+Math.max(attack+.02,duration*.6),
      kind==='drone'?.27:kind==='pluck'?.052:.12);
    const low=context.createBiquadFilter();low.type='lowpass';
    low.frequency.value=kind==='bell'?2500:kind==='drone'?700:kind==='pluck'?1950:kind==='reed'?1550:1050;
    low.Q.value=kind==='bell'?.9:.42;
    low.connect(env);env.connect(master);
    if(kind!=='drone')env.connect(echoInput);
    for(let i=0;i<(kind==='bell'||kind==='pluck'||kind==='reed'?1:2);i++){
      const osc=context.createOscillator();osc.type=kind==='bell'?'sine':kind==='pluck'?'triangle':kind==='reed'?'square':i?'triangle':'sawtooth';
      osc.frequency.setValueAtTime(noteHz(midi)*(kind==='bell'&&i===0?1:1),when);
      osc.detune.value=i?6:0;osc.connect(low);osc.start(when);osc.stop(when+duration+.75);
    }
  }
  function strike(when,hard=false){
    if(!context)return;
    const osc=context.createOscillator(),env=context.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(hard?115:80,when);
    osc.frequency.exponentialRampToValueAtTime(hard?39:46,when+.16);
    env.gain.setValueAtTime(hard?.35:.22,when);
    env.gain.exponentialRampToValueAtTime(.001,when+.30);
    osc.connect(env);env.connect(master);osc.start(when);osc.stop(when+.32);
  }
  function hiss(when){
    if(!context)return;
    const count=Math.floor(context.sampleRate*.16),data=context.createBuffer(1,count,context.sampleRate);
    const samples=data.getChannelData(0);for(let i=0;i<count;i++)samples[i]=(Math.random()*2-1)*Math.exp(-i/count*7);
    const src=context.createBufferSource();src.buffer=data;
    const high=context.createBiquadFilter();high.type='highpass';high.frequency.value=950;
    const gain=context.createGain();gain.gain.value=.085;
    src.connect(high);high.connect(gain);gain.connect(master);src.start(when);
  }
  const ordinary={tempo:104,roots:[38,38,34,36],line:[50,53,57,53,50,55,57,55,48,53,57,60,48,55,57,53]};
  const moon={tempo:93,roots:[38,39,34,36],line:[74,69,66,69,72,67,63,67,70,65,62,65,69,63,60,63]};
  // The Crooked Crown: a lopsided 6/8 cellar march. The opening
  // D–Eb–A figure comes back after a climbing, more frantic middle.
  // A raised C# in the final bar turns the loop back into D.
  const duke={tempo:108,roots:[38,38,39,33,34,38,39,33],line:[
    [62,63,69,0,65,63],[62,0,57,62,0,60],
    [63,65,70,0,67,65],[64,0,61,58,57,0],
    [70,69,65,74,0,72],[69,65,63,62,0,57],
    [63,67,70,75,74,70],[69,0,64,61,58,61],
  ]};
  const score=()=>battle==='duke'?duke:battle==='shades'?moon:ordinary;
  const pulse=()=>60/score().tempo/(battle==='duke'?3:2);
  function scheduleDuke(n,when){
    const bar=Math.floor(n/6)%duke.roots.length,p=n%6,root=duke.roots[bar],dt=pulse();
    if(p===0){
      voice(root-12,when,dt*6,.084,'drone');
      voice(root+12,when,dt*2.6,.101,'pluck');
      strike(when,true);
    }
    if(p===3){
      voice(root+7,when,dt*2.3,.079,'pluck');
      if(bar>=4||bar===1)strike(when);
    }
    if(p===2||p===5)voice(root+(p===2?19:12),when,dt*.7,.049,'pluck');
    if(p===4&&bar>=4)hiss(when);
    const note=duke.line[bar][p];
    if(note){
      voice(note,when,dt*(p===3?1.35:1.08),p===0||p===3?.039:.027,'reed');
      if(bar>=4&&(p===0||p===3))voice(note-12,when,dt*1.3,.046,'pluck');
    }
  }
  function schedule(n,when){
    if(battle==='duke'){scheduleDuke(n,when);return;}
    const s=score();
    const bar=Math.floor(n/8)%4,beat=n%8,root=s.roots[bar];
    const length=60/s.tempo/2;
    if(beat===0){voice(root-12,when,length*8,.085,'drone');voice(root+7,when,length*8,.031,'drone');}
    if(beat%2===0){voice(root,when,length*1.7,.068);strike(when,beat===0);}
    if(beat===4)hiss(when);
    const note=s.line[n%16];
    if(battle==='shades'){
      if(beat%2===0)voice(note,when,length*2,.077,'bell');
      if(beat%4===2)voice(note-12,when,length*1.7,.036);
    }else{
      voice(note,when,length*.86,.038);
      if(beat===7)voice(note+12,when,length*1.5,.022,'bell');
    }
  }
  function scheduleAhead(){
    if(quiet()||!context||context.state!=='running')return;
    if(nextTime<context.currentTime-.2)nextTime=context.currentTime+.05;
    const spacing=pulse();
    for(let limit=0;nextTime<context.currentTime+.30&&limit<3;limit++){
      schedule(step++,nextTime);nextTime+=spacing;
    }
  }
  async function resume(){
    if(quiet())return;
    setup();if(!context){updateButton();return;}
    try{
      await context.resume();
      if(quiet())return;
      unlocked=context.state==='running';
      // The procedural instruments have low individual gains; keep the score
      // audible on a phone speaker without overpowering combat sound effects.
      master.gain.setTargetAtTime(.88,context.currentTime,.12);
      nextTime=Math.max(nextTime,context.currentTime+.04);
      if(!clock)clock=setInterval(scheduleAhead,110);
      scheduleAhead();
    }catch(error){unlocked=false;console.warn('Willowmere battle audio could not start:',error);}
    updateButton();
  }
  function start(id){
    battle=id==='rat-duke'?'duke':(id==='moonshade'||id==='shadecat'||id?.includes('shade'))?'shades':'ordinary';
    step=0;nextTime=0;unlocked=!!context&&context.state==='running';
    interfaceButton();updateButton();
    if(unlocked&&enabled)void resume();
    // Autoplay is often prohibited after navigation on Android. The next
    // pointer/key gesture unlocks audio and the button remains discoverable.
  }
  function stop(){battle='';step=0;nextTime=0;
    if(clock){clearInterval(clock);clock=null;}
    if(master&&context)master.gain.setTargetAtTime(0,context.currentTime,.12);
    updateButton();
  }
  document.addEventListener('pointerdown',e=>{
    if(e.target===button)return;
    if(battle&&enabled&&!unlocked)void resume();
  },{capture:true,passive:true});
  // Some Android accessibility/keyboard activations produce a click without
  // pointerdown. Resume in that trusted interaction too.
  document.addEventListener('click',e=>{
    if(e.target!==button&&battle&&enabled&&!unlocked)void resume();
  },{capture:true,passive:true});
  document.addEventListener('keydown',()=>{if(battle&&enabled&&!unlocked)void resume();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&context){context.suspend().catch(()=>{});unlocked=false;updateButton();}
  });
  window.addEventListener('pagehide',stop);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',interfaceButton,{once:true});
  else interfaceButton();
  window.WillowmereBattleMusic={start,stop,resume,status:()=>({battle,enabled,unlocked,contextState:context?.state||'none'})};
})();
