
/* moon-scare.js */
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

;

/* road-follower.js */
(()=>{'use strict';
window.WillowmereRoadFollower={create({hero,buildings=[],bushes=[],coverBush=()=>{},hideBonus=()=>0,stopPlayer=()=>{},quiet,notify,attack,available=()=>true,intro=()=>false,introDistance=0,onStart=()=>1}){
 const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 let active=false,walked=0,firstWalk=Number.isFinite(introDistance)?Math.max(0,Math.min(240,introDistance)):0,pace=1,cooldown=12+Math.random()*10,time=0,score=0,target=null,search=0,blocked=false,catching=false;
 let hiddenPlayer=false,checking=false,hiddenFor=0,hideCooldown=0,hiddenAt=null;
 let hide=null,hideWait=15+Math.random()*20,hideTime=0;
 let hearing=0,listen=0,roam=null,roamTime=0,reveal=0,nextReveal=3,searchMemory=null;
 let ghost={x:hero.x+150,y:hero.y-60},home={...ghost};
 const ui=document.createElement('div');ui.id='night-witness-road';ui.style.cssText='position:fixed;inset:0;z-index:12;pointer-events:none';ui.hidden=true;document.body.append(ui);
 const label=document.createElement('div');label.style.cssText='position:absolute;top:115px;left:12%;width:76%;text-align:center;color:#bdc6cfb0;text-shadow:0 2px 8px #000;font:15px Georgia';ui.append(label);
 const hideButton=document.createElement('button');hideButton.textContent='Hide · maths + d20';hideButton.style.cssText='position:absolute;bottom:150px;right:12px;pointer-events:auto;padding:12px;color:#e4ddc8;background:#182526e8;border:1px solid #9c957f;border-radius:12px';ui.append(hideButton);
 function coverNear(){return bushes.some(b=>Math.hypot(hero.x-b.x,hero.y-b.front)<65)||buildings.some(b=>{const p=b.footprint||b.shape;return p.some((a,i)=>{const z=p[(i+1)%p.length],dx=z[0]-a[0],dy=z[1]-a[1],t=Math.max(0,Math.min(1,((hero.x-a[0])*dx+(hero.y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(hero.x-a[0]-t*dx,hero.y-a[1]-t*dy)<55;});});}
 hideButton.onclick=()=>{if(!active||blocked||catching||checking||hideCooldown>0||!coverNear())return;if(hiddenPlayer){hiddenPlayer=false;label.textContent='You step out of hiding.';return;}checking=true;stopPlayer();window.WillowmereSkillChallenge.open({quickRules:true,witnessResult:true,title:'Hide from the Night Witness',skillName:'Hide',skillBonus:hideBonus(),dc:11,description:'Stay behind cover. Match the three answers.',onCancel:()=>{checking=false;hideCooldown=pace===1?3:1.5;},onComplete:r=>{checking=false;hideCooldown=pace===1?8:3;if(r.success){hiddenPlayer=true;hiddenAt={x:hero.x,y:hero.y};hiddenFor=0;hearing=0;target=null;hide=null;roam=null;searchMemory=null;label.textContent='Hidden · stay still and let it pass';}else{hearing=Math.min(1,hearing+.65);target={x:hero.x,y:hero.y};searchMemory={...target,until:time+14};label.textContent='A twig snaps. It heard you—move!';}}});};
 const spots=[[18,30],[65,32],[38,47],[73,57],[15,64],[49,70]];let buttons=[];
 function refresh(){buttons.forEach(b=>b.remove());buttons=[];const values=[7,14,21,28,35,42,49,56,63].sort(()=>Math.random()-.5).slice(0,3);while(values.length<6){const n=5+Math.floor(Math.random()*60);if(n%7&&!values.includes(n))values.push(n);}values.sort(()=>Math.random()-.5);
 values.forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-label','Shadow number '+n);b.style.cssText=`position:absolute;left:${spots[i][0]}%;top:${spots[i][1]}%;width:58px;height:58px;border:0;background:transparent;color:rgba(185,195,210,.66);font:34px Georgia;text-shadow:0 0 8px #8a9ab077,3px 4px 9px #000;pointer-events:auto;touch-action:manipulation;`;
 b.onpointerdown=e=>{e.stopPropagation();};b.onclick=e=>{e.stopPropagation();if(!active||blocked||catching||checking)return;hiddenPlayer=false;if(n%7===0){score++;hearing=Math.max(0,hearing-.5);b.remove();buttons=buttons.filter(x=>x!==b);label.textContent='Multiples of 7 · '+score+'/6';if(score>=6){finish();notify('The shadow recoils, then melts into the fog. You can breathe again.');}else if(!buttons.some(x=>Number(x.textContent)%7===0))refresh();}else{target={x:hero.x,y:hero.y};searchMemory={...target,until:time+14};hearing=Math.min(1,hearing+.65);listen=2;search=0;b.style.color='#ad7070';b.disabled=true;label.textContent='It heard you. Move away from this spot.';}};ui.append(b);buttons.push(b);});}
 function finish(){hiddenPlayer=false;checking=false;active=false;target=null;searchMemory=null;ui.hidden=true;cooldown=240+Math.random()*180;walked=0;}
 function begin(){
 pace=onStart();
 if(!(pace>0)){cooldown=3;firstWalk=Math.min(firstWalk,223);return;}
 firstWalk=0;ui.setAttribute('data-witness-pace',pace===1?'normal':pace<.4?'learning':'gentle');
 active=true;score=0;time=0;target=null;searchMemory=null;hearing=0;roam=null;roamTime=0;reveal=0;nextReveal=2;const edges=buildings.map(b=>({x:Math.max(...b.shape.map(p=>p[0]))+35,y:Math.max(...b.shape.map(p=>p[1]))-15}));home=edges.sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y))[0]||{x:hero.x+150,y:hero.y-40};ghost={...home};if(Math.hypot(ghost.x-hero.x,ghost.y-hero.y)<100)ghost.x+=110;ui.hidden=false;label.textContent=pace===1?'Tap only multiples of 7 · Stay quiet · 0/6':'Tap multiples of 7, or Hide behind cover · 0/6';refresh();}
 function tick(dt,moved,pause){blocked=pause;if(quiet()||!available()){if(active)finish();return;}ui.hidden=!active||pause;if(pause||catching||checking)return;
 cooldown=Math.max(0,cooldown-dt);
 if(!active){
   if(intro()){
     firstWalk=Math.min(240,firstWalk+moved);
     // Save synchronously on entry: an ordinary battle or a reload must not
     // erase the post-unlock walk or repeat an already counted appearance.
     if(firstWalk>=240&&moved>.01&&cooldown<=10)begin();
   }else{
     walked+=moved;if(!cooldown&&walked>350)begin();
   }
   return;
 }
 time+=dt;hideWait-=dt*pace;hideCooldown=Math.max(0,hideCooldown-dt);
 hideButton.hidden=!coverNear();hideButton.disabled=hideCooldown>0;hideButton.textContent=hiddenPlayer?'Leave hiding':hideCooldown>0?'Catch your breath…':'Hide · maths + d20';
 if(hiddenPlayer){if(Math.hypot(hero.x-hiddenAt.x,hero.y-hiddenAt.y)>5){hiddenPlayer=false;hearing=.35;label.textContent='You moved. Your hiding place is exposed.';}else{hiddenFor+=dt;if(hiddenFor>12){finish();notify('You stay still. The Witness drifts away.');return;}}}

 if(target)hide=null;
 if(!target&&!hide&&hideWait<=0){hideWait=25+Math.random()*30;const candidates=[...buildings.map(b=>({x:Math.max(...b.shape.map(p=>p[0]))-12,y:Math.max(...b.shape.map(p=>p[1]))-32})),...bushes.map(b=>({x:b.x,y:b.front-4,bush:b}))].filter(p=>Math.hypot(p.x-ghost.x,p.y-ghost.y)<230);if(candidates.length){hide=candidates[Math.floor(Math.random()*candidates.length)];hideTime=5+Math.random()*4;}}
 if(hide&&Math.hypot(hide.x-ghost.x,hide.y-ghost.y)<10){hideTime-=dt;if(hideTime<=0)hide=null;}

 // Keep the arithmetic targets stationary for players who request less motion.
 for(let i=0;i<buttons.length;i++){
   const lift=reducedMotion?.matches?'':'translateY('+Math.sin(time*.7*pace+i)*9+'px)';
   if(buttons[i].style.transform!==lift)buttons[i].style.transform=lift;
 }
 listen-=dt;roamTime-=dt;nextReveal-=dt;reveal=Math.max(0,reveal-dt);
 if(nextReveal<=0){reveal=1.1;nextReveal=4+Math.random()*5;}
 if(hearing>0&&moved>.1&&listen<=0&&Math.hypot(hero.x-ghost.x,hero.y-ghost.y)<360){const error=100*(1-hearing);target={x:hero.x+(Math.random()-.5)*error,y:hero.y+(Math.random()-.5)*error};searchMemory={...target,until:time+14};search=0;listen=2.5+Math.random()*2;}
 if(!roam||roamTime<=0){
   // After a wrong answer it investigates the LAST HEARD PLACE. Otherwise
   // following the hero immediately makes "move away" an impossible escape.
   const memory=searchMemory&&time<searchMemory.until?searchMemory:null;
   if(memory){const angle=Math.random()*Math.PI*2;roam={x:Math.max(40,Math.min(1496,memory.x+Math.cos(angle)*65)),y:Math.max(80,Math.min(984,memory.y+Math.sin(angle)*65))};roamTime=2+Math.random()*2;}
   else if(Math.hypot(ghost.x-hero.x,ghost.y-hero.y)>230){roam={x:hero.x+90,y:hero.y-50};roamTime=5;}
   else{const angle=Math.random()*Math.PI*2;roam={x:Math.max(40,Math.min(1496,ghost.x+Math.cos(angle)*150)),y:Math.max(80,Math.min(984,ghost.y+Math.sin(angle)*150))};roamTime=3+Math.random()*3;}
 }
 const dest=target||hide||roam;const dx=dest.x-ghost.x,dy=dest.y-ghost.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*pace*(target?85:40));if(d){ghost.x+=dx/d*step;ghost.y+=dy/d*step;}
 if(!hiddenPlayer&&Math.hypot(hero.x-ghost.x,hero.y-ghost.y)<27){catching=true;finish();window.WillowmereMoonScare.play({omen:'It found you.',image:'/assets/night-witness-apparition.svg',alt:'The Night Witness, a ghostly face with black eyes and an impossibly deep mouth, materializes in the dark.'}).catch(()=>{}).then(()=>{catching=false;attack();});return;}
 if(target&&d<8){search+=dt;if(search>1){target=null;roam=null;label.textContent='It keeps searching. Quiet your trail: '+score+'/6';}}
 }
 function draw(g,now,map){if(!active||blocked||quiet())return;
 const x=ghost.x,y=ghost.y;g.save();const light=Math.sin(Math.PI*Math.min(1,reveal/1.1));
 // Overlapping soft volumes form a distorted, translucent presence, with no sprite edge.
 for(let i=0;i<11;i++){const sway=Math.sin(time*1.1*pace+i*.7)*(6+i*.9),cy=y-12-i*10,r=18+Math.sin(i*.7)*7;const fog=g.createRadialGradient(x+sway,cy,0,x+sway,cy,r*1.7);fog.addColorStop(0,'rgba(3,5,12,.48)');fog.addColorStop(.55,'rgba('+Math.round(55+light*105)+','+Math.round(65+light*105)+','+Math.round(80+light*105)+','+(.17+light*.23)+')');fog.addColorStop(1,'rgba(8,12,22,0)');g.fillStyle=fog;g.fillRect(x+sway-r*1.7,cy-r*1.7,r*3.4,r*3.4);}
 // Redraw only the intersecting building silhouettes over the shadow.
 if(map)for(const b of buildings){const xs=b.shape.map(p=>p[0]),ys=b.shape.map(p=>p[1]);if(x+55<Math.min(...xs)||x-55>Math.max(...xs)||y<Math.min(...ys)||y-155>Math.max(...ys)||y>Math.max(...ys)+8)continue;g.save();g.beginPath();b.shape.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.clip();g.drawImage(map,0,0);g.restore();}if(hide?.bush)coverBush(g,hide.bush);g.restore();
 }
 // Entering the river breaks the Witness's trail. The six-number challenge is
 // intentionally optional here: the player earned a different escape by
 // succeeding at Swim. The Witness can still return after its long cooldown.
 function escapeRiver(){if(catching||checking)return false;if(!active)return true;finish();notify('The black current swallows its whisper. The Witness cannot follow.');return true;}
 return{tick,draw,escapeRiver,introDistance:()=>firstWalk,isChecking:()=>checking,isHidden:()=>hiddenPlayer,isActive:()=>active||catching};
}};
})();

