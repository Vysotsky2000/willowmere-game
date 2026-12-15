/* One selected hero owns the room checkpoint, story discoveries and combat payouts. */
(function(root){
  'use strict';
  const rooms=['street','bakery','orenHome','well','depth'];
  const art=name=>'/east-village/art/'+name+'.svg';
  const homeArt=name=>art('homes/'+name);
  const evidence={
    brina:{name:'The copper fox button',room:'bakery',place:'brina',person:'Brina',lead:'Ask Brina about the girl at the bakery.',
      line:'The girl with the compass paid for bread with this fox button.',finding:'Her last stop for bread was Brina’s bakery.'},
    oren:{name:'The two wrist straps',room:'orenHome',place:'oren',person:'Oren',lead:'Ask Oren in his cottage about the girl.',
      line:'By the second morning, her claws had cut the longer strap.',finding:'Her changing hand outgrew both straps.'},
    edra:{name:'The fallen lantern',room:'street',place:'gate',person:'Edra',lead:'Ask Edra about the girl at the East Gate.',
      line:'I saw her take my lantern down the public well steps.',finding:'The lantern lies at the foot of the well steps.'}
  };

  // The cottage and public well have separate street entrances. Keep the
  // existing room keys so previously saved positions still resume.
  function routeTarget(room,destination,place){
    if(room===destination)return place;
    if(room==='street')return destination==='orenHome'?'well':destination==='well'?'publicWell':destination;
    return 'exit';
  }

  function bind(world){
    const watch=Boolean(root.WillowmereEastLayout?.rooms.street.edraWatch);
    const neraAt=watch?'by the culvert rail':'south of Oren’s cottage';
    const edraAt=watch?'at the watch shelter':'at the East Gate';
    const profiles=root.WillowmereProfiles, campaign=root.WillowmereCampaign, memory=root.WillowmereMemoryTrail;
    const key=profiles.saveKey();
    let save, bellAudio, nextBell=0, busy=false, distance=0, nextEncounter=235;
    function reload(){
      try{save=JSON.parse(root.localStorage.getItem(key))||{};}
      catch{save={};}
    }
    reload();
    const houses=root.WillowmereHouseStories?.bind({read:()=>save,write,world,routeTarget,hearOren:()=>rumor('oren'),fightPip});
    const wood=root.WillowmereRootwood, woodwork=wood?.bind({read:()=>save,write,world,routeTarget});
    const active=()=>profiles.saveKey()===key&&campaign.canEnter(save,'eastVillage');
    const stepsOpen=()=>!!(save.story.eastGrateRaised||save.story.eastSunriseFreed);
    const pipTrail=root.WillowmerePipNight;
    const night=root.WillowmereNightChapter?.bind({read:()=>save,write,world,pause,active});
    const legal=room=>room==='lampBend'?!!pipTrail?.bendOpen(save):room==='lampHouse'?!!pipTrail?.houseOpen(save):
      rooms.includes(room)&&(room!=='depth'||stepsOpen());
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
      catch{reload();world.speak('Your progress could not be saved. Try again.',null,null,null,{speaker:null});return false;}
    }
    function lampStates(){reload();return save.story?.outdoorLamps;}
    function saveLamp(id,value){
      return write(s=>{
        const ledger=s.story.outdoorLamps||{},old=ledger[id];
        if(old===value)return true;
        if(value==='out'?!!old:old!=='out')return false;
        s.story.outdoorLamps={...ledger,[id]:value};
      });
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
    function remember(room,x,y,streetVersion){
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      return write(s=>{
        if(!legal(room)||s.eastVillagePosition?.room!==room)return false;
        s.eastVillagePosition={room,x:Math.round(x),y:Math.round(y)};
        if(room==='street'&&typeof streetVersion==='string'&&streetVersion)s.eastVillagePosition.streetVersion=streetVersion;
      });
    }
    // One chapter-long reason, with a room-specific action that works after reload.
    // These are derived clues: visiting Edra/Sella never changes quest progress.
    function guidance(room){
      return pipTrail?.guidance(save,room)||wellGuidance(room);
    }
    function wellGuidance(room){
      const s=sceneStory();
      const goal=memory?.descended(save)?'You carried the cure below.':
        memory?.hasCure(save)?'Take the cure below and find her before she loses herself.':
        memory?.active(save)?'Find the girl from your memory.':
        s.eastSunriseFreed?'The well has water. The roots still feed.':'Bring water back to the village well.';
      function step(target,objective){return {goal,target,objective};}
      function toward(destination,place,objective,outside){
        return step(routeTarget(room,destination,place),room===destination?objective:outside);
      }
      if(s.eastWaterRestored&&!s.eastWellThanksSeen){
        if(room==='depth')return step('exit','Go back upstairs. See who has water again.');
        return toward('well','villagers','See the neighbors fill their jugs.','Go to the Well workroom to see the water return.');
      }
      if(room==='depth'&&!s.eastSunriseFreed&&s.eastGrateRaised)
        return s.eastGuardianDefeated?step('sunrise',s.eastSluiceBalanced?'Pull the sluice lever.':'Set the sluice. Send water to the well.'):
          step('guardian','Clear the roots blocking the sluice.');
      if(memory?.descended(save))return step(null,'Her trail leads deeper than the First Sounding.');
      if(memory?.hasCure(save)){
        return toward('well','down','Take the cure down the marked well steps.','Go to the Well workroom next to Oren’s cottage.');
      }
      if(memory?.active(save)&&memory.asked(save,'alchemist')){
        if(memory.readyForCure(save))return step('exit',room==='street'?
          'Cross the west bridge and bring the clues to the Alchemist.':'Go back to the Alchemist with the three clues.');
        const remaining=Object.keys(evidence).filter(id=>memory.available(save,id)&&!memory.evidenceFound(save,id));
        const nearest=room==='well'?'orenHome':room;
        const id=remaining.find(id=>room!=='street'&&evidence[id].room===nearest)||remaining[0];
        if(id){
          const {room:where,place,person,lead}=evidence[id];
          const localLead=id==='edra'&&watch?'Ask Edra about the girl '+edraAt+'.':lead;
          const target=routeTarget(room,where,place);
          return step(target,room===where&&where!=='street'?'Ask '+person+' about the girl.':localLead);
        }
      }
      if(s.eastSunriseFreed&&memory?.active(save)&&!memory.asked(save,'alchemist')){
        return step('exit',room==='street'?'Cross the west bridge. '+memory.recall(save):'Return to the west bridge to follow the girl’s trail.');
      }
      if(s.eastSunriseFreed)return room==='depth'
        ?step(null,'Your bronze plate marks the Third Arch below.')
        :step(null,'Lead for later: the Third Arch on your bronze plate.');
      if(s.eastGrateRaised)return toward('well','down','Take the well steps to find the leak.','Go to the Well workroom next to Oren’s cottage.');
      if(s.eastBellHeard)return toward('well','weights','Use the counterweights to lift the grate.','Go to the Well workroom to lift the grate.');
      if(s.eastBakeryLit)return toward('well','bucket','Draw up the bucket. See why it comes up dry.','Find the Well workroom next to Oren’s cottage.');
      if(s.eastBrinaHeard)return toward('bakery','oven','Smother the Oven Briar before it drinks the light.','Return to Brina’s bakery and stop the Oven Briar.');
      return toward('bakery','brina','Ask Brina why her flame casts no light.','Start at Brina’s bakery. Its window went dark.');
    }
    function label(id){
      const task=night?.label(id);
      if(task)return task;
      if(id==='drain'&&pipTrail?.reached(save,'supper')&&!pipTrail.reached(save,'sella'))return null;
      const s=sceneStory();
      switch(id){
        case 'brina':return 'Talk to Brina';
        case 'oven':return s.eastBakeryLit?'Look into the oven':s.eastBrinaHeard?'Smother the Oven Briar':null;
        case 'oren':return 'Talk to Oren';
        case 'bucket':return s.eastBakeryLit&&!s.eastGrateRaised?'Draw up the bucket':null;
        case 'weights':return s.eastBellHeard&&!s.eastGrateRaised?'Arrange counterweights':null;
        case 'down':return stepsOpen()?(memory?.hasCure(save)&&!memory.descended(save)?'Take the cure down the well steps':'Descend the well'):null;
        case 'guardian':return s.eastGrateRaised&&!s.eastGuardianDefeated?'Clear the roots from the sluice':null;
        case 'sunrise':return s.eastGuardianDefeated?(s.eastSunriseFreed?'Read the sounding plate':s.eastSluiceBalanced?'Pull the sluice lever':'Set the sluice'):null;
        case 'villagers':return s.eastBakeryLit?(s.eastSunriseFreed?'See the neighbors fill their jugs':'Talk to the neighbors with empty jugs'):null;
        case 'echo':return s.eastSunriseFreed&&s.compassMemoryTaken?'Look into the reflection':null;
        case 'sella':return 'Visit Sella’s workshop';
        case 'woodShelf':return wood?.built(save,'shelf')?'Inspect the rope rack':null;
        case 'woodBench':return wood?.built(save,'bench')?'Inspect the tool chest bench':null;
        case 'gate':return watch?'Talk to Edra at the watch shelter':'Look at the East Gate';
        case 'nera':return s.eastNera?.met?'Talk to Nera':s.eastNera?.sent?'Confront the woman':null;
        default:return houses?.label(id)||null;
      }
    }
    function pause(value){
      busy=value;
      world.suspend(value);
      if(!value)world.refresh();
    }
    function fightPip(settle,showResult){
      if(busy||!active())return;
      pause(true);
      world.hush();
      const opened=root.WillowmereEastCombat?.open({kind:'pip',save,onPipResult:settle,onLeave(result){
        pause(false);
        if(result.pipOutcome!==null)showResult(result.pipOutcome);
      }});
      if(!opened)pause(false);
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
          const logs=kind==='street'?count:kind==='oven'?1:0;
          const ok=write(s=>{
            const story=s.story;
            if(kind==='street'){
              if((Number(story.eastStreetWins)||0)!==serial)return false;
              if(wood&&logs)wood.grant(s,logs);
              story.eastStreetWins=serial+1;
            }else if(kind==='oven'){
              if(!story.eastBrinaHeard||story.eastBakeryLit)return false;
              story.eastBakeryLit=true;
              if(wood)wood.grant(s,logs);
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
          receipt=wood&&logs?{silver,rootwood:logs}:{silver};
          return receipt;
        },
        onLeave(){
          closed=true;
          pause(false);
          if(!receipt)return;
          if(kind==='oven'){
            if(awaitingClue('brina'))world.speak('Now I can see what she left in the flour.','/investigation-art/brina.svg',sisterChoice('brina'),null,{speaker:'brina'});
            else world.speak('My light’s back! That root runs to the village well.',homeArt('oven-relit'),null,null,{speaker:'brina'});
          }
          if(kind==='guardian')world.speak('The lever is clear. Set the sluice to send water back to the well.',art('underwell'));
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
            if(awaitingClue('oren'))world.speak('Two straps hang by the winch. Ask Oren next door about the girl.','/investigation-art/oren.svg');
            else world.speak('See the light below the grate? Take the steps.',homeArt('gold-steps'));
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
    function selectedSearch(){return save.story?.eastSearchFocus;}
    function selectSearch(quest){
      if(quest!=='dog'&&quest!=='compass')return false;
      if(selectedSearch()!==quest&&!write(s=>{s.story.eastSearchFocus=quest;}))return false;
      world.refresh();
      return true;
    }
    function sisterChoice(id,back=()=>action(id==='edra'?'gate':id)){
      const talk=root.WillowmereSisterTalk;
      if(!talk)return ['sella','nera','wellNeighbors'].includes(id)?[]:[['Ask about the girl',()=>askGirl(id),'compass']];
      const optional=['sella','nera','wellNeighbors'].includes(id);
      return (optional?talk.optionalEligible(save):talk.eligible(save))?[[talk.label,()=>talk.ask({
        id,read:()=>{reload();return save;},close:()=>world.hush(),back,
        lead:optional?undefined:()=>askGirl(id)}),'compass']]:[];
    }
    function askGirl(id){
      reload();
      if(!active()||!memory?.active(save)||!selectSearch('compass'))return;
      if(!memory.asked(save,'alchemist')){
        const line=id==='brina'?'I don’t remember the compass. Try the Alchemist; people talked while he filled their bottles.':
          id==='oren'?'I know who came for water, not who passed through. Ask the Alchemist.':
          watch?'I watched the street, not the faces. The Alchemist may know who crossed.':
          'I watched the gate, not the faces. The Alchemist may know who crossed.';
        world.speak(line,'/alchemist-workshop/chase-inspect-alembic.svg');
        return;
      }
      if(!memory.available(save,id)){
        world.speak(memory.blocked[id],id==='brina'?homeArt('cold-oven'):art('well-house'));
        return;
      }
      const clue=evidence[id],picture='/investigation-art/'+id+'.svg';
      function keep(){
        if(!write(f=>memory.recordEvidence(f,id)))return;
        world.refresh();
        world.speak(clue.finding,picture,null,clue.name,{speaker:null});
      }
      world.speak(clue.line,picture,memory.evidenceFound(save,id)?null:[['Keep the clue',keep]],clue.name);
    }
    const witnesses=[
      {id:'brina',name:'Brina',bit:1,line:'She put my oven out. I swear it.',
        alt:'Brina remembers black hair spilling over her glowing oven as she holds up her lantern.',
        question:'What happened to the fire?',answer:'I stuck the poker in the coals. It came out cold.'},
      {id:'oren',name:'Oren',bit:2,line:'She took Pip. His pawprints go toward the drains.',
        alt:'Oren remembers a woman by the well. Her black hair seems to swallow the torchlight. Pip stands apart from her by wet pawprints.',
        question:'Did you see her take Pip?',answer:'No. I saw her by the well. Then Pip was gone.'},
      {id:'sella',name:'Sella',bit:4,line:'She tried to break into my workshop.',
        alt:'Sella remembers peering through her barred workshop door. Long black hair hangs outside in the rain.',
        question:'What did you hear?',answer:'The latch went up. Then the bar bent against my hands.'}
    ];
    const trail=s=>s.story?.eastNera||{};
    const missing=s=>witnesses.find(witness=>!(trail(s).heard&witness.bit));
    function side(room){
      if(pipTrail?.forgotten(save))return null;
      const t=trail(save);
      if(t.met||(!t.heard&&!t.asked))return null;
      if(t.sent)return room==='street'
        ?{target:'nera',text:'Optional: Find the woman '+neraAt+' to learn the truth.'}
        :{target:'exit',text:'Optional: Find the woman '+neraAt+' to hear her side.'};
      const next=missing(save);
      if(!next)return {target:room==='street'?'gate':'exit',text:'Optional: Tell Edra about the warnings '+edraAt+'.'};
      const {id,name}=next;
      const where=id==='brina'?'bakery':id==='oren'?'orenHome':'street';
      const at=id==='brina'?'the bakery':id==='oren'?'the cottage':'the bell workshop';
      return {target:routeTarget(room,where,id),
        text:'Optional: Ask '+name+' at '+at+' who frightened the village.'};
    }
    function writeTrail(change){
      const ok=write(s=>change(s.story.eastNera||={},s));
      if(ok)world.refresh();
      return ok;
    }
    function recollect(witness){
      const {id,name,line,alt,question,answer}=witness;
      const picture=homeArt('rumor-'+id), title=name+' remembers';
      const wantsHelp=houses&&id==='oren'&&!trail(save).met&&save.story.eastHouses?.dog==='trail';
      const options={alt,speaker:id,reaction:'recoil',recollection:true,trackErrand:wantsHelp?'dog':undefined};
      const repeat=['Tell me again',()=>recollect(witness)];
      const follow=wantsHelp?[['I’ll follow the pawprints',()=>{if(selectSearch('dog'))houses.pawprints();}]]:[];
      function lowerVoice(){
        world.speak('You didn’t see her. The creatures changed her. Who else could it have been?',
          picture,[...follow,repeat],'Oren lowers his voice',options);
      }
      function askMore(){
        world.speak(answer,picture,id==='oren'?[['Go on',lowerVoice]]:[repeat],title,options);
      }
      world.speak(line,picture,[[question,askMore],...follow],title,options);
    }
    function rumor(id){
      reload();
      if(!active()||busy)return;
      const person=witnesses.find(witness=>witness.id===id);
      if(trail(save).met){
        const aftermath={brina:'I hid before I saw her face. She can sit by my oven tonight.',
          oren:'She was frightened too? I’ll leave my door open for her.',
          sella:'If she knocks again, I’ll lift the bar.',
          edra:'I sent you after her. I owe her an apology.'};
        return world.speak(aftermath[id],homeArt('door-unbarred'),person?[['What did you remember?',()=>recollect(person)]]:null);
      }
      if(person){
        if(!(trail(save).heard&person.bit)||(id==='oren'&&!save.story.eastHouses?.dog)){
          if(!writeTrail((t,s)=>{
            if(t.met)return false;
            t.heard=(t.heard||0)|person.bit;
            if(id==='oren')(s.story.eastHouses||={}).dog??='trail';
          }))return;
        }
        recollect(person);
        return;
      }
      if(trail(save).sent)return world.speak('Take your torch. Look '+neraAt+'.',homeArt('edra-torch'));
      if(missing(save)){
        if(!trail(save).asked&&!writeTrail(t=>{t.asked=true;}))return;
        const {name}=missing(save);
        world.speak('People are barring their doors. Ask '+name+' what happened.',homeArt('shutters-barred'));
        return;
      }
      function accept(){
        if(!writeTrail(t=>{if((t.heard&7)!==7||t.met)return false;t.sent=true;})){
          world.speak('Couldn’t save Edra’s request.',null,[['Try again',accept]]);return;
        }
        world.speak('Take my torch. Find her '+neraAt+'.',homeArt('edra-torch'));
      }
      world.speak('Three doors, three warnings. Will you hear the woman’s side?',homeArt('edra-torch'),[['I’ll confront her',accept],['Not now',()=>world.hush()]]);
    }
    function offer(id){
      const choices=[];
      const favor=houses?.offer(id);
      if(favor)choices.push(id==='oren'?[favor[0],()=>{if(selectSearch('dog'))favor[1]();},'dog']:favor);
      const woodChoice=woodwork?.offer(id);
      if(woodChoice)choices.push(woodChoice);
      if(memory?.active(save))choices.push(...sisterChoice(id));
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
      world.speak('“You’re here to drive me out, too?”',homeArt('well-shadow'),[['Lift your torch',raiseTorch]],'A voice in the dark');
    }
    function meetNera(){
      function fear(){
        world.speak('I used to eat at their tables. Now I hear the bolts slide shut.',homeArt('shutters-barred'),[['Tell me again',meetNera]]);
      }
      function answer(){
        world.speak('No. The worst thing it stole was people’s compassion.',homeArt('shutters-barred'),[['How?',fear]]);
      }
      function losses(){
        world.speak('I was lucky. Others lost much more than the color of their hair.',homeArt('shade-hair'),[
          ['Do you mean Dolin?',answer],['The singer who lost her voice?',answer]
        ]);
      }
      const choices=[['What did it take from others?',losses],...(root.WillowmereSisterTalk?sisterChoice('nera',meetNera):[])];
      if(memory?.active(save))choices.push(['Did you carry a compass?',()=>{
        world.speak('No, love. I’ve lived here since before that girl was born.',art('nera-portrait'),[['Tell me again',meetNera]]);
      }]);
      world.speak('I’m Nera. A Shade stole the light from my hair.',art('nera-portrait'),choices);
    }
    function action(id){
      reload();
      if(!active()||busy||!label(id))return false;
      if(night?.action(id))return true;
      const s=sceneStory();
      switch(id){
        case 'brina':
          if(!s.eastBrinaHeard&&!write(f=>{f.story.eastBrinaHeard=true;}))return false;
          if(night?.step()==='supper'){
            world.speak('Give that bowl to Oren while it’s warm.',art('pip-homecoming'),offer('brina'),'Brina');
            break;
          }
          world.speak(s.eastBakeryLit?'My oven’s bright again. The root ran toward the village well.':'My oven’s gone dark. Look at the roots around its mouth.',homeArt(s.eastBakeryLit?'oven-relit':'cold-oven'),offer('brina'));
          break;
        case 'oven':
          if(!s.eastBakeryLit)return fight('oven');
          world.speak('The root is gone. The oven casts your shadow again.',homeArt('oven-relit'));
          break;
        case 'oren': {
          if(night?.talk(offer('oren')))break;
          const [line,picture]=s.eastGrateRaised
            ? ['The public well is next door. Those steps lead to the sluice.',homeArt('gold-steps')]
            : s.eastBellHeard
              ? ['The well is next door. Use the counterweights to lift its grate.',homeArt('counterweights')]
              : s.eastBakeryLit
                ? ['I look after the village well. It’s next door, and the bucket comes up dry.',homeArt('empty-bucket')]
                : ['Brina’s oven is burning. Why is her window black?',homeArt('gate-window')];
          world.speak(line,picture,offer('oren'),'Oren, the well keeper');
          break;
        }
        case 'bucket':
          if(!s.eastBellHeard&&!write(f=>{f.story.eastBellHeard=true;}))return false;
          soundWellBell();
          world.speak('The bucket is empty. The bell rings below the grate. Find where the water went.',homeArt('empty-bucket'));
          break;
        case 'weights':liftGrate();break;
        case 'guardian':return fight('guardian');
        case 'sunrise':
          if(s.eastSunriseFreed&&night?.step()==='finished'){
            world.speak('The fork rings against the third cut. Her compass pointed down.',homeArt('sounding-plate'),null,'Lower Cistern · Third Arch');
            break;
          }
          if(s.eastSunriseFreed){
            world.speak('Three cuts in bronze: “Lower Cistern · Third Arch.”',homeArt('sounding-plate'));
            break;
          }
          if(!s.eastSluiceBalanced){
            function setSluice(first=true){
              world.speak(first?'48 buckets flow in. 19 leak away. How many still reach the well?':'That is not enough. Take 19 away from 48.',null,
                [24,29,39].map(amount=>[amount+' buckets',()=>{
                  if(amount!==29){setSluice(false);return;}
                  if(!write(f=>{
                    if(!f.story.eastGuardianDefeated||f.story.eastSunriseFreed)return false;
                    f.story.eastSluiceBalanced=true;
                  }))return;
                  world.refresh();
                  world.speak('The sluice is set. Pull the lever.',null,[['Pull the sluice lever',()=>action('sunrise')]]);
                }]),'Set the sluice');
            }
            setSluice();
            break;
          }
          if(!write(f=>{
            if(!f.story.eastGuardianDefeated||!f.story.eastSluiceBalanced||f.story.eastSunriseFreed)return false;
            f.story.eastWaterRestored=true;
            // Keep the former chapter-completion flag for existing campaign/cure gates.
            f.story.eastSunriseFreed=true;
            (f.inventory||={}).eastSoundingPlate=true;
          }))return false;
          world.speak('Water runs back to the well. The roots are still carrying light deeper.',art('underwell'));
          break;
        case 'villagers':
          if(s.eastWaterRestored&&!s.eastWellThanksSeen&&!write(f=>{f.story.eastWellThanksSeen=true;}))return false;
          world.speak(s.eastSunriseFreed?'Look! We can fill our jugs again.': 'Not a drop. Can you find where the water went?',
            homeArt(s.eastSunriseFreed?'well-jugs-full':'well-jugs-empty'),sisterChoice('wellNeighbors',()=>action('villagers')),s.eastSunriseFreed?'Water for the village':'The dry well',
            {alt:s.eastSunriseFreed?'The two neighbors fill their jugs from a flowing spout.':'Two neighbors hold empty jugs under a dry spout.'});
          break;
        case 'echo':
          world.speak('In the water, you glimpse her hand holding out the compass. A ripple carries it away.', memory.picture);
          break;
        case 'woodShelf':world.speak('The rope is drying. The bucket is ready for its next trip.',art('oren-shelf'));break;
        case 'woodBench':world.speak('A dry place for the tools, and a seat to take off wet boots.',art('oren-bench'));break;
        case 'sella':world.speak('My bells aren’t moving. That sound comes from under the well.',homeArt('still-bells'),offer('sella'));break;
        case 'nera':if(trail(save).met)meetNera();else shadow();break;
        case 'gate':
          if(watch){
            world.speak(s.eastWaterRestored||s.eastSunriseFreed?'The jugs are full again. But the roots still carry light below.':
              s.eastBakeryLit?'I saw roots run from Brina’s oven toward the well. Check the bucket.':
              'I saw Brina’s window go black. Start at the bakery.',homeArt(s.eastBakeryLit?'gate-root':'gate-window'),offer('edra'),'Edra at the watch shelter');
            break;
          }
          world.speak(s.eastSunriseFreed?'You brought the water back. The roots still take light under the gate.':
            s.eastBakeryLit?'I shut the gate when the lights died. The roots slipped under it toward the well.':
            'I shut the gate. See Brina’s window? Her oven is still burning.',homeArt(s.eastBakeryLit?'gate-root':'gate-window'),offer('edra'));
          break;
        default:return houses?.action(id)||false;
      }
      world.refresh();
      return true;
    }
    const memoryWalk=memory?.tracker(ms=>!memory.eligible(save)||write(s=>memory.advance(s,ms)));
    const surprise=root.WillowmereMemorySurprise;
    let surprised=surprise?.eligible(save)?surprise.read(root.localStorage,key):null;
    const surpriseWalk=memory?.tracker(ms=>{
      if(!active()||!surprised)return false;
      const ok=surprise.walk(root.localStorage,key,ms);
      surprised=surprise.read(root.localStorage,key);
      return ok;
    });
    function streetWalk(dt,clear){
      if(active()&&!busy&&surprised&&surprise.eligible(save)){
        if(surprised.left>0)surpriseWalk.walk(dt,surprised.left);
        if(clear&&surprised?.left<=0){
          const target=surprise.road(root.localStorage,root.sessionStorage,key,true);
          if(target){pause(true);root.location.assign(target);return true;}
        }
      }
      if(!active()||busy||!memory||(!memory.eligible(save)&&!memory.due(save)))return false;
      if(!memory.due(save))memoryWalk.walk(dt,memory.remaining(save));
      if(!clear||!memory.due(save))return false;
      const url=memory.resumeRoad(save,true)||memory.openRoad(root.sessionStorage,key,true);
      if(!url)return false;
      pause(true);root.location.assign(url);return true;
    }
    function step(length,room){
      if(room!=='street'||busy||!Number.isFinite(length)||length<=0)return false;
      // Leave the walk to supper quiet. The two authored fights replace
      // random lane ambushes while the lantern trail is active.
      if(night?.step()&&!['sounding','finished'].includes(night.step()))return false;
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
    root.addEventListener('willowmere:inventory-change',refresh);
    root.addEventListener('storage',e=>{
      if(surprise&&e.key===surprise.namespace(key))surprised=surprise.read(root.localStorage,key);
      if(!e.key||e.key===key||e.key==='willowmere-selected-character-v1'||!active())refresh();
    });
    root.addEventListener('pagehide',()=>{if(bellAudio){bellAudio.close().catch(()=>{});bellAudio=null;nextBell=0;}});
    root.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
    root.addEventListener('pagehide',()=>{memoryWalk?.flush();surpriseWalk?.flush();});
    root.document?.addEventListener('visibilitychange',()=>{if(root.document.hidden){memoryWalk?.flush();surpriseWalk?.flush();}});
    function compassSearch(room){
      if(!memory?.active(save)||memory.descended(save))return null;
      const item=(target,text)=>({quest:'compass',target,text:'Girl with the compass: '+text});
      if(memory.hasCure(save)){
        const path=wellGuidance(room);
        return item(path.target,path.objective);
      }
      if(!memory.asked(save,'alchemist'))return item('exit','Ask the Alchemist about her.');
      if(memory.readyForCure(save))return item('exit','Bring the three clues to the Alchemist.');
      const remaining=Object.keys(evidence).filter(id=>!memory.evidenceFound(save,id));
      const id=remaining.find(id=>room!=='street'&&evidence[id].room===room&&memory.available(save,id))||
        remaining.find(id=>memory.available(save,id))||remaining[0];
      if(!id)return null;
      const {room:where,place,person}=evidence[id];
      if(!memory.available(save,id)){
        const path=wellGuidance(room);
        return item(path.target,path.objective);
      }
      return item(routeTarget(room,where,place),'Ask '+person+' about her.');
    }
    const houseSides=room=>{
      if(room==='lampBend'||room==='lampHouse')return [];
      const all=[...(houses?.sides(room)||[]),...(woodwork?.sides(room)||[])];
      const compass=compassSearch(room);
      if(compass)all.push(compass);
      return all;
    };
    return {lampStates,saveLamp,houseSides,selectedSearch,selectSearch,read:()=>save,sceneStory,wellGuidance,objective:room=>guidance(room).objective,guidance,side,action,step,streetWalk,location,remember,active,label,setRoom};
  }
  root.WillowmereEastChapter=Object.freeze({bind});
})(globalThis);
