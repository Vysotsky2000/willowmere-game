/* One selected hero owns the room checkpoint, story discoveries and combat payouts. */
(function(root){
  'use strict';
  const rooms=['street','bakery','well','depth'];
  const art=name=>'/east-village/art/'+name+'.svg';
  const evidence={
    brina:{name:'The copper fox button',room:'bakery',place:'brina',person:'Brina',lead:'Ask Brina about the girl at the bakery.',
      line:'She paid for bread here with this fox button.',finding:'Her last stop for bread was Brina’s bakery.'},
    oren:{name:'The two wrist straps',room:'well',place:'oren',person:'Oren',lead:'Ask Oren about the girl at the well house.',
      line:'By the second morning, her claws had cut the longer strap.',finding:'Her changing hand outgrew both straps.'},
    edra:{name:'The fallen lantern',room:'street',place:'gate',person:'Edra',lead:'Ask Edra about the girl at the East Gate.',
      line:'I watched her carry my lantern down Oren’s well steps.',finding:'The lantern lies at the foot of the well steps.'}
  };

  function bind(world){
    const profiles=root.WillowmereProfiles, campaign=root.WillowmereCampaign, memory=root.WillowmereMemoryTrail;
    const key=profiles.saveKey();
    let save, bellAudio, nextBell=0, busy=false, distance=0, nextEncounter=235;
    function reload(){
      try{save=JSON.parse(root.localStorage.getItem(key))||{};}
      catch{save={};}
    }
    reload();
    const active=()=>profiles.saveKey()===key&&campaign.canEnter(save,'eastVillage');
    const stepsOpen=()=>!!(save.story.eastGrateRaised||save.story.eastSunriseFreed);
    const legal=room=>rooms.includes(room)&&(room!=='depth'||stepsOpen());
    function sceneStory(){
      const story=save.story||{};
      // Freeing the dawn required all of these encounters. A sparse old
      // checkpoint should show the lit bakery and open grate immediately.
      return story.eastSunriseFreed?{...story,eastBrinaHeard:true,eastBakeryLit:true,
        eastBellHeard:true,eastGrateRaised:true,eastGuardianDefeated:true}:story;
    }
    function write(change){
      reload();
      if(!active())return false;
      if(change(save)===false)return false;
      try{root.localStorage.setItem(key,JSON.stringify(save));return true;}
      catch{reload();world.speak('Your progress could not be saved. Try again.');return false;}
    }
    function location(){
      if(!active())return null;
      const pos=save.eastVillagePosition;
      // An older checkpoint can still point below ground when the player
      // returns with the cure. Let them actually take the marked steps.
      if(pos?.room==='depth'&&memory?.hasCure(save)&&!memory.descended(save))return {room:'well'};
      return pos&&legal(pos.room)?{...pos}:{room:'street'};
    }
    function setRoom(room){
      return write(s=>{
        if(!legal(room))return false;
        if(room==='depth'&&s.eastVillagePosition?.room==='well'&&memory?.hasCure(s))memory.recordDescent(s);
        s.story.eastVisited=true;
        if(s.eastVillagePosition?.room!==room)s.eastVillagePosition={room};
      });
    }
    function remember(room,x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      return write(s=>{
        if(!legal(room)||s.eastVillagePosition?.room!==room)return false;
        s.eastVillagePosition={room,x:Math.round(x),y:Math.round(y)};
      });
    }
    // One chapter-long reason, with a room-specific action that works after reload.
    // These are derived clues: visiting Edra/Sella never changes quest progress.
    function guidance(room){
      const s=sceneStory();
      const goal=memory?.descended(save)?'You carried the cure below.':
        memory?.hasCure(save)?'Take the cure below and find her before she loses herself.':
        memory?.active(save)?(s.eastSunriseFreed?'Find the girl from your memory.':'Bring back the dawn. Find the girl.'):
        s.eastSunriseFreed?'Dawn is back here. The roots still feed below.':'Find where the roots took the dawn.';
      function step(target,objective){return {goal,target,objective};}
      function toward(destination,target,objective,outside){
        return room===destination?step(target,objective):room==='street'?step(destination,outside):step('exit',outside);
      }
      if(memory?.descended(save))return step(null,'Her trail leads deeper than the First Sounding.');
      if(memory?.hasCure(save)){
        return toward('well','down','Take the cure down the marked well steps.','Find the marked steps in Oren’s well house.');
      }
      if(memory?.active(save)&&memory.asked(save,'alchemist')){
        if(memory.readyForCure(save))return step('exit',room==='street'?
          'Cross the west bridge and bring the clues to the Alchemist.':'Go back to the Alchemist with the three clues.');
        const remaining=Object.keys(evidence).filter(id=>memory.available(save,id)&&!memory.evidenceFound(save,id));
        const id=remaining.find(id=>room!=='street'&&evidence[id].room===room)||remaining[0];
        if(id){
          const {room:where,place,person,lead}=evidence[id];
          const target=room===where?place:room==='street'?where:'exit';
          return step(target,room===where&&where!=='street'?'Ask '+person+' about the girl.':lead);
        }
      }
      if(s.eastSunriseFreed&&memory?.active(save)&&!memory.asked(save,'alchemist')){
        return step('exit',room==='street'?'Cross the west bridge. '+memory.recall(save):'Return to the west bridge to follow the girl’s trail.');
      }
      if(s.eastSunriseFreed)return room==='depth'
        ?step(null,'Your bronze plate marks the Third Arch below.')
        :step(null,'Lead for later: the Third Arch on your bronze plate.');
      if(s.eastGuardianDefeated&&room==='depth')return step('sunrise','Free the sunrise caught in the roots.');
      if(s.eastGrateRaised)return room==='depth'
        ?step('guardian','Break through the roots that guard the light.')
        :toward('well','down','Take the well steps. The roots lead down.','Go to Oren’s well house and take the steps.');
      if(s.eastBellHeard)return toward('well','weights','Use the counterweights to lift the grate.','Go to the counterweights in Oren’s well house.');
      if(s.eastBakeryLit)return toward('well','bucket','Raise the bucket to trace the root.','Follow the oven root to Oren’s well house.');
      if(s.eastBrinaHeard)return toward('bakery','oven','Smother the Oven Briar before it drinks the light.','Return to Brina’s bakery and stop the Oven Briar.');
      return toward('bakery','brina','Ask Brina why her flame casts no light.','Start at Brina’s bakery. Its window went dark.');
    }
    function label(id){
      const s=sceneStory();
      switch(id){
        case 'brina':return 'Talk to Brina';
        case 'oven':return s.eastBakeryLit?'Look into the oven':s.eastBrinaHeard?'Smother the Oven Briar':null;
        case 'oren':return 'Talk to Oren';
        case 'bucket':return s.eastBakeryLit&&!s.eastGrateRaised?'Draw up the bucket':null;
        case 'weights':return s.eastBellHeard&&!s.eastGrateRaised?'Arrange counterweights':null;
        case 'down':return stepsOpen()?(memory?.hasCure(save)&&!memory.descended(save)?'Take the cure down the well steps':'Descend the well'):null;
        case 'guardian':return s.eastGrateRaised&&!s.eastGuardianDefeated?'Face the bell guardian':null;
        case 'sunrise':return s.eastGuardianDefeated?(s.eastSunriseFreed?'Read the sounding plate':'Free the trapped sunrise'):null;
        case 'echo':return s.eastSunriseFreed&&s.compassMemoryTaken?'Look into the reflection':null;
        case 'sella':return 'Visit Sella’s workshop';
        case 'gate':return 'Look at the East Gate';
        case 'nera':return s.eastNera?.met?'Talk to Nera':s.eastNera?.sent?'Confront the woman':null;
        default:return null;
      }
    }
    function pause(value){
      busy=value;
      world.suspend(value);
      if(!value)world.refresh();
    }
    function fight(kind){
      if(busy||!active())return false;
      const serial=Number(save.story.eastStreetWins)||0;
      let receipt=null, closed=false;
      pause(true);
      root.WillowmereEastCombat.open({
        kind,save,streetIndex:serial,ringBell:()=>soundWellBell(true),
        onWin({count}){
          if(closed)return false;
          if(receipt)return receipt;
          const silver=kind==='street'?2*count:kind==='oven'?5:9;
          if(!Number.isInteger(count)||count<1||count>4)return false;
          const ok=write(s=>{
            const story=s.story;
            if(kind==='street'){
              if((Number(story.eastStreetWins)||0)!==serial)return false;
              story.eastStreetWins=serial+1;
            }else if(kind==='oven'){
              if(!story.eastBrinaHeard||story.eastBakeryLit)return false;
              story.eastBakeryLit=true;
            }else{
              if(!story.eastGrateRaised||story.eastGuardianDefeated)return false;
              story.eastGuardianDefeated=true;
            }
            s.silver=(Number(s.silver)||0)+silver;
            if(root.WillowmereSixWin?.gameMode(root.location.search)){
              const id='east-'+kind+(kind==='street'?'-'+serial:'');
              root.WillowmereSixWin.record(s,id,count);
            }
          });
          if(!ok)return false;
          receipt={silver};
          return receipt;
        },
        onLeave(){
          closed=true;
          pause(false);
          if(!receipt)return;
          if(kind==='oven'){
            if(awaitingClue('brina'))world.speak('Now I can see what she left in the flour.',art('brina'),[['Ask about the girl',()=>askGirl('brina')]]);
            else world.speak('My light’s back! That root runs to Oren’s well.',art('oren'));
          }
          if(kind==='guardian')world.speak('The roots can’t hold it now. Free that piece of sunrise.',art('underwell'));
        }
      });
      return true;
    }
    function liftGrate(){
      pause(true);
      root.WillowmereCounterweight.open({
        stage:save.story.eastCounterweightStage===1?1:0,
        onProgress(stage){
          return stage===1&&write(s=>{
            if(!s.story.eastBellHeard||s.story.eastGrateRaised)return false;
            s.story.eastCounterweightStage=1;
          });
        },
        onComplete(){
          return write(s=>{
            if(!s.story.eastBellHeard||s.story.eastCounterweightStage!==1)return false;
            s.story.eastGrateRaised=true;
          });
        },
        onClose(){
          pause(false);
          if(save.story.eastGrateRaised){
            if(awaitingClue('oren'))world.speak('I kept the wrist straps she left beside the winch.',art('oren'),[['Ask about the girl',()=>askGirl('oren')]]);
            else world.speak('That’s daylight under the grate. Take the steps.');
          }
        }
      });
    }
    function soundWellBell(struck=false){
      const Audio=root.AudioContext||root.webkitAudioContext;
      if(!Audio)return;
      try{
        if(root.localStorage.getItem('willowmere-ambient-audio-v1')==='0'||
           root.localStorage.getItem('willowmere-overworld-music-enabled-v1')==='0')return;
        bellAudio||=new Audio();
        if(bellAudio.state==='suspended')bellAudio.resume().catch(()=>{});
        const start=bellAudio.currentTime+(struck ? .015 : .55);
        if(!struck&&start<nextBell)return;
        nextBell=start+2;
        for(const [hz,level,tail] of [[196,.056,1.9],[405,.022,1.1],[535,.009,.8]]){
          const wave=bellAudio.createOscillator(),gain=bellAudio.createGain();
          wave.frequency.value=hz;
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.exponentialRampToValueAtTime(level,start+.025);
          gain.gain.exponentialRampToValueAtTime(.0001,start+tail);
          wave.connect(gain);gain.connect(bellAudio.destination);
          wave.onended=()=>{wave.disconnect();gain.disconnect();};
          wave.start(start);wave.stop(start+tail);
        }
      }catch{/* The ripple and spoken clue also carry the bell beat. */}
    }
    function awaitingClue(id){
      return memory?.asked(save,'alchemist')&&memory.available(save,id)&&!memory.evidenceFound(save,id);
    }
    function askGirl(id){
      reload();
      if(!active()||!memory?.active(save))return;
      if(!memory.asked(save,'alchemist')){
        world.speak('Ask the Alchemist who came to his workshop.',art(id));
        return;
      }
      if(!memory.available(save,id)){
        world.speak(memory.blocked[id],art(id));
        return;
      }
      const clue=evidence[id],picture='/investigation-art/'+id+'.svg';
      function keep(){
        if(!write(f=>memory.recordEvidence(f,id)))return;
        world.refresh();
        world.speak(clue.finding,picture,null,clue.name);
      }
      world.speak(clue.line,picture,memory.evidenceFound(save,id)?null:[['Keep the clue',keep]],clue.name);
    }
    const witnesses=[
      ['brina','Brina',1,'That woman with the black hair? Don’t go near her. The monsters turned her evil.'],
      ['oren','Oren',2,'Her hair was brown. I saw it turn black the night the well went dark. I ran.'],
      ['sella','Sella',4,'She knocked after dark. I heard nails scrape the door. I kept it barred.']
    ];
    const trail=s=>s.story?.eastNera||{};
    const missing=s=>witnesses.find(([, ,bit])=>!(trail(s).heard&bit));
    function side(room){
      const t=trail(save);
      if(t.met||(!t.heard&&!t.asked))return null;
      if(t.sent)return room==='street'
        ?{target:'nera',text:'Optional: Confront the woman in the lane south of Oren’s well.'}
        :{target:'exit',text:'Optional: Go outside to the lane south of the well.'};
      const next=missing(save);
      if(!next)return {target:room==='street'?'gate':'exit',text:'Optional: Take the warnings to Edra at the East Gate.'};
      const [id,name]=next;
      const interior=id==='brina'?'bakery':id==='oren'?'well':null;
      return {target:room==='street'?(interior||id):room===interior?id:'exit',
        text:'Optional: Ask '+name+' about the black-haired woman.'};
    }
    function writeTrail(change){
      const ok=write(s=>change(s.story.eastNera||={}));
      if(ok)world.refresh();
      return ok;
    }
    function rumor(id){
      reload();
      if(!active()||busy)return;
      const person=witnesses.find(([who])=>who===id);
      if(trail(save).met){
        const aftermath={brina:'You spoke to her? I never did. I just passed on what I heard.',
          oren:'She only lost her hair color? I wish I hadn’t run.',
          sella:'She was scared of us, too? Next time I’ll open the door.',
          edra:'I sent you after a woman I’d never spoken to. I owe her an apology.'};
        return world.speak(aftermath[id],art(id));
      }
      if(person){
        const bit=person[2];
        if(!(trail(save).heard&bit)&&!writeTrail(t=>{t.heard=(t.heard||0)|bit;}))return;
        world.speak(person[3],art(id),offer(id).filter(([text])=>text==='Ask about the girl'));
        return;
      }
      if(trail(save).sent)return world.speak('Take your torch. She was in the lane south of Oren’s well.',art('edra'));
      if(missing(save)){
        if(!trail(save).asked&&!writeTrail(t=>{t.asked=true;}))return;
        const [,name]=missing(save);
        world.speak('They say the dark turned her. Ask '+name+' what happened.',art('edra'));
        return;
      }
      function accept(){
        if(!writeTrail(t=>{if((t.heard&7)!==7||t.met)return false;t.sent=true;})){
          world.speak('Couldn’t save Edra’s request.',art('edra'),[['Try again',accept]]);return;
        }
        world.speak('Take your torch. If they’re right, be ready to fight.',art('edra'));
      }
      world.speak('They all warned me about her. Will you go and face her?',art('edra'),[['I’ll confront her',accept]]);
    }
    function offer(id){
      const choices=memory?.active(save)&&id!=='sella'?[['Ask about the girl',()=>askGirl(id)]]:[];
      choices.push(['Ask about the black-haired woman',()=>rumor(id)]);
      return choices;
    }
    function shadow(){
      function raiseTorch(){
        if(!writeTrail(t=>{if(!t.sent)return false;t.met=true;})){
          world.speak('Couldn’t save the encounter.',null,[['Try again',raiseTorch]]);return;
        }
        meetNera();
      }
      world.speak('“You’re here to drive me out, too?”',null,[['Lift your torch',raiseTorch]]);
    }
    function meetNera(){
      const portrait=art('nera-portrait');
      function fear(){
        world.speak('You don’t need magic for that. I’m old enough to know what fear can do.',portrait);
      }
      function answer(){
        world.speak('No. The worst thing it stole was people’s compassion.',portrait,[['How?',fear]]);
      }
      function losses(){
        world.speak('I was lucky. Others lost far worse than the color of their hair.',portrait,[
          ['Do you mean Dolin?',answer],['The singer who lost her voice?',answer]
        ]);
      }
      world.speak('I’m Nera. A Shade stole the light from my hair. That’s all it took from me.',portrait,[
        ['What did it take from others?',losses]
      ]);
    }
    function action(id){
      reload();
      if(!active()||busy||!label(id))return false;
      const s=sceneStory();
      switch(id){
        case 'brina':
          if(!s.eastBrinaHeard&&!write(f=>{f.story.eastBrinaHeard=true;}))return false;
          world.speak(s.eastBakeryLit?'My oven’s bright again. The root ran toward Oren’s well.':'The flame burns, but that root drinks all its light.',art(s.eastBakeryLit?'oren':'brina'),offer('brina'));
          break;
        case 'oven':
          if(!s.eastBakeryLit)return fight('oven');
          world.speak('The root is gone. The oven casts your shadow again.',art('brina'));
          break;
        case 'oren':
          world.speak(s.eastGrateRaised?'See the gold on the steps? The roots run deeper.':s.eastBellHeard?'That bell is below us. Use the counterweights to lift the grate.':s.eastBakeryLit?'The root went down the shaft. Pull up the bucket.':'Brina’s oven is burning. Why is her window black?',art('oren'),offer('oren'));
          break;
        case 'bucket':
          if(!s.eastBellHeard&&!write(f=>{f.story.eastBellHeard=true;}))return false;
          soundWellBell();
          world.speak('No water. A bell rings below the grate. The roots lead down.',art('oren'));
          break;
        case 'weights':liftGrate();break;
        case 'guardian':return fight('guardian');
        case 'sunrise':
          if(!s.eastSunriseFreed){
            if(!write(f=>{
              if(!f.story.eastGuardianDefeated)return false;
              f.story.eastSunriseFreed=true;
              (f.inventory||={}).eastSoundingPlate=true;
            }))return false;
            world.speak('Dawn reaches the stone. One root still pulls the light deeper.',art('underwell'));
          }else world.speak('Three cuts in bronze: “Lower Cistern · Third Arch.”',art('underwell'));
          break;
        case 'echo':
          world.speak('For a moment, a girl’s hand rests beside yours. The water moves.', '/shop/sister-memory-v1.svg');
          break;
        case 'sella':world.speak('My bells aren’t moving. That sound comes from under the well.',art('sella'),offer('sella'));break;
        case 'nera':if(trail(save).met)meetNera();else shadow();break;
        case 'gate':
          world.speak(s.eastSunriseFreed?'You brought light back to our street. The rest of the light runs under the gate.':
            s.eastBakeryLit?'I shut the gate when the lights died. The roots slipped under it toward the well.':
            'I shut the gate when the lights died. Look at Brina’s window: her oven’s still burning.',art('edra'),offer('edra'));
          break;
        default:return false;
      }
      world.refresh();
      return true;
    }
    const memoryWalk=memory?.tracker(ms=>!memory.eligible(save)||write(s=>memory.advance(s,ms)));
    function streetWalk(dt,clear){
      if(!active()||busy||!memory?.eligible(save))return false;
      if(!memory.due(save))memoryWalk.walk(dt,memory.remaining(save));
      if(!clear||!memory.due(save))return false;
      const url=memory.openRoad(root.sessionStorage,key,true);
      if(!url)return false;
      pause(true);root.location.assign(url);return true;
    }
    function step(length,room){
      if(room!=='street'||busy||!Number.isFinite(length)||length<=0)return false;
      distance+=length;
      if(distance<nextEncounter)return false;
      distance=0;
      nextEncounter=200+Math.random()*180;
      return fight('street');
    }
    function refresh(){
      reload();
      if(!active()){root.location.replace('/village-2d/');return;}
      world.refresh();
    }
    root.addEventListener('storage',e=>{
      if(!e.key||e.key===key||e.key==='willowmere-selected-character-v1'||!active())refresh();
    });
    root.addEventListener('pagehide',()=>{if(bellAudio){bellAudio.close().catch(()=>{});bellAudio=null;nextBell=0;}});
    root.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
    root.addEventListener('pagehide',()=>memoryWalk?.flush());
    root.document?.addEventListener('visibilitychange',()=>{if(root.document.hidden)memoryWalk?.flush();});
    return {read:()=>save,sceneStory,objective:room=>guidance(room).objective,guidance,side,action,step,streetWalk,location,remember,active,label,setRoom};
  }
  root.WillowmereEastChapter=Object.freeze({bind});
})(globalThis);