;

/* profile-saves.js */
/* Willowmere character saves, shared by the village, healer and battles.
   Existing heroes keep their original keys. A deleted slot gets a new backing
   key so a stale room cannot write into the next character. */
(() => {
  'use strict';
  const legacyKey='math-quest-willowmere-v3';
  const selectionKey='willowmere-selected-character-v1';
  const namesKey='willowmere-character-names-v1';
  const countKey='willowmere-character-slots-v1';
  const versionKey=slot=>'willowmere-character-generation-v1-'+slot;
  const defaultSlots=3,maxSlots=999;
  const sessionKeys=[
    'willowmere-2d-encounter-return','willowmere-2d-encounter-result',
    'willowmere-healer-village-return','willowmere-healer-return',
    'willowmere-healer-wake','willowmere-healer-combat','willowmere-healer-monster',
    'willowmere-tavern-village-return','willowmere-tavern-return',
    'willowmere-tavern-combat','willowmere-tavern-foe','willowmere-tavern-rat-flight',
    'willowmere-library-village-return','willowmere-library-return','willowmere-library-combat','willowmere-library-foe',
    'willowmere-cottage-return','willowmere-cottage-combat','willowmere-cottage-foe','willowmere-shop-village-return',
    'willowmere-workshop-return','willowmere-garden-roots-return','willowmere-sluice-return','willowmere-altar-wake'
  ];
  const classes={
    Fighter:{stats:{STR:14,DEX:12,CON:14,INT:10,WIS:10,CHA:10},skills:{Climb:2,Swim:1,Ride:1,'Open Lock':0,Spot:1,Hide:0}},
    Rogue:{stats:{STR:11,DEX:15,CON:12,INT:13,WIS:11,CHA:12},skills:{Climb:1,Swim:1,Ride:1,'Open Lock':3,Spot:2,Hide:0}},
    Ranger:{stats:{STR:13,DEX:14,CON:12,INT:11,WIS:13,CHA:10},skills:{Climb:2,Swim:2,Ride:2,'Open Lock':0,Spot:3,Hide:0}},
    Cleric:{stats:{STR:12,DEX:10,CON:13,INT:10,WIS:15,CHA:12},skills:{Climb:1,Swim:1,Ride:0,'Open Lock':0,Spot:2,Hide:0}}
  };
  const validSlot=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=maxSlots?Number(n):null;
  const storageGet=key=>{try{return localStorage.getItem(key);}catch(e){return null;}};
  const storageSet=(key,value)=>{try{localStorage.setItem(key,value);return true;}catch(e){return false;}};
  const readJSON=key=>{try{return JSON.parse(storageGet(key)||'null');}catch(e){return null;}};
  const activeSlot=()=>validSlot(storageGet(selectionKey))||1;
  const selectedExplicitly=()=>{
    const slot=validSlot(storageGet(selectionKey));
    return slot!==null&&readSlot(slot)!==null;
  };
  const version=slot=>{
    const n=Number(storageGet(versionKey(slot)));
    return Number.isSafeInteger(n)&&n>0?n:0;
  };
  const baseKey=slot=>slot===1?legacyKey:legacyKey+'-slot-'+slot;
  const saveKey=slot=>{
    const id=validSlot(slot)||activeSlot(),revision=version(id);
    return baseKey(id)+(revision?'-g-'+revision:'');
  };
  const occupied=slot=>!!validSlot(slot)&&storageGet(saveKey(slot))!=null;
  const reserved=()=>Math.max(defaultSlots,validSlot(storageGet(countKey))||0);
  const listSlots=()=>{
    const ids=Array.from({length:reserved()},(_,i)=>i+1);
    if(ids.length<maxSlots&&ids.every(occupied))ids.push(ids.length+1);
    return ids;
  };
  const clearJourney=()=>{for(const item of sessionKeys){try{sessionStorage.removeItem(item);}catch(e){}}};
  // Test Kit was temporary: remove only its flag and virtual sword.
  // Real rank, owned gear, quests and test-era badge provenance stay intact.
  const retireTestKit=state=>{
    if(!state||typeof state!=='object'||Array.isArray(state))return false;
    let changed=Object.prototype.hasOwnProperty.call(state,'testKit');
    if(changed)delete state.testKit;
    for(const [item,key] of [[state,'weaponVariant'],[state.shopEquip,'weapon'],[state.equipment,'weapon']]){
      if(item?.[key]==='tester-sword'){delete item[key];changed=true;}
    }
    if(Object.prototype.hasOwnProperty.call(state.shopOwned||{},'tester-sword')){
      delete state.shopOwned['tester-sword'];changed=true;
    }
    if(state.collectionPins?.item?.id==='tester-sword'){delete state.collectionPins.item;changed=true;}
    return changed;
  };
  const readSlot=slot=>{
    if(!validSlot(slot))return null;
    const key=saveKey(slot),state=readJSON(key);
    if(retireTestKit(state))storageSet(key,JSON.stringify(state));
    return state&&typeof state==='object'&&!Array.isArray(state)?state:null;
  };
  const names=()=>{const value=readJSON(namesKey);return value&&typeof value==='object'&&!Array.isArray(value)?value:{};};
  const nameIndex=slot=>version(slot)?saveKey(slot):slot;
  const displayName=slot=>{
    const name=names()[nameIndex(slot)];
    return typeof name==='string'&&name.trim()?name.trim():(slot===1?'Original Hero':'Hero '+slot);
  };
  const rename=(slot,name)=>{
    slot=validSlot(slot);
    if(!slot||!readSlot(slot))return false;
    const trimmed=String(name||'').replace(/\s+/g,' ').trim().slice(0,22);
    if(!trimmed)return false;
    return storageSet(namesKey,JSON.stringify({...names(),[nameIndex(slot)]:trimmed}));
  };
  const create=(slot,name,className)=>{
    slot=validSlot(slot);
    if(!slot||occupied(slot))return false;
    if(slot>reserved()&&(!listSlots().includes(slot)||!storageSet(countKey,String(slot))))return false;
    const chosen=Object.prototype.hasOwnProperty.call(classes,className)?className:'Fighter';
    const preset=classes[chosen];
    const state={
      started:true,className:chosen,level:1,xp:0,hp:4,maxHp:4,gold:12,
      weapon:0,armor:0,roamWins:0,streetWins:0,questWins:0,steps:0,
      worldX:1082,worldY:714,questStage:0,activeJob:null,jobProgress:0,
      stats:{...preset.stats},skills:{...preset.skills},feats:[],
      quest:'locked',completed:{},answeredSkills:{},winCount:0,lossCount:0,
      story:{lockpicksFound:false,postLevelWins:0,healerShades:0,healerCatFreed:false,
        healerBarricadeRemoved:false,healerInnerLockOpened:false,healerRescued:false,
        tavernVisited:false,tavernRatScoutsDefeated:false,tavernRatsCleared:false,tavernClueRead:false,
        tavernShadeCleared:false,tavernQuestComplete:false},
      inventory:{lockpickTools:false},
      villagePosition:{x:787,y:544,face:'down'}
    };
    if(!storageSet(saveKey(slot),JSON.stringify(state)))return false;
    const trimmed=String(name||'').replace(/\s+/g,' ').trim().slice(0,22);
    if(trimmed)storageSet(namesKey,JSON.stringify({...names(),[nameIndex(slot)]:trimmed}));
    return true;
  };
  // Stable per-hero room data outside the main save. Never copy a session
  // ticket, identity, transient cooldown, or an arbitrary prefixed key.
  const copySuffixes=['-west-trail-v1','-west-stable-bale-v1','-west-forest-light-v1'];
  const copy=(source,expectedKey)=>{
    source=validSlot(source);
    if(!source||expectedKey!==saveKey(source))return {error:'missing'};
    const state=readJSON(expectedKey);
    if(!state||typeof state!=='object'||Array.isArray(state))return {error:'missing'};
    const slot=listSlots().find(id=>!occupied(id));
    if(!slot)return {error:'full'};
    const target=saveKey(slot),index=nameIndex(slot),limit=reserved();
    const beforeCount=storageGet(countKey);
    const beforeNames=storageGet(namesKey);
    const name=displayName(source).slice(0,15).trimEnd()+' (copy)';
    const snapshots=copySuffixes.map(suffix=>[target+suffix,storageGet(expectedKey+suffix)]);
    const undo=[];
    const restore=(key,value)=>{try{
      if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
    }catch(_){}};
    const set=(key,value,before=storageGet(key))=>{
      try{
        if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
        undo.push([key,before]);return true;
      }catch(_){return false;}
    };
    const rollback=()=>{for(const [key,value] of undo.reverse())restore(key,value);return {error:'storage'};};
    retireTestKit(state);
    // Keep a private local marker; the shared roster must never treat an
    // inherited history as a new independent player's earned record.
    state.localSaveCopy=true;
    if(slot>limit&&!set(countKey,String(slot),beforeCount))return rollback();
    for(const [key,value] of snapshots)if(!set(key,value))return rollback();
    if(!set(namesKey,JSON.stringify({...names(),[index]:name}),beforeNames))return rollback();
    // Publish the slot only after its data and label have safely written.
    if(saveKey(slot)!==target||occupied(slot)||!storageSet(target,JSON.stringify(state)))return rollback();
    return {slot,name};
  };
  const activate=slot=>{
    if(!validSlot(slot)||!readSlot(slot)||!storageSet(selectionKey,String(slot)))return false;
    // A journey-in-progress belongs to the former hero, not the new slot.
    clearJourney();
    return true;
  };
  const remove=(slot,expectedKey)=>{
    slot=validSlot(slot);
    if(!slot||!occupied(slot)||expectedKey!==saveKey(slot))return false;
    const revision=version(slot),oldName=nameIndex(slot),wasActive=validSlot(storageGet(selectionKey))===slot;
    // Commit the replacement identity first. Old tabs can only write their
    // captured key, never resurrect this character in the newly empty slot.
    if(!Number.isSafeInteger(revision+1)||!storageSet(versionKey(slot),String(revision+1)))return false;
    if(wasActive){try{localStorage.removeItem(selectionKey);}catch(e){}clearJourney();}
    const nextNames=names();
    if(Object.prototype.hasOwnProperty.call(nextNames,oldName)){
      delete nextNames[oldName];
      storageSet(namesKey,JSON.stringify(nextNames));
    }
    try{
      const related=[];
      for(let i=0;i<localStorage.length;i++){
        const item=localStorage.key(i);
        if(typeof item!=='string'||!item.startsWith(expectedKey+'-'))continue;
        const suffix=item.slice(expectedKey.length+1);
        // Legacy slot 1 is a prefix of the other slots. Never touch them,
        // or keys belonging to any later incarnation of this slot.
        if(!/^(?:slot|g)-\d+(?:-|$)/.test(suffix))related.push(item);
      }
      for(const item of [expectedKey,...related]){try{localStorage.removeItem(item);}catch(e){}}
    }catch(e){try{localStorage.removeItem(expectedKey);}catch(e){}}
    return true;
  };
  for(const slot of listSlots())readSlot(slot);
  window.WillowmereProfiles={retireTestKit,activeSlot,selectedExplicitly,saveKey,readSlot,displayName,rename,create,copy,activate,classes,listSlots,occupied,remove};
})();

