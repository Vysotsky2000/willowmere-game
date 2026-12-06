/* One walking scene for the workshop and its four adjoining rooms. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const profiles = window.WillowmereProfiles, key = profiles.saveKey();
  const state = window.WillowmereChaseState, quest = window.WillowmereWorkshopQuest;
  const objects = window.WillowmereWorkshopObjects, levels = window.WillowmereSearchRooms;
  const params = new URLSearchParams(location.search);
  const room = params.get('room') || 'workshop', main = room === 'workshop';
  const from = params.get('from') || params.get('return');
  // The replay is a private, per-tab copy. Nothing in it writes the real profile.
  const replayKey = key + ':alchemist-chase-replay';
  const real = () => {
    try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; }
  };
  const eligible = state.canReplay;
  const wantsReplay = params.get('replay') === '1';
  function replaySave(){
    try { return JSON.parse(sessionStorage.getItem(replayKey) || 'null'); } catch { return null; }
  }
  const original = real();
  const replayMode = wantsReplay && state.canResumeReplay(original,replaySave());
  const parkedReplay = !wantsReplay && state.canResumeReplay(original,replaySave());
  if (wantsReplay && !replayMode){ location.replace('./'); return; }
  function roomURL(target, previousRoom){
    const query = new URLSearchParams();
    if (replayMode) query.set('replay','1');
    if (target !== 'workshop') query.set('room',target);
    if (previousRoom) query.set('from',previousRoom);
    return './' + (query.size ? '?' + query.toString() : '');
  }
  function read(){ return replayMode ? replaySave() || {} : real(); }
  let save = read(), progress = state.status(save);
  if (!window.WillowmereCampaign.canEnter(original,'alchemistWorkshop')){
    location.replace('/village-2d/'); return;
  }
  const escapedFromRefuge=room==='refuge'&&progress.beat==='cellar'&&state.bellRetries(save);
  if ((!main && !Object.hasOwn(levels,room)) || (!escapedFromRefuge&&!state.roomOpen(save,room))){
    location.replace(roomURL('workshop')); return;
  }
  function refresh(s){save = s; progress = state.status(s);}
  function change(action){
    if (profiles.saveKey() !== key) return false;
    const s = read();
    if (!action(s)){refresh(s); return false;}
    try {
      if (replayMode){s.alchemistReplayRoom=room;sessionStorage.setItem(replayKey,JSON.stringify(s));}
      else {
        localStorage.setItem(key,JSON.stringify(s));

      }
      refresh(s); return true;
    } catch {return false;}
  }
  // History may restore a frozen combat HUD after this hero advanced in another room.
  addEventListener('pageshow',e=>{if (e.persisted) location.reload();});
  addEventListener('storage',e=>{
    if (replayMode || e.key!==key) return;
    const updated=real(), before=progress;
    refresh(updated);
    if ((before.beat!==progress.beat || before.step!==progress.step) &&
        (window.WillowmereChasePuzzles.combat || window.WillowmereChaseReveal.active)) location.reload();
  });
  if (!replayMode && (save.story?.alchemistSearch?.rescued || save.story?.alchemistWorkshopComplete) &&
      (!save.story?.alchemistWorkshopComplete || !save.inventory?.gardenSurveySketch)){
    change(s => {
      if (!state.recoverSketch(s)) return false;
      window.WillowmereBadgeProgress?.story(s,'garden-cartographer'); return true;
    });
  }
  const scene = main ? null : levels[room];
  const nav = main ? window.WillowmereWorkshopMovement : window.WillowmereWorkshopMovement.create(scene.layout);
  const canvas = $('scene'), g = canvas.getContext('2d',{alpha:false});
  const map = new Image(), atlas = new Image();
  atlas.src='/assets/hero-walk-painterly-v1.webp';
  const sceneKey = replayMode ? replayKey : key;
  const positionKey = sceneKey + ':workshop:' + room;
  const cellarDoor = window.WillowmereChaseActors.exit('cellar');
  const arrival = main ? objects[from] : room === 'cellar' && from === 'refuge' ? cellarDoor : null;
  let saved = main ? save.alchemistWorkshopPosition : null;
  if (!main && !from && !params.has('enter')){
    try {saved = JSON.parse(sessionStorage.getItem(positionKey));} catch {}
  }
  const spawn = arrival || saved;
  const hero = {...(spawn && nav.walkable(spawn.x,spawn.y) ? spawn : main ? objects.spawn : scene.spawn)};
  const faces = {north:'up',south:'down',east:'right',west:'left'};
  hero.face = faces[hero.face] || hero.face || 'up';
  if (from || params.has('enter')) history.replaceState(null,'',roomURL(room));
  const camera = {x:hero.x,y:hero.y};
  const height = main ? 178 : room === 'glass' ? 209 : 213;
  const actors = window.WillowmereChaseActors.create({
    room,nav,points:objects,from,key:sceneKey,
    onAlarm:()=>change(s=>state.solve(s,'glass'))
  });
  const puzzles = window.WillowmereChasePuzzles, reveal = window.WillowmereChaseReveal;
  const foreground = window.WillowmereAlchemistForeground;
  const effects = window.WillowmereChaseEffects.create(nav);
  const panel = $('discovery'), trail = $('trail'), interact = $('interact');
  const trailTitle = document.createElement('span'); trail.append(trailTitle);
  const hint = $('hint'), back = $('leave'), garden = $('find-garden'), replayButton = $('replay-chase');
  const glassButton = $('go-glass'), helpButton = $('workshop-help'), brewButton = $('brew-potion');
  const keys = new Set(), direction = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
  let route = [], destination = null, pointer = null, ready = false, previous = 0, zoom = .55;
  let layers = [], nearest = null, primary = null, lastPersist = 0;
  let queuedAttack = null, readyToCastAt = null, followRetreat = false;
  let toastUntil = 0, toastText = '', bellCheck = false, pendingBellSave = null;
  const joystick = window.WillowmereIndoorJoystick.attach($('joystick'),(x,y)=>{if (x || y) cancelRoute();});
  const locationName = main ? 'Alchemist’s Workshop' : scene.name;
  $('room-name').textContent = locationName + (replayMode ? ' · Replay' : '');
  replayButton.textContent = replayMode ? 'Exit replay' : parkedReplay ? 'Resume the chase' : 'Replay the chase';
  document.title = 'Willowmere · '+locationName;
  canvas.dataset.room = room;
  function blocked(){return !!document.querySelector(".brew-book[open]") || panel.open || bellCheck || askedRoll || puzzles.active || reveal.active || !!document.querySelector('.wmi-veil:not([hidden])');}
  let musicScene='';
  function updateMusicScene(combat){
    const next=puzzles.active&&!combat?'puzzle':'alchemist-workshop';
    const music=window.WillowmereBattleMusic;
    if(!music||next===musicScene)return;
    musicScene=next;music.start(next);
  }
  function cancelRoute(){route = []; destination = null;}
  function stop(){cancelRoute(); keys.clear(); joystick.reset(); pointer = null;}
  function note(message){toastText = message; toastUntil = performance.now() + 2300;}
  function persist(){
    if (profiles.saveKey() !== key || !ready || exitingReplay) return;
    const position = {x:Math.round(hero.x),y:Math.round(hero.y),face:hero.face};
    if (main) change(s=>{s.alchemistWorkshopPosition=position; return true;});
    else {
      try {sessionStorage.setItem(positionKey,JSON.stringify(position));} catch {}
      if (replayMode) change(()=>true);
    }
  }
  function travel(to){
    persist();
    if (to === 'village' || to === 'garden'){
      location.assign('/village-2d/' + (to === 'garden' ? '?route=garrick-cottage' : '')); return;
    }
    if (!state.roomOpen(read(),to)) return;
    location.assign(roomURL(to,room));
  }
  const parentRoom = main ? 'village' : room === 'refuge' ? 'cellar' : 'workshop';
  back.textContent = main ? '↶ Village' : room === 'refuge' ? '↶ Cellar' : '↶ Workshop';
  back.onclick = ()=>travel(parentRoom);
  let exitingReplay = false;
  function exitReplay(){
    // pagehide must not write a position after the temporary save is removed.
    exitingReplay = true;
    try { sessionStorage.removeItem(replayKey); } catch {}
    location.replace('./');
  }
  replayButton.onclick = () => {
    if (replayMode){ exitReplay(); return; }
    const s = real();
    if (!eligible(s)) return;
    const draft=replaySave();
    if (state.canResumeReplay(s,draft)){
      const lastRoom=draft.alchemistReplayRoom;
      const resumeIn=lastRoom==='refuge'&&state.status(draft).beat==='cellar'&&state.bellRetries(draft)?'cellar':
        Object.hasOwn(levels,lastRoom) && state.roomOpen(draft,lastRoom) ? lastRoom : 'workshop';
      exitingReplay=true;
      location.replace('./?replay=1' + (resumeIn==='workshop'?'':'&room='+resumeIn));
      return;
    }
    const next=state.createReplay(s);
    if (!next) return;
    try {
      sessionStorage.removeItem(replayKey+':glass-active-seconds');
      for (const id of Object.keys(levels)) sessionStorage.removeItem(replayKey+':workshop:'+id);
      sessionStorage.setItem(replayKey,JSON.stringify(next));
    } catch { note('Replay could not start.'); return; }
    exitingReplay = true;
    location.replace('./?replay=1');
  };
  function closeSketch(toGarden){
    if (replayMode){ exitReplay(); return true; }
    if (state.status(read()).beat === 'sketch' && !change(state.dismissSketch)) return false;
    if (toGarden) travel('garden');
    return true;
  }
  function openSketch(){
    stop();
    const story=read().story;
    if(story?.gardenRootsComplete||story?.sluiceWardenDefeated){
      reveal.showSketch({actionLabel:'Put away the sketch',onAction:()=>closeSketch(false)});
      return;
    }
    reveal.showSketch({actionLabel:'Go to Garrick’s Cottage',onAction:()=>closeSketch(true),onExplore:()=>closeSketch(false)});
  }
  garden.onclick = openSketch;
  const bellHandoff={
    sketchActionLabel:replayMode?'Finish replay':undefined,
    onHandoff:()=>closeSketch(true),onExplore:()=>closeSketch(false)
  };
  function openBell(){
    stop();
    if(pendingBellSave){pendingBellSave();return;}
    reveal.open({...bellHandoff,onOffer:tryTrust});
  }
  function tryTrust(){
    const initial=read(), attempt=state.bellRetries(initial);
    if(bellCheck||state.status(initial).beat!=='bell')return;
    bellCheck=true;
    const bonus=Math.floor(((Number(initial.stats?.CHA)||10)-10)/2)+(Number(initial.skills?.Diplomacy)||0);
    function settle(result){
      const live=read();
      if(profiles.saveKey()!==key||state.status(live).beat!=='bell'||state.bellRetries(live)!==attempt){
        bellCheck=false;pendingBellSave=null;refresh(live);if(panel.open)panel.close();return;
      }
      const accepted=change(s=>{
        if(state.bellRetries(s)!==attempt)return false;
        if(!result.success)return state.failBell(s,attempt);
        if(!state.rescue(s))return false;
        if(!replayMode)window.WillowmereBadgeProgress?.story(s,'garden-cartographer');
        return true;
      });
      if(!accepted){
        pendingBellSave=()=>settle(result);
        populate('Could not save the check','Try again to keep this roll.');
        choice('Retry save',pendingBellSave);return;
      }
      bellCheck=false;pendingBellSave=null;
      if(panel.open)panel.close();
      if(result.success)reveal.showThanks(bellHandoff);
      else {
        actors.escape('bell','cellar');followRetreat=actors.busy;
        note('He bolts! Follow him to the cellar.');
      }
    }
    window.WillowmereSkillChallenge.openQuick({
      title:'Charisma · Earn his trust',description:'Solve the math to help him trust you.',
      skillName:'Charisma',skillBonus:bonus,dc:11,labels:['He trusts you','He bolts again'],
      onComplete:settle,onCancel:()=>{bellCheck=false;canvas.focus({preventScroll:true});}
    });
  }
  function startPuzzle(beat){
    stop();queuedAttack=null;readyToCastAt=null;
    const who=actors.position;
    if (who) hero.face=who.x<hero.x?'left':'right';
    const gear=window.WillowmereInventory;
    const shield=gear.itemById(gear.wornId(read(),'shield'));
    // Charge the rune in the same write as the successful answer. A reload
    // during the ricochet cannot give the same answer a second protection.
    function advance(s,action,blocked){
      if (!action(s)) return false;
      if (blocked && gear.wornId(s,'shield')==='runed-shield' && (replayMode || !s.alchemy?.frostward))
        (s.potionGuard ||= {}).charged=true;
      return true;
    }
    let streak=null;
    puzzles.open(beat,{
      step:progress.step,shield,
      runeReady:()=>shield?.id==='runed-shield' && (replayMode || !read().alchemy?.frostward),
      onSplash:step=>{
        let message='';
        const saved=change(s=>{
          const p=state.status(s);
          if(p.beat!==beat || p.step!==step)return false;
          const combat=s.potionGuard ||= {};
          const volley=beat+'-'+step;
          if(combat.lastSplash===volley || !(s.hp>1))return false;
          combat.lastSplash=volley;
          if(combat.charged){combat.charged=false;message='Runes softened the splash.';}
          else if(!replayMode && alchemy.absorb(s,1)===0)message='Frostward softened the splash. Ward spent.';
          else {s.hp--;message='Splash · −¼ heart.';}
          return true;
        });
        return saved ? message : '';
      },
      onStep:(next,blocked)=>change(s=>advance(s,hero=>state.advanceStep(hero,beat,next),blocked)),
      saveWin:blocked=>change(s=>{
        if(!advance(s,hero=>state.solve(hero,beat),blocked))return false;
        if(!replayMode && !state.bellRetries(s) && window.WillowmereSixWin?.gameMode(location.search))
          streak=window.WillowmereSixWin.record(s,'chase-'+beat,1);
        return true;
      }),
      streakPanel:()=>window.WillowmereSixWin?.panel(streak),
      onSuccess:()=>{
        actors.escape(beat,progress.beat);
        followRetreat=actors.busy;
        return true;
      }
    });
  }
  const attackRoom={catch1:'glass',catch2:'workshop',attic:'attic',cellar:'cellar',refuge:'refuge'};
  function readyAttack(now){
    const beat=progress.beat;
    if (attackRoom[beat]!==room || actors.busy || !actors.position || blocked()) return;
    const who=actors.position;
    const distance=Math.hypot(who.x-hero.x,who.y-hero.y);
    if (queuedAttack!==beat){
      if (room!=='glass' && (distance>235 || !nav.segmentOpen(hero.x,hero.y,who.x,who.y))) return;
      queuedAttack=beat;cancelRoute();
    }
    if (!actors.prepareCast(hero)) return;
    readyToCastAt ??= now;
    // The camera finds both hands before the glass leaves his fingers.
    if (now-readyToCastAt>=320) startPuzzle(beat);
  }
  function populate(title,text,image){
    stop();
    $('discovery-title').textContent = title;
    $('description').textContent = text;
    const art = $('detail'); art.hidden = !image;
    if (image){art.src = image; art.alt = title;}
    $('vial-chart').hidden = true; $('choices').replaceChildren();
    $('repair-receipt').hidden=true;$('repair-receipt').replaceChildren();
    if (!panel.open) panel.showModal();
  }
  panel.querySelector('.dismiss').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{if(pendingBellSave)bellCheck=false;canvas.focus({preventScroll:true});});
  function choice(label,act){
    const button=document.createElement('button'); button.textContent=label; button.onclick=act; $('choices').append(button);
  }
  glassButton.onclick = () => approach(door('glass',objects.glass));
  helpButton.onclick = () => {
    if (replayMode || !(progress.beat==='done'||askable()) || (!save.story?.alchemistSearch?.rescued&&!askable())) return;
    populate('Help the alchemist','Pick a repair or ask about his antidote.',objects.props?.find(p=>p.id==='alembic')?.art);
    choice('Antidote recipe',()=>{panel.close();approach({...objects.bench,type:'antidote'});});
    for (const [label,beat] of [
      ['Catch the spilled extract','catch2'], ['Brace the attic rack','attic'],
      ['Drain the cellar valve','cellar'], ['Fix the refuge winch','refuge']
    ]) choice(label+(window.WillowmereRepairPayoff.done(save,beat)?' · Practice':''),()=>{
      panel.close();
      let result=null,before=null,after=null,earnedTrust=false;
      const rewards=window.WillowmereVictoryRewards;
      puzzles.open(beat,{workshopHelp:true,resultText:window.WillowmereRepairPayoff.actions[beat].done,
        commitRepair(){
          return change(s=>{
            before=rewards.snapshot(s);
            result=window.WillowmereRepairPayoff.earn(s,beat);
            if(!result)return false;
            if(memory?.available(s,'alchemist')&&!memory.helped(s)){
              (s.story.girlTrail||={}).workshopHelp=true;
              earnedTrust=true;
            }
            after=rewards.snapshot(s);
            return true;
          });
        },
        onRepairSettled(){
          if(!result||profiles.saveKey()!==key)return;
          populate(result.done,result.earned?result.thanks:'Already repaired. No extra reward for practice.');
          if(result.earned){
            const receipt=$('repair-receipt');receipt.hidden=false;
            receipt.innerHTML=rewards.panel(before,after);
            receipt.querySelector('.vr-rewards').setAttribute('aria-label','Repair rewards');
            const image=window.WillowmereAppearance.atlas(save,atlas);
            const w=image?.naturalWidth/4,h=image?.naturalHeight/3;
            rewards.animate(receipt,w&&h?{image,rect:[0,0,w,h]}:null);
          }
          choice('Back to the workshop',()=>{
            panel.close();if(earnedTrust)note('He will talk about the girl now.');
          });
        }
      });
    });
  };
  const memory=window.WillowmereMemoryTrail, girlButton=$('ask-workshop-girl');
  const askable=()=>main&&!replayMode&&memory?.available(save,'alchemist')&&['done','sketch'].includes(progress.beat);
  let askedRoll=false;
  function showConfession(){
    populate('The alchemist',memory.route.alchemist,memory.picture);
    choice('Where did she go?',()=>{
      populate('The alchemist',memory.route.alchemistLead,memory.picture);
      choice('Follow her trail',()=>panel.close());
    });
  }
  function confess(){
    if(!change(s=>memory.mark(s,'alchemist'))){
      populate('The alchemist','That clue couldn’t save.',memory.picture);
      choice('Try again',confess);return;
    }
    showConfession();
  }
  function askAboutGirl(){
    if(!askable()||askedRoll)return;
    const fresh=read();
    if(memory.asked(fresh,'alchemist')){showConfession();return;}
    if(memory.helped(fresh)){confess();return;}
    populate('The alchemist','A girl? I don’t want to talk about her.',memory.picture);
    choice('Please. I need to find her · Diplomacy',()=>{
      panel.close();askedRoll=true;
      const s=read(),bonus=(Number(s.skills?.Diplomacy)||0)+Math.floor(((Number(s.stats?.CHA)||10)-10)/2);
      window.WillowmereSkillChallenge.openQuick({
        title:'Ask about the girl',description:'Give him a reason to trust you.',
        skillName:'Diplomacy',skillBonus:bonus,dc:11,labels:['He opens up','He isn’t ready'],
        onComplete:r=>{
          askedRoll=false;
          if(r.success){confess();return;}
          populate('The alchemist','Help me set the workshop right. Then I’ll tell you what I saw.',memory.picture);
          choice('Help the alchemist',()=>helpButton.onclick());
        },
        onCancel:()=>{askedRoll=false;}
      });
    });
    choice('Help him first',()=>helpButton.onclick());
  }
  girlButton.onclick=askAboutGirl;
  const alchemy = window.WillowmereAlchemy;
  const canBrew = () => main && !replayMode && alchemy.trusted(save);
  function openBrewing(recipe){
    stop();
    if (canBrew()) window.WillowmereBrewing.open({key,read,change},recipe);
  }
  brewButton.onclick = () => approach({...objects.bench,type:'brew'});
  function bench(){
    if (quest.measured(read())){
      populate('The measuring bench','Twelve millilitres of blue extract.',objects.props?.find(p=>p.id==='alembic')?.art);
      return;
    }
    populate('Measure the extract','How many mL in all?');
    const chart=$('vial-chart'); chart.hidden=false; chart.replaceChildren();
    chart.setAttribute('role','img');chart.setAttribute('aria-label','3 vials, 4 mL in each.');
    for (let i=0;i<quest.recipe.vials;i++){
      const unit=document.createElement('span'), vial=document.createElement('i'); unit.className='vial-unit';
      for (let j=0;j<quest.recipe.volume;j++){const tick=document.createElement('b');tick.className='vial-tick';vial.append(tick);}
      unit.append(vial,quest.recipe.volume+' mL'); chart.append(unit);
    }
    for (const n of quest.recipe.choices) choice(n+' mL',()=>{
      if (n!==quest.recipe.vials*quest.recipe.volume){$('description').textContent='Try again. Add the three vials.';return;}
      if (!change(s=>quest.answer(s,n)!=='incorrect')){$('description').textContent='Could not save. Try again.';return;}
      populate('The measuring bench','Twelve millilitres. The extract turns blue.'); choice('Step back',()=>panel.close());
    });
  }
  const doors={glass:'Enter the glass room',attic:'Climb to the attic',cellar:'Go down to the cellar',refuge:'Enter the hidden room',workshop:'Back to workshop',village:'Leave workshop'};
  const contactLabel={catch1:'Approach the alchemist',catch2:'Follow the alchemist',attic:'Follow the alchemist',cellar:'Follow the alchemist',refuge:'Approach the alchemist',bell:'Ring Ilya’s bell'};
  const text={
    glass:main?'Violet light spills through the open door.':'Move your torch past the panes.',
    catch1:main?'He’s in the glass room.':'He raises a blue vial.',catch2:'Blue drops lead behind the bench.',
    attic:room==='attic'?'He lights an ember vial.':'The upstairs door swings on its hinges.',
    cellar:room==='cellar'?'He raises a frost vial.':'Frost creeps down the cellar steps.',
    refuge:room==='refuge'?'He’s cornered. He raises another vial.':'Cold light seeps under the hidden door.',bell:'The last vial trembles in his hand.',
    sketch:'He holds out his sketch.',done:'The alchemist is safe.'
  };
  function unlocked(id){
    if (id==='village' || id==='workshop' || id==='glass') return true;
    return state.roomOpen(save,id) && actors.doorOpen(id,true)>.65;
  }
  function door(id,p){return {...p,id,type:'door',label:doors[id]};}
  function contacts(){
    const beat=progress.beat;
    const available=main ? [
      door('glass',objects.glass),door('attic',objects.attic),door('cellar',objects.cellar),door('village',objects.exit),
      {...objects.bench,id:'bench',label:quest.measured(save)?'Inspect the bench':'Measure the extract',type:'bench'},
      ...(objects.props || []).map(p=>({...p,type:'prop'}))
    ] : [door(parentRoom,scene.bottom)];
    if (room==='cellar' && state.roomOpen(save,'refuge')) available.push(door('refuge',cellarDoor));
    const npcHere = (main && beat==='catch2') || (room==='glass' && beat==='catch1') || (room===beat && ['attic','cellar','refuge'].includes(room)) || (room==='refuge' && beat==='bell');
    if (npcHere && !actors.busy){
      const feet=actors.target(beat);
      if (feet) available.unshift({...feet,id:beat,type:'person',label:contactLabel[beat]});
    }
    return available;
  }
  function nextTarget(all){
    if (actors.busy) return null;
    const person=all.find(p=>p.type==='person'); if (person) return person;
    const beat=progress.beat;
    if (beat==='done' || beat==='sketch' || (room==='glass' && beat==='glass')) return null;
    let to=parentRoom;
    if (main) to=(beat==='glass'||beat==='catch1')?'glass':beat==='attic'?'attic':'cellar';
    if (room==='cellar' && ['refuge','bell'].includes(beat)) to='refuge';
    const target=all.find(p=>p.id===to);
    if(target&&room==='refuge'&&beat==='cellar'&&state.bellRetries(save)) return {...target,label:'Follow him to the cellar'};
    return target;
  }
  function use(p){
    if (!p || blocked() || !ready) return;
    cancelRoute();
    if (p.type==='door'){
      if (!unlocked(p.id)){note('The door is locked.'); return;}
      travel(p.id);return;
    }
    if (p.type==='brew' || p.type==='antidote'){openBrewing(p.type);return;}
    if (p.type==='bench'){bench();if(canBrew()) choice('Brew a potion',()=>{panel.close();openBrewing();});return;}
    if (p.type==='prop'){populate(p.label,p.text,p.art);return;}
    if (p.type==='person' && !actors.busy && p.id===state.status(read()).beat){
      hero.face=Math.abs(hero.x-p.x)>35?(hero.x>p.x?'left':'right'):(hero.y>p.y?'up':'down');
      if (p.id==='bell') openBell();
      else queuedAttack=p.id;
    }
  }
  function approach(p){
    if (!p || blocked()) return;
    const person=p.type==='person', distance=Math.hypot(p.x-hero.x,p.y-hero.y);
    if (person ? distance>70 && distance<=114 && Math.abs(hero.x-p.x)>=60 : distance<76){use(p);return;}
    // Approach the speaker's side. In the narrow loft a diagonal or a step below
    // him may be the only spot wide enough for both painted figures.
    const options=person ? [[-100,10],[100,10],[-78,53],[78,53],[-55,82],[55,82],[0,97],[0,-97]]
      .map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(q=>nav.walkable(q.x,q.y))
      .sort((a,b)=>Math.abs(b.x-p.x)-Math.abs(a.x-p.x) ||
        Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y)) : [p];
    for (const stopAt of options){
      const path=nav.findPath(hero,stopAt);
      if (path){route=path;destination={point:p,stopAt};return;}
    }
    if (distance<117) use(p);
  }
  trail.onclick=()=>approach(primary);
  interact.onclick=()=>{if (nearest?.type==='person') approach(nearest); else use(nearest);};
  function updateHud(w,h,now){
    const all=contacts(); primary=nextTarget(all);
    const near=all.map(p=>({p,d:Math.hypot(p.x-hero.x,p.y-hero.y)})).filter(a=>a.d<=(a.p.type==='person'?115:89));
    nearest=near.find(a=>a.p.type==='person')?.p || near.sort((a,b)=>a.d-b.d)[0]?.p || null;
    const busy=blocked(), guide=primary && !busy && nearest?.id!==primary.id;
    interact.hidden=busy || !nearest;
    if (nearest){
      const locked=nearest.type==='door' && ['attic','cellar'].includes(nearest.id) && !unlocked(nearest.id);
      const label=locked?(nearest.id==='attic'?'Attic · locked':'Cellar · locked'):nearest.label;
      if(interact.textContent!==label) interact.textContent=label;
      interact.dataset.place=nearest.id;
    } else delete interact.dataset.place;
    const opening = main && ['glass','catch1'].includes(progress.beat);
    glassButton.hidden = busy || !opening;
    brewButton.hidden = busy || !canBrew();
    girlButton.hidden=busy||!askable();
    helpButton.hidden = busy || !main || replayMode || progress.beat !== 'done' || !save.story?.alchemistSearch?.rescued;
    trail.hidden=!guide || opening;
    if (guide && !opening){
      let x=(primary.x-camera.x)*zoom+w/2,y=(primary.y-camera.y)*zoom+h/2+6;
      let marker=primary.type==='person'?'Alchemist':primary.id==='glass'?'Violet glass':primary.id==='attic'?'Attic stairs':primary.id==='cellar'?'Cellar steps':primary.id==='refuge'?'Hidden door':'Workshop door';
      const margin=57;
      if (x<margin) marker='‹ '+marker;
      else if (x>w-margin) marker+=' ›';
      else if (y<114) marker='↑ '+marker;
      else if (y>h-141) marker+=' ↓';
      if (trailTitle.textContent!==marker) trailTitle.textContent=marker;
      trail.style.left=Math.max(margin,Math.min(w-margin,x))+'px';
      trail.style.top=Math.max(112,Math.min(h-141,y))+'px';
      trail.dataset.place=primary.id; trail.setAttribute('aria-label',primary.label);
    } else delete trail.dataset.place;
    const showGarden=!!save.story?.alchemistWorkshopComplete && !!save.inventory?.gardenSurveySketch;
    replayButton.hidden=busy || (!replayMode && (!main || !eligible(save)));
    const garrickNext = !replayMode && showGarden && progress.beat==='done' && !save.story?.gardenRootsComplete;
    garden.hidden=replayMode || busy || !showGarden || (!main && !(room==='refuge' && (progress.beat==='sketch' || garrickNext)));
    const rematch=state.bellRetries(save)&&room==='refuge'&&progress.beat==='cellar';
    const nextClue=garrickNext&&(main||room==='refuge')?'Take the sketch to Garrick’s Cottage.':text[progress.beat];
    const line=puzzles.combat?'':now<toastUntil?toastText:actors.busy?'':rematch?'Follow him to the cellar.':nextClue;
    if (hint.textContent!==line) hint.textContent=line;
  }
  addEventListener('keydown',e=>{
    if (blocked()) return;
    if (direction[e.key]){e.preventDefault();cancelRoute();keys.add(e.key);}
    if (e.key==='Enter' && document.activeElement===canvas && nearest){e.preventDefault();interact.click();}
  });
  addEventListener('keyup',e=>keys.delete(e.key));
  addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{stop();if(document.hidden) persist();previous=performance.now();});
  addEventListener('pagehide',persist);
  canvas.onpointerdown=e=>{if (!blocked() && ready) pointer={x:e.clientX,y:e.clientY,id:e.pointerId};};
  canvas.onpointercancel=()=>{pointer=null;};
  canvas.onpointerup=e=>{
    const start=pointer;pointer=null;
    if (!start || e.pointerId!==start.id || blocked() || Math.hypot(start.x-e.clientX,start.y-e.clientY)>14) return;
    const point={x:camera.x+(e.clientX-innerWidth/2)/zoom,y:camera.y+(e.clientY-innerHeight/2)/zoom};
    const all=contacts();
    const clicked=all.find(p=>p.type==='person' && Math.abs(p.x-point.x)<57 && point.y>p.y-height && point.y<p.y+30)
      || all.find(p=>Math.hypot(p.x-point.x,p.y-point.y)<56);
    if (clicked){approach(clicked);return;}
    destination=null;route=nav.findPath(hero,point) || [];
  };
  function walk(dt,now){
    let dx=joystick.x,dy=joystick.y;
    for (const k of keys){dx+=direction[k][0];dy+=direction[k][1];}
    let length=Math.hypot(dx,dy), stride=0;
    if (length) stride=285*dt*Math.min(1,length);
    else if (route.length){
      dx=route[0].x-hero.x;dy=route[0].y-hero.y;length=Math.hypot(dx,dy);
      if (length<.5) route.shift(); else stride=Math.min(length,285*dt);
    }
    if (stride){
      if (!nav.move(hero,dx/length*stride,dy/length*stride)) cancelRoute();
      hero.face=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
      if (now-lastPersist>4500){lastPersist=now;persist();}
    }
    if (destination && (!route.length || Math.hypot(hero.x-destination.stopAt.x,hero.y-destination.stopAt.y)<4)){
      const p=destination.point;cancelRoute();
      if (Math.hypot(hero.x-p.x,hero.y-p.y)<(p.type==='person'?117:85)) use(p);
    }
  }
  function frame(now){
    requestAnimationFrame(frame);
    if (profiles.saveKey()!==key){location.replace('./');return;}
    if (!ready || document.hidden) return;
    const dt=Math.max(0,Math.min(.06,(now-(previous||now))/1000));previous=now;
    const active=!blocked();if (active) walk(dt,now);
    const phase=puzzles.combat;
    actors.tick({beat:phase?.beat || progress.beat,dt,now,hero,active:active&&!blocked(),fight:phase});
    if (active) readyAttack(now);
    const fight=puzzles.combat;
    updateMusicScene(fight);
    const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,1.5);
    const exploring=main ? Math.min(w/937,h/1420,.88) : Math.max(.39,Math.min(.85,Math.max(w/840,h/1510)));
    const who=actors.position, framingFight=who && (fight || queuedAttack===progress.beat);
    let framing=exploring, focusX=hero.x,focusY=hero.y;
    if (framingFight){
      const dx=Math.abs(who.x-hero.x),dy=Math.abs(who.y-hero.y);
      // Leave space around the two silhouettes and under their boots for touchable lanes.
      framing=Math.min(w/440,h/830,1.12,(w-32)/(dx+180),(h*.53)/(dy+height+80));
      focusX=(hero.x+who.x)/2;
      focusY=(Math.min(who.y-218,hero.y-height)+Math.max(who.y,hero.y))/2 + h*.075/framing;
    }else if (followRetreat && who && actors.busy){
      focusX=who.x;focusY=who.y-height*.23;
      framing=Math.min(exploring*1.12,.8);
    }else followRetreat=false;
    const ease=Math.min(1,dt*8);
    zoom+=(framing-zoom)*ease;
    const halfX=Math.min(nav.W/2,w/(2*zoom)),halfY=Math.min(nav.H/2,h/(2*zoom));
    camera.x=Math.max(halfX,Math.min(nav.W-halfX,camera.x+(focusX-camera.x)*ease));
    camera.y=Math.max(halfY,Math.min(nav.H-halfY,camera.y+(focusY-camera.y)*ease));
    if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#101310';g.fillRect(0,0,w,h);
    g.translate(w/2,h/2);g.scale(zoom,zoom);g.translate(-camera.x,-camera.y);
    g.drawImage(map,0,0,nav.W,nav.H);
    if (main) foreground.doors(g,layers,{
      attic:actors.doorOpen('attic',fight?.beat!=='catch2' && state.roomOpen(save,'attic')),
      cellar:actors.doorOpen('cellar',state.roomOpen(save,'cellar'))
    },now);
    const face=hero.face,row=face==='up'?2:face==='down'?0:1;
    const pose=window.WillowmereAppearance.walkFrame(hero,height);
    const view={hero,camera,zoom,time:now,height,face,row,frame:pose,atlas,w,h,save};
    const paintedHero=effects.tick(fight,actors,view);
    actors.behind(g,view);
    effects.behind(g);
    function paintPerson(){
      actors.actor(g,view);
      if (main && Number.isFinite(actors.feetY) && actors.position) foreground.draw(g,layers,actors.position,height,height);
    }
    if (actors.feetY<=paintedHero.y) paintPerson();
    g.save();g.translate(paintedHero.x,paintedHero.y);g.rotate(paintedHero.lean);g.scale(1,paintedHero.scaleY);g.translate(-paintedHero.x,-paintedHero.y);
    window.WillowmereAppearance.draw(g,{...paintedHero,frame:pose,height,fallback:atlas,grounded:true});
    g.restore();effects.guard(g);
    if (main) foreground.draw(g,layers,paintedHero,height,height);
    if (actors.feetY>paintedHero.y) paintPerson();
    g.save();g.globalAlpha=room==='glass'?.42:main?.35:.7;
    window.WillowmereWorkshopTorch.draw(g,paintedHero,{width:nav.W,roomHeight:nav.H,height,row:paintedHero.row,frame:pose,face:paintedHero.face,now});
    g.restore();effects.front(g);actors.front(g,view);
    canvas.dataset.hero=Math.round(hero.x)+','+Math.round(hero.y);canvas.dataset.camera=Math.round(camera.x)+','+Math.round(camera.y);
    canvas.dataset.zoom=zoom;canvas.dataset.beat=progress.beat;
    document.body.classList.toggle('in-potion-fight',!!fight);
    updateHud(w,h,now);
  }
  let paintingRequest, doorRequest;
  async function loadPainting(){
    $('retry-painting').hidden=true;hint.textContent='Lighting the room…';
    // Keep successful artwork while retrying the resource that actually failed.
    paintingRequest ||= new Promise((resolve,reject)=>{
      map.onload=resolve;map.onerror=reject;
      if (main || room==='glass') window.WillowmereSceneRaster.load(map,main?'./scene-raster.json':scene.art,{cacheArtwork:true});
      else map.src=scene.art;
    }).catch(error=>{paintingRequest=null;throw error;});
    if (main) doorRequest ||= foreground.loadDoors().catch(error=>{doorRequest=null;throw error;});
    try{
      const [,leaves]=await Promise.all([paintingRequest,doorRequest]);
      if (ready) return;
      if (main){layers=foreground.makeLayers(map);layers.leaves=leaves;}
      ready=true;requestAnimationFrame(frame);
      if (room==='refuge' && progress.beat==='sketch'){
        if (replayMode) reveal.showSketch({actionLabel:'Finish replay',onAction:exitReplay,onExplore:exitReplay});
        else openSketch();
      }
    }catch{
      hint.textContent='The room didn’t load. Try again or return to the village.';$('retry-painting').hidden=false;
    }
  }
  $('retry-painting').onclick=loadPainting;
  updateMusicScene(puzzles.combat);
  loadPainting();
})();
