/* Willowmere's procedural and uploaded scores. Music starts on a player
   gesture; recorded cues share the existing mute, effects and fade bus. */
(()=>{'use strict';
  const root=window;
  const battleKey='willowmere-battle-music-enabled-v2';
  const ambientKey='willowmere-overworld-music-enabled-v1';
  let context=null,compressor=null,master=null,echoInput=null;
  let memoryFilter=null,memoryPhase='fight';
  let battle='',step=0,nextTime=0,clock=null,button=null,unlocked=false;
  let kind='battle',embedded=false,mix=1;
  let gestureSeen=false,pageActive=true,playbackVersion=0,resumeRequest=null,recordedPlayer=null;
  const recordedTracks={'alchemist-workshop':'alchemist1',crow:'birds',rat:'three-cries-above-strings',puzzle:'puzzle1',mystery:'strange1'};
  const recordedTitles=Object.freeze({birds:'Birds','three-cries-above-strings':'Three Cries Above'});
  const recordedLevels={'alchemist-workshop':.68,crow:.76,rat:.52,puzzle:.4,mystery:.62};
  const recordedPositions=new Map();
  const MediaAudio=root.Audio||(typeof Audio==='function'?Audio:null);
  const recordedTrack=()=>MediaAudio&&root.WillowmereRecordedMusic?recordedTracks[battle]:null;
  const noteHz=midi=>440*Math.pow(2,(midi-69)/12);
  const key=()=>kind==='battle'&&!embedded?battleKey:ambientKey;
  function preference(){try{return localStorage.getItem(key())!=='0';}catch{return true;}}
  let enabled=preference();
  const quiet=()=>document.hidden||!pageActive||!battle||!enabled;
  function interfaceButton(){
    if(embedded||button||!document.body)return;
    button=document.createElement('button');button.id='battle-music-button';button.type='button';
    button.style.cssText='position:fixed;z-index:28;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);min-height:44px;padding:7px 10px;border-radius:9px;border:1px solid #d2ad72;background:#18272df2;color:#f4ddb7;font:650 13px system-ui,sans-serif;touch-action:manipulation;';
    button.onclick=()=>{
      gestureSeen=true;
      if(enabled&&!unlocked&&!resumeRequest){void resume();return;}
      setEnabled(!enabled);
    };
    document.body.append(button);
    if(room==='alchemist-workshop'){
      // Share the room's header flow with Fullscreen, Village and Pack. A
      // fixed centred control can cover Village on a 320px portrait screen.
      button.style.position='static';button.style.transform='none';
      button.style.flex='0 0 auto';button.style.pointerEvents='auto';button.style.padding='7px 8px';
      const place=()=>document.getElementById?.('leave')?.before(button);
      place();
      if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',place,{once:true});
    }
    updateButton();
  }
  function updateButton(){
    root.WillowmereMusic?.refreshButton?.();
    if(!button)return;
    button.hidden=!battle||embedded;
    button.textContent=!enabled?'♫ Off':resumeRequest&&recordedTrack()?'♫ Loading':!unlocked?
      (room==='alchemist-workshop'?'♫ Play':'♫ Play music'):(room==='alchemist-workshop'?'♫ On':'♫ Music on');
    const label=recordedTitles[recordedTrack()]??(battle==='duke'?'Duke Gnaw':battle==='shades'?'Moon Shade':cues[battle]?.title||'Battle');
    button.title=label;
    if(room==='sluice-warden')button.style.top='auto',button.style.bottom='max(8px,env(safe-area-inset-bottom))';
    button.setAttribute('aria-label',(!enabled||(!unlocked&&!resumeRequest)?'Play ':'Turn off ')+label+' music');
    button.setAttribute('aria-pressed',String(enabled&&unlocked));
  }
  function fadeBus(){
    if(!master)return;
    const old=master,t=context.currentTime;
    old.gain.setTargetAtTime(0,t,.035);
    // Isolate earlier notes and echo tails from the next cue, including when
    // switching tabs while audio is suspended.
    const filter=memoryFilter;
    setTimeout(()=>{old.disconnect?.();filter?.disconnect?.();},240);
    master=null;echoInput=null;memoryFilter=null;
  }
  function stopRecorded(immediately){
    const player=recordedPlayer;
    if(!player)return;
    recordedPlayer=null;player.closed=true;
    if(Number.isFinite(player.audio.currentTime))recordedPositions.set(player.track,player.audio.currentTime);
    const release=()=>{
      player.audio.pause();player.node?.disconnect?.();player.bus?.disconnect?.();
      player.audio.removeAttribute?.('src');player.audio.load?.();
    };
    if(immediately||!player.node)release();else setTimeout(release,200);
  }
  function silence(immediately=false){
    playbackVersion++;
    resumeRequest?.controller?.abort();resumeRequest=null;
    if(clock){clearInterval(clock);clock=null;}
    stopRecorded(immediately);
    fadeBus();nextTime=0;
  }
  function setup(){
    if(!context){
      const Engine=root.AudioContext||root.webkitAudioContext;if(!Engine)return;
      context=new Engine();compressor=context.createDynamicsCompressor();
      compressor.threshold.value=-17;compressor.knee.value=12;compressor.ratio.value=2.5;
      compressor.attack.value=.006;compressor.release.value=.23;compressor.connect(context.destination);
    }
    if(master)return;
    master=context.createGain();master.gain.value=0;
    if(battle==='memory-thief'){
      memoryFilter=context.createBiquadFilter();memoryFilter.type='lowpass';
      memoryFilter.Q.value=.55;
      memoryFilter.frequency.value=memoryMix[memoryPhase][0];
      master.connect(memoryFilter);memoryFilter.connect(compressor);
    }else master.connect(compressor);
    const echo=context.createDelay(.7);echo.delayTime.value=.28;
    const feedback=context.createGain();feedback.gain.value=.14;
    const tone=context.createBiquadFilter();tone.type='lowpass';tone.frequency.value=1200;
    echo.connect(tone);tone.connect(feedback);feedback.connect(echo);
    echoInput=context.createGain();echoInput.gain.value=.18;
    echoInput.connect(echo);echo.connect(master);
  }
  function voice(midi,when,duration,volume,kind='strings'){
    if(!context)return;
    const env=context.createGain();env.gain.setValueAtTime(.0001,when);
    const attack=kind==='flute'?.10:kind==='harp'?.006:kind==='pluck'?.008:kind==='bell'?.012:kind==='drone'?.22:kind==='reed'?.035:.055;
    env.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),when+attack);
    env.gain.setTargetAtTime(.0001,when+Math.max(attack+.02,duration*.6),
      kind==='drone'?.27:kind==='harp'?.10:kind==='pluck'?.052:.12);
    const low=context.createBiquadFilter();low.type='lowpass';
    low.frequency.value=kind==='harp'?3100:kind==='flute'?1750:kind==='bell'?2500:kind==='drone'?700:kind==='pluck'?1950:kind==='reed'?1550:1050;
    low.Q.value=kind==='bell'?.9:.42;
    low.connect(env);env.connect(master);
    if(kind!=='drone')env.connect(echoInput);
    for(let i=0;i<(['bell','pluck','reed','flute','harp'].includes(kind)?1:2);i++){
      const osc=context.createOscillator();osc.type=kind==='bell'||kind==='flute'?'sine':kind==='pluck'||kind==='harp'?'triangle':kind==='reed'?'square':i?'triangle':'sawtooth';
      osc.frequency.setValueAtTime(noteHz(midi),when);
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
  // Hand-composed four-bar phrases; bars five to eight add an answer voice.
  // A zero is a rest, not a MIDI note. The pulse grid, harmony, lead,
  // accompaniment and percussion all belong to each individual cue.
  const cue=(title,tempo,meter,roots,line,lead,back,accents,register=0)=>({title,tempo,meter,roots,line,lead,back,accents,register});
  const cues={
    'memory-thief':cue('The Unwinding Thread',73,8,[50,46,43,45],
      [[74,0,0,69,0,72,0,0],[74,0,0,70,0,65,0,0],
       [71,0,0,67,0,74,0,0],[73,0,0,69,0,64,0,0]],'bell','strings',[0,5]),
    healer:cue('Alden’s Hearth',63,6,[45,41,48,43],[[69,0,72,76,0,74],[72,0,69,65,0,0],[67,0,72,74,0,76],[74,0,71,67,0,0]],'harp','flute',[]),
    'healer-haunted':cue('Breathing Floorboards',51,8,[45,46,41,40],[[69,0,0,70,0,0,64,0],[70,0,0,0,67,0,65,0],[65,0,69,0,0,68,0,0],[64,0,0,68,0,71,0,0]],'bell','drone',[]),
    'mara-counter':cue('The Copper Kettle',74,6,[50,46,53,45,50,43,46,45],[
      [69,0,65,64,62,0],[65,69,0,70,0,65],[72,0,69,67,65,0],[64,0,61,0,64,67],
      [69,74,0,72,69,65],[67,0,70,69,0,67],[65,0,62,65,67,0],[64,61,0,57,0,0]
    ],'harp','pluck',[]),
    tavern:cue('Lanterns at Closing',82,6,[43,48,50,43],[[67,71,74,0,71,67],[72,0,76,74,0,72],[69,74,78,0,76,74],[71,0,69,67,0,0]],'pluck','harp',[]),
    shop:cue('Coins in the Sawdust',76,8,[48,45,41,43],[[72,0,76,79,0,76,74,0],[72,0,69,0,72,74,0,0],[77,76,72,0,69,0,72,0],[74,0,71,74,79,0,0,0]],'harp','pluck',[]),
    'forest-cottage':cue('The Bellkeeper’s Rest',54,6,[50,46,43,45],[[74,0,0,77,0,76],[70,0,74,0,0,0],[67,0,74,79,0,77],[76,0,73,0,69,0]],'bell','strings',[]),
    'house-books':cue('Dust Between the Pages',61,8,[47,50,43,46],[[71,0,74,0,78,0,76,0],[74,0,0,77,81,0,0,0],[79,0,76,74,0,71,0,0],[70,0,77,0,73,0,0,0]],'flute','harp',[]),
    'west-cottage':cue('The Last Morning',58,6,[48,45,41,43],[[76,0,79,84,0,83],[81,0,76,79,0,76],[77,0,81,84,0,81],[79,0,74,71,0,0]],'flute','harp',[],12),
    'alchemist-workshop':cue('Glass and Copper',78,8,[46,49,44,45],[[70,73,0,77,0,76,0,73],[73,0,80,0,77,76,0,0],[68,0,72,75,0,72,76,0],[69,0,72,76,0,78,0,0]],'bell','pluck',[]),
    'garden-roots':cue('Green Beneath the Stone',49,8,[40,48,43,38],[[64,0,0,67,0,71,0,0],[72,0,0,67,64,0,0,0],[67,0,71,0,74,0,76,0],[69,0,65,0,62,0,0,0]],'flute','drone',[]),
    forest:cue('Under the Boughs',56,8,[45,43,48,46],[[69,0,72,0,76,0,0,0],[67,0,0,74,0,72,0,0],[72,0,76,79,0,76,0,0],[70,0,74,0,77,0,0,0]],'flute','pluck',[]),
    fishing:cue('Still Water',66,6,[48,43,45,41],[[72,0,76,79,0,0],[71,0,74,0,79,0],[81,0,76,72,0,0],[77,0,69,72,0,0]],'harp','bell',[]),
    swimming:cue('Run of the River',96,6,[50,48,46,45],[[74,77,0,81,77,76],[72,76,0,79,76,74],[70,74,0,77,74,72],[69,72,76,81,0,0]],'flute','harp',[0]),
    diving:cue('Down Into Blue',52,8,[38,41,46,45],[[74,0,0,69,0,65,0,0],[72,0,0,67,0,0,65,0],[70,0,0,74,0,0,77,0],[76,0,0,69,0,64,0,0]],'bell','drone',[]),
    'moth-talk':cue('Two Voices, One Cat',59,6,[45,46,45,40],[[69,72,76,0,70,0],[77,0,70,0,73,0],[69,72,0,76,0,70],[68,0,71,0,64,0]],'flute','bell',[]),
    'moth-scratch':cue('Nine Claws',119,6,[45,46,40,45],[[76,0,70,73,0,69],[77,76,0,70,0,72],[68,71,74,0,76,0],[81,0,76,70,0,68]],'pluck','reed',[0,3,5]),
    'sluice-warden':cue('Gears Below the Mill',88,8,[38,39,42,33],[[62,0,69,0,65,62,0,0],[63,0,70,0,66,63,0,0],[66,0,73,72,0,69,66,0],[69,0,64,61,0,58,61,0]],'bell','reed',[0,3,6]),
    'sluice-chamber':cue('Water Behind the Gate',52,6,[38,41,39,33],[[62,0,0,69,0,0],[65,0,72,0,0,0],[63,0,67,70,0,0],[64,0,61,0,57,0]],'bell','drone',[]),
    'river-wraith':cue('Gold Eyes Below',79,6,[40,41,46,35],[[64,0,71,65,0,70],[65,0,68,73,0,0],[70,69,0,65,0,62],[66,0,63,60,0,59]],'flute','drone',[0,4]),
    slime:cue('Something Wobbles',92,6,[48,45,43,48],[[60,0,67,64,0,62],[57,0,64,60,0,0],[59,62,67,0,62,0],[60,64,0,67,0,0]],'pluck','harp',[0]),
    beetle:cue('Mossplate',112,8,[43,46,41,43],[[67,0,0,70,67,0,65,0],[70,0,74,0,77,0,74,0],[65,0,68,72,0,68,65,0],[67,0,74,0,70,67,0,0]],'harp','pluck',[0,3,6]),
    rat:cue('Teeth in the Bracken',126,6,[45,41,43,40],[[69,72,0,67,69,0],[65,69,72,0,69,0],[67,70,0,74,70,0],[64,0,68,71,0,68]],'pluck','strings',[0,4]),
    crow:cue('Three Cries Above',107,8,[47,43,45,42],[[83,0,78,0,74,0,0,0],[79,0,74,0,71,0,0,0],[81,0,76,0,72,0,0,0],[78,77,0,73,0,0,66,0]],'reed','pluck',[0,5]),
    hound:cue('A Hunt Without Footprints',119,8,[38,37,34,33],[[62,0,61,0,57,0,53,0],[61,0,64,0,56,0,58,0],[58,0,65,0,62,0,53,0],[57,0,58,61,0,64,0,0]],'strings','drone',[0,2,4,6]),
    veilmoth:cue('A Thousand Little Eyes',97,6,[42,45,38,41],[[78,81,0,84,81,0],[81,84,86,0,83,0],[74,77,81,0,79,77],[77,76,0,72,0,75]],'bell','flute',[0]),
    'briar-husk':cue('Thorns Underfoot',83,6,[38,41,43,37],[[62,0,65,0,61,0],[65,0,68,67,0,0],[67,66,0,62,0,0],[61,0,64,62,0,0]],'strings','drone',[0,4]),
    'seedglass-spider':cue('Seeds on Silk',105,8,[47,50,45,43],[[83,0,78,0,86,81,0,0],[86,81,0,78,0,74,0,0],[81,0,76,83,0,78,0,0],[79,74,0,71,0,78,0,0]],'bell','flute',[0,6]),
    'briar-revenant':cue('Roots That Walk',77,8,[40,44,41,47],[[64,0,67,68,0,0,63,0],[68,0,71,0,75,0,0,0],[65,0,68,0,72,71,0,0],[71,0,66,0,63,0,62,0]],'strings','drone',[0,5]),
    candlegrin:cue('Grin in the Wick',112,6,[48,49,44,43],[[72,76,75,0,79,0],[73,77,76,0,80,0],[68,72,71,0,75,0],[67,71,72,74,0,0]],'bell','reed',[0,3]),
    'cellar-rats':cue('Under the Pantry',114,6,[38,36,39,33],[[62,0,65,62,0,57],[60,63,0,60,55,0],[63,65,67,0,63,0],[61,0,64,58,57,0]],'pluck','strings',[0,5]),
    'ink-wraith':cue('Ink Across the Names',83,8,[47,46,43,42],[[71,0,78,0,77,0,73,0],[70,0,77,0,76,73,0,0],[67,0,74,0,73,0,71,0],[66,0,69,73,0,76,0,0]],'harp','strings',[0,4]),
    bellwraith:cue('The Stolen Peal',72,6,[38,46,43,45],[[74,0,0,68,0,0],[70,0,0,77,0,0],[67,0,70,0,78,0],[69,0,76,0,73,0]],'bell','drone',[0,3]),
    listener:cue('The Held Breath',75,8,[45,44,47,40],[[0,69,0,0,70,0,64,0],[0,68,0,0,71,0,63,0],[0,71,0,0,72,0,66,0],[0,64,0,0,68,71,0,0]],'flute','strings',[3,7]),
    'night-witness':cue('The Night Knows Your Name',66,8,[38,39,33,34],[[74,0,73,0,68,0,62,0],[75,0,74,0,69,0,63,0],[69,0,76,0,72,0,64,0],[70,0,77,0,73,0,61,0]],'strings','bell',[0,4,7]),
    'cottage-wisp':cue('Wick in the Wall',91,6,[45,48,43,40],[[81,0,76,0,84,0],[79,0,84,0,88,0],[79,0,74,0,83,0],[76,0,71,0,80,0]],'bell','flute',[0]),
    'cursed-hairball':cue('Lint on a Rampage',132,6,[41,46,48,41],[[65,69,0,72,69,65],[70,0,74,77,74,0],[72,73,74,0,67,0],[65,72,69,65,0,0]],'harp','pluck',[0,2,4]),
    shadecat:cue('The Shadow in Moth',94,6,[45,46,45,40],[[69,72,76,0,70,69],[77,0,70,73,0,77],[81,79,76,72,0,70],[68,71,74,76,0,68]],'reed','bell',[0,3]),
    goblin:cue('Toll by the Bridge',115,8,[43,41,46,43],[[67,0,70,74,0,70,65,0],[65,0,69,72,0,69,65,0],[70,74,0,77,74,0,70,0],[67,0,74,73,0,70,67,0]],'reed','pluck',[0,2,5]),
    bandit:cue('Steel on the Road',108,8,[45,48,43,40],[[69,0,72,0,76,74,0,69],[72,76,79,0,77,76,0,0],[67,0,71,74,0,71,67,0],[64,67,68,0,71,0,68,0]],'strings','pluck',[0,4,6]),
    knight:cue('The Iron Oath',92,8,[38,46,43,45],[[62,0,69,0,74,0,0,0],[70,0,77,0,74,0,0,0],[67,0,74,0,79,0,77,0],[69,0,76,0,73,0,61,0]],'reed','strings',[0,2,4,6]),
    guardian:cue('Ancient Stone',64,8,[36,37,39,35],[[60,0,67,0,0,66,0,0],[61,0,68,0,0,67,0,0],[63,0,70,0,0,69,0,0],[59,0,66,0,0,62,0,0]],'strings','bell',[0,4])
  };
  const cueBookmarks=new Map();
  cues.puzzle={...cues['house-books'],title:'Puzzle'};
  cues.mystery={...cues['sluice-chamber'],title:'Something Hidden'};
  // Filter cutoff and level for the road encounter. Its score keeps the
  // same pulse as it recedes; only close, diegetic sounds survive the cut.
  const memoryMix={
    fight:[18000,1],still:[360,.33],reach:[260,.27],draw:[740,.33],
    portrait:[1800,.5],dissolve:[750,.38],loss:[180,0],empowered:[840,.61]
  };
  function level(){
    const sceneLevel=battle==='memory-thief'?memoryMix[memoryPhase][1]:1;
    return (kind==='battle'?.88:.42)*mix*sceneLevel*(getCue()?.level?.()??1);
  }
  function memoryBeat(phase){
    if(battle!=='memory-thief'||!Object.hasOwn(memoryMix,phase)||memoryPhase===phase)return;
    memoryPhase=phase;
    if(!memoryFilter||quiet()||context.state!=='running')return;
    const now=context.currentTime;
    memoryFilter.frequency.setTargetAtTime(memoryMix[phase][0],now,.26);
    master.gain.setTargetAtTime(level(),now,phase==='fight'?.35:.18);
    if(phase==='draw'){
      voice(69,now,1.8,.084,'flute');
      voice(70,now+.42,1.9,.064,'flute');
    }else if(phase==='portrait'){
      // The compass has a little two-note ring. Only the first note
      // returns as the face dissolves, leaving its answer missing.
      voice(74,now+.18,.9,.13,'bell');voice(69,now+1.09,1,.1,'harp');
    }else if(phase==='dissolve')voice(74,now,1.65,.105,'bell');
    else if(phase==='empowered'){
      voice(45,now,2.1,.14,'drone');voice(52,now+.2,1.8,.095,'strings');
    }
  }
  function mediaLevel(){return recordedLevels[battle]*mix*(getCue()?.level?.()??1);}
  function refreshLevel(){
    if(master&&context?.state==='running'&&!quiet())master.gain.setTargetAtTime(level(),context.currentTime,.12);
    if(recordedPlayer&&!recordedPlayer.node)recordedPlayer.audio.volume=Math.max(0,Math.min(1,mediaLevel()));
  }
  const colors={voice,strike};
  const getCue=()=>Object.hasOwn(cues,battle)?cues[battle]:null;
  const score=()=>battle==='duke'?duke:battle==='shades'?moon:ordinary;
  const pulse=()=>{
    const c=getCue();
    return c?60/c.tempo/(c.subdivision||(c.meter===6?3:2)):60/score().tempo/(battle==='duke'?3:2);
  };
  function scheduleCue(c,n,when){
    if(c.render){c.render(n,when,pulse(),colors);return;}
    const bar=Math.floor(n/c.meter),idx=bar%c.roots.length,pos=n%c.meter,dt=pulse();
    const r=c.roots[idx],note=c.line[idx][pos],half=c.meter/2,answer=bar%c.roots.length!==bar%(2*c.roots.length);
    const ambient=kind!=='battle';
    if(!pos){
      voice(r+(ambient?0:-12),when,c.meter*dt,.066,'drone');
      if(!ambient||c.back==='drone')voice(r+7,when,c.meter*dt,.025,'drone');
    }
    if(pos===0||pos===half||(!ambient&&pos===c.meter-2)){
      voice(r+12+(pos===half?7:pos?12:0)+c.register,when,dt*(ambient?2.5:1.4),ambient?.059:.084,c.back);
    }
    if(note){
      voice(note,when,dt*(c.lead==='flute'?1.9:1.1),ambient?.080:.094,c.lead);
      if(answer&&(pos===0||pos===half)&&c.back!=='drone')voice(note-12,when,dt*1.45,.026,c.back);
    }
    if(c.accents.includes(pos)){
      if(pos===0||!ambient)strike(when,!ambient&&pos===0);
      if(!ambient&&answer&&pos===c.accents.at(-1))hiss(when);
    }
  }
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
    if(battle==='memory-thief'&&!['fight','still','reach'].includes(memoryPhase))return;
    if(battle==='duke'){scheduleDuke(n,when);return;}
    const c=getCue();if(c){scheduleCue(c,n,when);return;}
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
    if(quiet()||recordedTrack()||!context||context.state!=='running')return;
    if(nextTime<context.currentTime-.2)nextTime=context.currentTime+.05;
    const spacing=pulse();
    for(let limit=0;nextTime<context.currentTime+.30&&limit<3;limit++){
      schedule(step++,nextTime);nextTime+=spacing;
    }
  }
  function resume(){
    if(quiet())return Promise.resolve();
    if(root.navigator?.userActivation?.isActive||root.navigator?.userActivation?.hasBeenActive)gestureSeen=true;
    const track=recordedTrack();
    // A scene selected by boot or an async quest callback must not fetch audio
    // until this page has actually received a player gesture.
    if(track&&!gestureSeen)return Promise.resolve();
    if(resumeRequest)return resumeRequest.promise;
    const request={version:playbackVersion,controller:null,promise:null};
    resumeRequest=request;
    const current=()=>request.version===playbackVersion&&!quiet();
    request.promise=(async()=>{
      try{
        setup();
        // Resume Web Audio while activation is still live, before fetching.
        if(context&&context.state!=='running')await context.resume();
        if(!current())return;
        if(track){
          // Effects remain available while the compressed music is loading.
          refreshLevel();
          let player=recordedPlayer;
          if(!player){
            request.controller=new AbortController();
            const source=await root.WillowmereRecordedMusic.load(track,{signal:request.controller.signal});
            if(!current())return;
            const audio=new MediaAudio();
            audio.preload='none';audio.loop=true;audio.setAttribute?.('playsinline','');
            player={audio,track,node:null,bus:null,closed:false};recordedPlayer=player;
            audio.addEventListener('loadedmetadata',()=>{
              const position=recordedPositions.get(track);
              if(!player.closed&&Number.isFinite(position)&&position>0&&Number.isFinite(audio.duration)&&audio.duration>0)
                audio.currentTime=Math.min(position,Math.max(0,audio.duration-.25));
            },{once:true});
            audio.addEventListener('error',()=>{if(recordedPlayer===player){unlocked=false;updateButton();}});
            audio.src=source;
            if(context?.createMediaElementSource&&master){
              player.node=context.createMediaElementSource(audio);player.bus=context.createGain();
              player.bus.gain.value=0;player.node.connect(player.bus);player.bus.connect(master);audio.volume=1;
            }else audio.volume=Math.max(0,Math.min(1,mediaLevel()));
          }
          await player.audio.play();
          if(!current()||recordedPlayer!==player||player.closed){player.audio.pause();return;}
          unlocked=!player.audio.paused;
          if(player.bus)player.bus.gain.setTargetAtTime(recordedLevels[battle]/(kind==='battle'?.88:.42),context.currentTime,.12);
          refreshLevel();
        }else if(context&&master){
          unlocked=context.state==='running';
          if(unlocked){
            refreshLevel();
            nextTime=Math.max(nextTime,context.currentTime+.045);
            if(!clock)clock=setInterval(scheduleAhead,100);
            scheduleAhead();
          }
        }
      }catch{if(current())unlocked=false;}
      finally{if(resumeRequest===request)resumeRequest=null;updateButton();}
    })();
    updateButton();
    return request.promise;
  }
  function select(id,isEmbedded=false){
    const selected=id==='rat-duke'?'duke':id==='moonshade'||id==='shade-bed'?'shades':
      Object.hasOwn(cues,id)?id:id?'ordinary':'';
    if(battle===selected&&embedded===isEmbedded){
      if(embedded&&preference()!==enabled)sync();
      return;
    }
    const bookmark=getCue()?.resumeKey;
    if(bookmark)cueBookmarks.set(bookmark,step);
    silence();battle=selected;step=cueBookmarks.get(getCue()?.resumeKey)||0;embedded=isEmbedded;mix=1;
    memoryPhase='fight';
    kind=sceneIds.has(selected)?'ambient':'battle';
    enabled=preference();unlocked=!!context&&context.state==='running'&&!recordedTrack();
    if(battle)interfaceButton();
    updateButton();
    if(enabled&&(gestureSeen||unlocked||root.navigator?.userActivation?.isActive))void resume();
  }
  function setEnabled(value){
    enabled=!!value;
    try{localStorage.setItem(key(),enabled?'1':'0');}catch{}
    if(enabled)void resume();else{silence(true);unlocked=false;}
    updateButton();
  }
  function sync(){
    enabled=preference();
    if(!enabled){silence(true);unlocked=false;}else void resume();
    updateButton();
  }
  function stop(){silence();battle='';step=0;updateButton();}
  function onGesture(e){
    if(e.target===button||e.target?.closest?.('#music-toggle,[data-west-mute]'))return;
    gestureSeen=true;
    if(battle&&enabled&&!unlocked)void resume();
  }
  document.addEventListener('pointerdown',onGesture,{capture:true,passive:true});
  document.addEventListener('click',onGesture,{capture:true,passive:true});
  document.addEventListener('keydown',onGesture);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){silence(true);unlocked=false;updateButton();}
    else if((gestureSeen||context?.state==='running')&&battle&&enabled)void resume();
  });
  // Don't lose cue selection when mobile restores this page from back/forward cache.
  root.addEventListener('pagehide',()=>{pageActive=false;silence(true);unlocked=false;});
  root.addEventListener('pageshow',()=>{pageActive=true;if((gestureSeen||context?.state==='running')&&battle&&enabled)void resume();});
  const sceneIds=new Set(['healer','healer-haunted','tavern','mara-counter','shop','forest-cottage','house-books',
    'west-cottage','alchemist-workshop','garden-roots','sluice-chamber','forest','fishing','swimming','diving','moth-talk','puzzle','mystery']);
  root.WillowmereBattleMusic={start:id=>select(id),scene:id=>select(id,true),stop,resume,sync,setEnabled,memoryBeat,
    registerScores(scores){
      for(const score of scores){
        if(!Object.hasOwn(cues,score.id)){
          cues[score.id]=score;
          if(score.ambient)sceneIds.add(score.id);
        }
      }
    },
    refreshLevel,
    // Short room effects share the score's mute, visibility and fade bus.
    effect(play){if(!quiet()&&master&&context?.state==='running')play(context,master);},
    duck(value){
      if(!embedded)return;
      const next=1-Math.max(0,Math.min(.95,value));
      if(Math.abs(next-mix)<.025&&!(next===1&&mix!==1))return;
      mix=next;
      if(master&&unlocked&&enabled)master.gain.setTargetAtTime(level(),context.currentTime,.16);
      if(recordedPlayer&&!recordedPlayer.node)recordedPlayer.audio.volume=Math.max(0,Math.min(1,mediaLevel()));
    },
    status:()=>({battle,enabled,unlocked,track:recordedTrack()||'',loading:!!resumeRequest&&!!recordedTrack(),contextState:context?.state||'none'})};
  const room=(root.location?.pathname||'').split('/')[1];
  const boot=()=>{
    if(battle) return;
    if(room==='healer')select('healer-haunted');
    else if(room==='sluice-warden')select('sluice-chamber');
    else if(sceneIds.has(room))select(room);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