;

/* assets/hero-training.js */
/* Level training uses the existing profile stats, skill ranks, feats and HP units. */
(function(root){
  'use strict';
  const attributes = [
    ['STR','Strength','Climb, swim and force doors.'],
    ['DEX','Dexterity','Pick locks, ride and hide.'],
    ['CON','Constitution','Helps future level-up health rolls.'],
    ['INT','Intelligence','Read the archive lock’s pattern.'],
    ['WIS','Wisdom','Spot hidden things.'],
    ['CHA','Charisma','Win trust in conversations.']
  ];
  const skills = [
    ['Climb','STR','Scale walls.'], ['Swim','STR','Cross water and learn dives.'],
    ['Ride','DEX','Balance on horseback.'], ['Open Lock','DEX','Pick locked doors.'],
    ['Spot','WIS','Find hidden things.'], ['Hide','DEX','Slip out of sight.'],
    ['Alchemy',null,'Brew more potions from one ingredient.']
  ];
  const vitality='Vitality', combination='Combat Combination';
  const signed = value => (value < 0 ? '−' : '+') + Math.abs(value);
  const modifier = value => Math.floor((value-10)/2);
  const whole = (value, fallback) => value != null && Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback;
  const classOf = s => root.WillowmereProfiles?.classes[s.className] || root.WillowmereProfiles?.classes.Fighter;
  const levelOf = s => Math.max(1,whole(s.level,1));
  const target = s => 70 + 30*levelOf(s);
  const score = (s,key) => whole(s.stats?.[key],classOf(s)?.stats[key] ?? 10);
  const rank = (s,key) => whole(s.skills?.[key],classOf(s)?.skills[key] ?? 0);
  const featRank = s => s.feats?.includes('combo2') ? 2 : s.feats?.includes('combo') ? 1 : 0;
  const awardAt = level => level%2 === 0 ? 'attribute' : 'skill';
  const award = s => !s.pendingLevel ? null : s.pendingLevel.training === 'alternating' ? awardAt(levelOf(s)) : 'legacy';
  const awardLabel = type => ({attribute:'+1 attribute',skill:'+1 skill rank',legacy:'Saved training choice'})[type];
  function schedule(s){
    const level=levelOf(s),last=s.lastTraining;
    let current=level===1?'Class starting scores':'Training complete';
    if(s.pendingLevel)current=awardLabel(award(s));
    else if(last?.level===level&&typeof last.name==='string'){
      current=last.kind==='attribute'?'Attribute · '+last.name+' +1':
        last.kind==='skill'?'Skill · '+last.name+' +1':'Trained '+last.name;
    }
    return ['Level '+level+' · '+current,'Level '+(level+1)+' · '+awardLabel(awardAt(level+1))];
  }

  function attributeRows(s){
    return attributes.map(([key,name,help])=>{
      const value=score(s,key);
      return {key,name,help,value,mod:modifier(value),nextMod:modifier(value+1)};
    });
  }
  function specialties(s){
    // Older heroes already own their feat rank. Their previous Vitality hearts
    // are baked into maxHp; there is no safe way to reconstruct a lesson count.
    return [{name:vitality,value:rank(s,vitality),help:'One whole heart per new rank.'},
      {name:combination,value:featRank(s),help:featRank(s)===2?'Three strikes on a streak.':'Two strikes on a streak.'}];
  }

  function start(s,die,rollDie){
    if(!s.started || s.pendingLevel || whole(s.xp,0)<target(s))return false;
    const roll=rollDie(die),con=modifier(score(s,'CON')),gain=Math.max(1,Math.ceil((roll+con)/4));
    s.xp=whole(s.xp,0)-target(s);
    s.level=levelOf(s)+1;
    s.maxHp=whole(s.maxHp,4)+gain;
    s.hp=Math.min(s.maxHp,whole(s.hp,4)+gain);
    s.pendingLevel={die,roll,con,gain,training:'alternating'};
    return true;
  }

  function skillChoices(s,defaults){
    const rows=skills.slice();
    // Retain trainable extra ranks on older saves, including Diplomacy.
    for(const name of Object.keys(s.skills||{})){
      if(name===vitality || name===combination || rows.some(([key])=>key===name))continue;
      rows.push(name==='Diplomacy'?[name,'CHA','Win trust in conversations.']:[name,null,'Train this saved skill.']);
    }
    return rows.map(([key,stat,help])=>{
      const value=whole(s.skills?.[key],defaults?.[key] ?? rank(s,key));
      const bonus=stat ? value+modifier(score(s,stat))+(root.WillowmereInventory?.skillBonus(s,key)||0) : null;
      if(key==='Alchemy')return {id:'skill/Alchemy',name:key,value,bonus,max:2,
        help:value===0?'Rank 1: brew two Mending bottles at once.':
          value===1?'Rank 2: brew two Frostward bottles at once.':'Brew two Mending or Frostward bottles at once.'};
      return {id:'skill/'+key,name:key,value,help,bonus};
    });
  }
  function choices(s){
    const kind=award(s);
    if(!kind)return [];
    if(kind==='attribute')return attributeRows(s).map(row=>({...row,id:'attribute/'+row.key}));
    const rows=skillChoices(s).filter(row=>row.max==null||row.value<row.max),old=kind==='legacy',level=levelOf(s),feat=featRank(s);
    rows.push({id:'vitality',name:vitality,value:old?null:rank(s,vitality),special:true,help:'Gain one whole heart.'});
    if((feat===0&&level>=3)||(feat===1&&level>=5)){
      rows.push({id:feat===0?'combo':'combo2',name:feat===0?combination:'Improved Combination',
        value:feat,special:true,help:(feat===0?'Two':'Three')+' strikes after two correct answers.'});
    }
    return rows;
  }

  function spend(s,level,id){
    if(levelOf(s)!==level || !s.pendingLevel)return false;
    const option=choices(s).find(row=>row.id===id);
    if(!option)return false;
    const kind=award(s),old=kind==='legacy';
    if(id.startsWith('attribute/'))s.stats={...s.stats,[option.key]:option.value+1};
    else if(id.startsWith('skill/'))s.skills={...s.skills,[option.name]:option.value+1};
    else if(id==='vitality'){
      if(!old)s.skills={...s.skills,[vitality]:option.value+1};
      s.maxHp=whole(s.maxHp,4)+4;s.hp=Math.min(s.maxHp,whole(s.hp,4)+4);
    }else{
      // This is one combat skill purchase. Its feat flag is the existing
      // combat engine's switch for that same rank; it grants no d20 bonus.
      if(!old)s.skills={...s.skills,[combination]:option.value+1};
      s.feats=[...(s.feats||[]),id];
    }
    s.lastTraining={level,kind,name:option.name};
    delete s.pendingLevel;
    return true;
  }

  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function scheduleSheet(s){
    return '<p class="wm-training-schedule">'+schedule(s).map(line=>'<span>'+escape(line)+'</span>').join('')+'</p>';
  }
  function attributeSheet(s){
    return '<dl class="wm-attributes" aria-label="Attribute scores and modifiers">'+attributeRows(s).map(row=>
      '<div><dt>'+row.name+' <small>'+row.key+'</small></dt><dd><b>'+row.value+'</b> · Modifier '+signed(row.mod)+'</dd><dd>'+row.help+'</dd></div>'
    ).join('')+'</dl>';
  }
  function specialtySheet(s){
    return specialties(s).filter(row=>row.value>0).map(row=>
      '<p class="wm-trained">'+row.name+' · Rank '+row.value+' · '+row.help+'</p>').join('');
  }
  const api={signed,modifier,score,rank,target,award,schedule,scheduleSheet,attributeRows,attributeSheet,skillChoices,specialties,specialtySheet,start,choices,spend};
  root.WillowmereTraining=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);

;

/* assets/willowmere-inventory.js */
/* Willowmere's shared, save-compatible inventory and equipment rules.
 * Pure data/model code: the village, interiors, shop and combat all use it.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereInventory=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const COLD_IRON_ID='cold-iron-sword';
  const STOCK=[
    {id:'wooden-shield',slot:'shield',name:'Wooden shield',cost:12,picture:'/assets/wooden-shield-v1.svg',detail:'Steady guard. You have 11 seconds to block.'},
    {id:'buckler',slot:'shield',name:'Buckler',cost:28,picture:'/assets/buckler.svg',detail:'7s guard. Block in 3s for a stronger strike.'},
    {id:'runed-shield',slot:'shield',name:'Runed Shield',cost:46,picture:'/assets/runed-shield.svg',detail:'8s guard. Block magic to soften the next spell.'},
    {id:'stone-sword',slot:'weapon',name:'Stone sword',cost:65,rank:1,detail:'Crude but sharper than a wooden practice blade.'},
    {id:'copper-sword',slot:'weapon',name:'Copper sword',cost:115,rank:1,detail:'Soft metal; a little better balanced than stone.'},
    {id:'worn-iron',slot:'weapon',name:'Worn iron sword',cost:190,rank:2,detail:'Pitted, serviceable iron. Torren must repair the rack first.',quest:true},
    {id:'stone-greatsword',slot:'weapon',name:'Stone greatsword',cost:145,rank:1,damage:3,quest:true,detail:'A broad slate blade. Deals ¾ heart per strike, ¼ more than a stone sword.'},
    {id:'iron-greatsword',slot:'weapon',name:'Iron greatsword',cost:260,rank:2,damage:4,quest:true,detail:'A heavy, pitted iron blade. Deals 1 heart per strike, ¼ more than a worn iron sword.'},
    {id:'old-padded',slot:'torso',name:'Old padded coat',cost:28,rank:0,detail:'Stained and repaired, mostly warmth.'},
    {id:'cracked-leather',slot:'torso',name:'Cracked leather armour',cost:70,rank:1,detail:'A few sound straps remain.'},
    {id:'rusted-mail',slot:'torso',name:'Rusted chain shirt',cost:170,rank:2,detail:'Heavy and noisy, with a few missing rings.',quest:true},
    {id:'patched-boots',slot:'boots',name:'Patched boots',cost:24,detail:'Resoled twice. +3% chance to dodge after a correct answer.'},
    {id:'hobnail-boots',slot:'boots',name:'Hobnailed boots',cost:48,detail:'Better grip on mud and stone. +6% chance to dodge after a correct answer.'},
    {id:'cloth-wraps',slot:'gauntlets',name:'Cloth hand wraps',cost:18,detail:'Protect your hands. +2% chance to guard after a correct answer.'},
    {id:'worn-gauntlets',slot:'gauntlets',name:'Worn iron gauntlets',cost:58,detail:'Dented fingers, little solid metal left.'},
    {id:'leather-greaves',slot:'greaves',name:'Leather greaves',cost:41,detail:'Strapped patches over the shins. +2% chance to dodge after a correct answer.'},
    {id:'rusty-greaves',slot:'greaves',name:'Rusted iron greaves',cost:78,detail:'One quarter-heart of protection for your legs.'},
    {id:'leather-cap',slot:'helm',name:'Stiff leather cap',cost:32,detail:'Worn but sturdy. +3% chance to guard after a correct answer.'},
    {id:'dented-helm',slot:'helm',name:'Dented iron helm',cost:85,detail:'One quarter-heart of protection for your head.'}
  ];
  const HEIRLOOMS=[{id:COLD_IRON_ID,slot:'weapon',name:'Cold iron sword',cost:340,rank:2,damage:4,heirloom:true,picture:'/assets/dressing-room/iron-greatsword.svg',detail:'Torren’s only heirloom. Cold iron can strike the Night Witness.'}];
  // Finds belong to the same save-backed equipment catalogue, but are never
  // sold by Torren or accidentally granted to a newly created character.
  const FOUND_GEAR=[
    {id:'shortbow',slot:'weapon',name:'Field shortbow',rank:0,attackMode:'ranged',detail:'Shoots road rats in either lane. As strong as a wooden sword.'},
    {id:'duke-needle',slot:'weapon',name:'Duke Gnaw’s Needle',rank:1,detail:'A wicked little blade recovered from the tavern cellar. Deals the same damage as a stone sword.'},
    {id:'whisper-ring',slot:'ring',name:'Whisper Ring',detail:'Ilya’s copper ring. Grants +1 to Spot checks while equipped.'}
  ];
  const WEAPONS=[
    {name:'Wooden sword',detail:'A rough starting weapon.',damage:1},
    {name:'Stone sword',detail:'A heavier blow than wood.',damage:2},
    {name:'Iron sword',detail:'A proper iron blade.',damage:3},
    {name:'Steel sword',detail:'Well-forged steel.',damage:4},
    {name:'Knight’s sword',detail:'A finely balanced great blade.',damage:6},
    {name:'Runeblade',detail:'An exceptional enchanted weapon.',damage:8}
  ];
  const ARMOUR=[
    {name:'Travel clothes',detail:'No extra protection.',guard:0},
    {name:'Leather armour',detail:'Reduces incoming damage by one quarter-heart.',guard:1},
    {name:'Mail armour',detail:'Reduces incoming damage by half a heart.',guard:2}
  ];
  const SLOTS=[
    {id:'shield',name:'Shield',symbol:'⛨'},
    {id:'weapon',name:'Weapon',symbol:'⚔'},
    {id:'torso',name:'Body armour',symbol:'⛨'},
    {id:'helm',name:'Head',symbol:'♜'},
    {id:'gauntlets',name:'Hands',symbol:'✥'},
    {id:'greaves',name:'Legs',symbol:'◈'},
    {id:'boots',name:'Feet',symbol:'✦'},
    {id:'ring',name:'Ring',symbol:'◉'}
  ];
  const KEEPSAKES={
    mothHearthBell:{name:'Hearth bell',symbol:'♧',picture:'/healer/moth-bell.svg',detail:'A little brass sleigh bell on a rust-red thread. A single grain of ash rattles inside.'},
    mothMoonButton:{name:'Moon-shaped button',symbol:'☾',picture:'/healer/moth-button.svg',detail:'Two holes pierce the crescent. A piece of Moth’s blue thread is still caught in one.'},
    mothHearthDrawing:{name:'Hearth drawing',symbol:'✎',picture:'/healer/moth-drawing.svg',detail:'A smudged paw marks the loose hearthstone. In the hollow behind it, someone drew a cat with both eyes shut.'},
    lastMorningLetter:{name:'Letter from the Last Morning',symbol:'✉',detail:'We heard the first bell as the sun rose. The village was already awake. Then someone shut a door, and every shadow turned at once.'},
    riverFishSoup:{name:'River fish soup',symbol:'♨',detail:'A warm bowl from Mara. Bring it to Alden, Nell or Ilya at home.'},
    riverBoot:{name:'Waterlogged boot',symbol:'◇',detail:'Fished from the Willowmere river. Far too rotten to wear.'},
    riverPearl:{name:'River pearl',symbol:'◈',detail:'A rare catch from the river, with a pale glint.'},
    riverPerch:{name:'River perch',symbol:'◁',detail:'Give it to cured Moth, or ask Mara at the Lantern Tavern to buy or cook it.'},
    searchAldenNote:{name:'Alden’s doorstep note',symbol:'✉',detail:'“Leave a saucer by the step for Moth. If he ignores it, he has probably persuaded the next house to feed him.” — Alden'},
    clayPonyWhistle:{name:'Little pony whistle',symbol:'♪',picture:'/assets/pocket-finds/whistle.svg',detail:'You blow into its tail. The stable horse whistles back.'},
    peelCrown:{name:'Orange-peel crown',symbol:'♔',picture:'/assets/pocket-finds/crown.svg',detail:'A rat-sized crown. Someone ate the jewels.'},
    paperPondFrog:{name:'Inky paper frog',symbol:'✧',picture:'/assets/pocket-finds/frog.svg',detail:'You press its back. It hops straight into your pocket.'},
    searchCopperButton:{name:'Fox-stamped copper button',symbol:'◉',picture:'/assets/pocket-finds/fox-button.svg',detail:'The fox on this coat button has lost its tail to years of polishing.'},
    searchLibraryNote:{name:'A librarian’s scrap',symbol:'✉',detail:'“Someone pressed a leaf between the pages of the bell register. I’ve put the leaf back, though it seems to have better attendance than half our readers.”'},
    searchBookClasp:{name:'Bent book clasp',symbol:'⌑',picture:'/assets/pocket-finds/book-clasp.svg',detail:'The hinge still snaps shut. A thread of red binding cloth clings to it.'},
    searchFerrymanNote:{name:'A ferryman’s letter',symbol:'✉',detail:'“The river covered the third step last night. I’ve tied the boat higher up; bring the long rope when you come.”'},
    searchRiverglass:{name:'Green riverglass',symbol:'◇',picture:'/assets/pocket-finds/riverglass.svg',detail:'A smooth piece of green glass catches the light like a little pool of water.'},
    lockpickTools:{name:'Leather roll of lockpicks',symbol:'⚿',detail:'Tools for opening barred doors. Needed to reach the healer.'},
    healerCottageMap:{name:'Map to the Healer’s Cottage',symbol:'⌖',detail:'Marks the cottage on the west side of Willowmere. Open Village Map and choose the Healer’s Cottage to see the front path and follow the road.'},
    crackedMillBell:{name:'Cracked mill bell',symbol:'♧',detail:'A strange bell found near the old mill.'},
    gardenPetal:{name:'Moonwhite petal',symbol:'❀',detail:'A fragile petal for the alchemist.'},
    gardenRoot:{name:'Black root-thread',symbol:'❧',detail:'An unsettling root-thread for the alchemist.'},
    villagerFlower:{name:'Pale garden flower',symbol:'✿',detail:'A whole flower for Nell in the west cottage.'},
    mothglassCharm:{name:'Mothglass charm',symbol:'☽',detail:'Its dim glow calms the forest: encounters build up more slowly. Always active while carried.'},
    bellkeeperCharm:{name:'Ilya’s Listening Bell',symbol:'♫',detail:'Its whisper grants +1 to forest-trail Spot checks. Always active while carried.'},
    girlPrescription:{name:'Folded potion request',symbol:'✉',picture:'/investigation-art/proof.svg',detail:'The Alchemist wrote the request. His hooked letters are clear, but the girl’s name has washed away.'},
    girlRemedy:{name:'Sealed cure for the girl',symbol:'⚗',picture:'/investigation-art/cure.svg',detail:'Carry this bottle through Oren’s cottage to the Well steps in the Well workroom.'},
    sisterCompass:{name:'Broken brass compass',symbol:'⌖',detail:'A cracked compass from Torren’s workbench. Its needle is bent.'},
    silverBookmark:{name:'Silver bookmark',symbol:'✧',detail:'A silver bookmark rescued from the House of Books.'},
    eastSoundingPlate:{name:'Well sounding plate',symbol:'♢',detail:'A bronze depth plate from Oren’s well. Three notches mark the Third Arch beneath the Lower Cistern.'},
    sluiceSeal:{name:'Sluice seal',symbol:'◇',detail:'The Warden’s seal from under the Old Mill, engraved with the same roots found beneath Garrick’s garden.'},
    millRootToken:{name:'Rubbing of the Old Mill mark',symbol:'✧',detail:'Blue marks traced beneath Garrick’s garden. They point to the sluice beneath the Old Mill waterwheel.'},
    gardenSurveySketch:{name:'Alchemist’s garden survey sketch',symbol:'⌖',detail:'An old maintenance opening is marked beneath the stone border of Garrick’s riverbank garden.'},
    libraryRootMap:{name:'Root map',symbol:'♧',detail:'A delicate map found in the locked archive.'}
  };
  const ITEMS=Object.fromEntries([...STOCK,...FOUND_GEAR,...HEIRLOOMS].map(item=>[item.id,item]));
  function bounded(value,max){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;}
  function weaponMax(s){return Math.max(bounded(s.weapon,WEAPONS.length-1),bounded(s.weaponOwnedRank,WEAPONS.length-1));}
  function armourMax(s){return Math.max(bounded(s.armor,ARMOUR.length-1),bounded(s.armourOwnedRank,ARMOUR.length-1));}
  function itemById(id){
    if(ITEMS[id])return ITEMS[id];
    let match=/^legacy-weapon-(\d+)$/.exec(id||'');
    if(match&&WEAPONS[+match[1]])return {id,slot:'weapon',name:WEAPONS[+match[1]].name,detail:WEAPONS[+match[1]].detail,rank:+match[1],legacy:true};
    match=/^legacy-torso-(\d+)$/.exec(id||'');
    if(match&&ARMOUR[+match[1]])return {id,slot:'torso',name:ARMOUR[+match[1]].name,detail:ARMOUR[+match[1]].detail,rank:+match[1],legacy:true};
    return null;
  }
  function owns(s,id){
    const item=itemById(id);if(!item||!s||typeof s!=='object')return false;
    if(item.legacy)return item.slot==='weapon'?item.rank<=weaponMax(s):item.rank<=armourMax(s);
    return !!(s.shopOwned&&s.shopOwned[id]);
  }
  function wornId(s,slot){
    const equipped=s&&s.shopEquip||{},extra=s&&s.equipment||{};
    const variant=equipped[slot]||(slot==='weapon'?s&&s.weaponVariant:slot==='torso'?s&&s.armourVariant:extra[slot]);
    const item=itemById(variant);
    if(item&&item.slot===slot&&owns(s,variant))return variant;
    if(slot==='weapon')return 'legacy-weapon-'+bounded(s&&s.weapon,WEAPONS.length-1);
    if(slot==='torso')return 'legacy-torso-'+bounded(s&&s.armor,ARMOUR.length-1);
    return null;
  }
  function weaponDamage(s){
    const item=itemById(wornId(s,'weapon'));
    return item?.damage??WEAPONS[item?.rank??0].damage;
  }
  // Possession alone never enables a block. Read both historical equipment
  // fields through the same ownership-checked rule used by Pack and Torren.
  function canFightNightWitness(s){return wornId(s,'weapon')===COLD_IRON_ID;}
  const torrenForgeJobIds=Object.freeze(['hinge','shoe','hook']);
  function torrenForgeRapport(s){
    // Both old paid orders and their newer finish animations record real work.
    // Count each recognizable job once, never a repeat or the stock repair.
    return torrenForgeJobIds.filter(id=>s?.torrenForgeOrders?.[id]===true||s?.torrenForgeFinishes?.[id]===true).length;
  }
  function coldIronOfferReady(s){
    return !!s?.story?.outfitterQuestComplete&&!s.testKit&&torrenForgeRapport(s)===torrenForgeJobIds.length&&!owns(s,COLD_IRON_ID);
  }
  function buyColdIron(s){
    const blade=itemById(COLD_IRON_ID),gold=Number(s?.gold);
    if(!coldIronOfferReady(s)||!Number.isFinite(gold)||gold<blade.cost)return false;
    s.gold=gold-blade.cost;
    s.shopOwned={...s.shopOwned,[COLD_IRON_ID]:true};
    return equip(s,COLD_IRON_ID);
  }
  function hasEquippedShield(s){return wornId(s,'shield')!==null;}
  function ownedGear(s){
    const gear=[...WEAPONS.map((_,i)=>itemById('legacy-weapon-'+i)).filter(i=>owns(s,i.id)),
      ...ARMOUR.map((_,i)=>itemById('legacy-torso-'+i)).filter(i=>owns(s,i.id)),
      ...[...STOCK,...HEIRLOOMS].filter(i=>owns(s,i.id)),
      ...FOUND_GEAR.filter(i=>owns(s,i.id))];
    return gear.map(item=>({...item,equipped:wornId(s,item.slot)===item.id}));
  }
  // The single-fish save used riverPerch:true. Keep that flag for old game pages.
  function perchCount(s){
    if(s?.inventory?.riverPerch!==true)return 0;
    const n=s.inventory.riverPerchCount;
    return Number.isSafeInteger(n)&&n>=2?n:1;
  }
  function changePerch(s,delta){
    if(!s||typeof s!=='object'||!Number.isSafeInteger(delta))return false;
    const n=perchCount(s)+delta;
    if(!Number.isSafeInteger(n)||n<0||!delta)return false;
    s.inventory={...s.inventory};
    if(n>0)s.inventory.riverPerch=true;else delete s.inventory.riverPerch;
    if(n>1)s.inventory.riverPerchCount=n;else delete s.inventory.riverPerchCount;
    return true;
  }
  const provisions={'riverSalmon': 'River salmon', 'riverClam': 'River clam', 'gardenVegetables': 'Garden vegetables', 'crowMeat': 'Crow meat', 'burdockRoot': 'Burdock root', 'wildMint': 'Wild mint', 'chamomile': 'Chamomile', 'pineResin': 'Pine resin'};
  function ingredientCount(s,key){
    if(key==='riverPerch')return perchCount(s);
    if(!Object.hasOwn(provisions,key))return 0;
    const n=s.inventory?.[key];
    return n===true?1:Number.isSafeInteger(n)&&n>0?n:0;
  }
  function changeIngredient(s,key,delta){
    if(key==='riverPerch')return changePerch(s,delta);
    if(!Object.hasOwn(provisions,key)||!Number.isSafeInteger(delta))return false;
    const n=ingredientCount(s,key)+delta;
    if(!Number.isSafeInteger(n)||n<0)return false;
    s.inventory={...s.inventory};
    if(n)s.inventory[key]=n;else delete s.inventory[key];
    return true;
  }
  function keepsakes(s){
    return Object.keys(s&&s.inventory||{}).filter(key=>s.inventory[key]===true||ingredientCount(s,key)>0).map(key=>{
      const info=KEEPSAKES[key]||(provisions[key]?{name:provisions[key],symbol:"♧",detail:key==='pineResin'||key==='burdockRoot'?"A forest ingredient for the Alchemist.":"An ingredient for Mara at the Lantern Tavern."}:null)||{name:key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase()),symbol:'◇',detail:'An item from your adventures.'};
      const quantity=ingredientCount(s,key)||1;
      return {id:key,...info,...(quantity>1?{name:info.name+' ×'+quantity}:{})};
    });
  }
  function remember(s){s.weaponOwnedRank=weaponMax(s);s.armourOwnedRank=armourMax(s);}
  function equip(s,id){
    if(!owns(s,id))return false;
    const item=itemById(id);if(!item)return false;
    remember(s);
    if(!s.shopEquip||typeof s.shopEquip!=='object')s.shopEquip={};
    if(!s.equipment||typeof s.equipment!=='object')s.equipment={};
    if(item.slot==='weapon'){
      s.weapon=item.rank;
      if(item.legacy){delete s.weaponVariant;delete s.shopEquip.weapon;}
      else{s.weaponVariant=id;s.shopEquip.weapon=id;}
    }else if(item.slot==='torso'){
      s.armor=item.rank;
      if(item.legacy){delete s.armourVariant;delete s.shopEquip.torso;}
      else{s.armourVariant=id;s.shopEquip.torso=id;}
    }else{s.shopEquip[item.slot]=id;s.equipment[item.slot]=id;}
    return true;
  }
  function unequip(s,slot){
    if(!SLOTS.some(item=>item.id===slot))return false;
    if(slot==='weapon')return equip(s,'legacy-weapon-0');
    if(slot==='torso')return equip(s,'legacy-torso-0');
    remember(s);
    if(s.shopEquip)delete s.shopEquip[slot];
    if(s.equipment)delete s.equipment[slot];
    return true;
  }
  function skillBonus(s,skill){return skill==='Spot'&&wornId(s,'ring')==='whisper-ring'?1:0;}
  // Low-tier finds have a small purpose before the player can afford iron.
  // This bonus affects the post-answer guard/dodge roll, never math difficulty
  // or damage, and is bounded so quick thinking remains the strongest defence.
  function evasionBonus(s){
    const boots=wornId(s,'boots');
    const bonus=(boots==='hobnail-boots'?.06:boots==='patched-boots'?.03:0)+
      (wornId(s,'gauntlets')==='cloth-wraps'?.02:0)+
      (wornId(s,'greaves')==='leather-greaves'?.02:0)+
      (wornId(s,'helm')==='leather-cap'?.03:0);
    return Math.min(.14,bonus);
  }
  return {STOCK,HEIRLOOMS,FOUND_GEAR,WEAPONS,ARMOUR,SLOTS,KEEPSAKES,itemById,owns,wornId,weaponDamage,canFightNightWitness,buyColdIron,torrenForgeRapport,coldIronOfferReady,COLD_IRON_ID,hasEquippedShield,ownedGear,keepsakes,ingredientCount,changeIngredient,perchCount,changePerch,equip,unequip,weaponMax,armourMax,skillBonus,evasionBonus};
});

;

/* assets/clarity-potion.js */
/* One earned bottle or primed charge at a time, scoped to a saved hero. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereClarity=api;
})(typeof window==='undefined'?null:window,function(){
  'use strict';
  const KEY='clarityPotion', ORIGIN='willowmere-first-battle-origin';
  function status(s){
    const p=s?.[KEY];
    return {bottle:p?.bottle===true,primed:p?.primed===true,
      active:typeof p?.active==='string'?p.active:''};
  }
  function earn(s){
    const p=status(s);
    if(!s||s.testKit||p.bottle||p.primed)return false;
    s[KEY]={...p,bottle:true};
    return true;
  }
  function drink(s){
    const p=status(s);
    if(!s||s.testKit||!p.bottle||p.primed)return false;
    s[KEY]={...p,bottle:false,primed:true};
    return true;
  }
  function ticket(saveKey,search,storage){
    try{
      const params=new URLSearchParams(search), id=params.get('adventure');
      const stamp=JSON.parse(storage.getItem(ORIGIN)||'null');
      if(id&&id.length<=96&&params.get('villageEncounter')==='crow'&&!params.has('debug')&&
          params.get('qa')!=='1'&&Array.isArray(stamp)&&stamp[0]===saveKey&&stamp[1]==='crow'&&
          stamp[2]===id&&stamp[3]===true)return id;
    }catch(e){}
    return '';
  }
  function encounter(s,token){
    if(!token||!s||s.testKit)return {aided:false,spent:false};
    const p=status(s);
    if(p.active===token)return {aided:true,spent:false};
    if(!p.primed)return {aided:false,spent:false};
    s[KEY]={...p,primed:false,active:token};
    return {aided:true,spent:true};
  }
  function settle(s,token){
    const p=status(s);
    if(!token||p.active!==token)return;
    s[KEY]={...p,active:''};
  }
  return Object.freeze({status,earn,drink,ticket,encounter,settle});
});

;
