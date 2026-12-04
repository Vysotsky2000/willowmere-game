/* One selected hero owns the room checkpoint, story discoveries and combat payouts. */
(function(root){
  'use strict';
  const rooms=['street','bakery','well','depth'];
  const art=name=>'/east-village/art/'+name+'.svg';

  function bind(world){
    const profiles=root.WillowmereProfiles, campaign=root.WillowmereCampaign;
    const key=profiles.saveKey();
    let save, bellAudio, nextBell=0, busy=false, distance=0, nextEncounter=235;
    function reload(){
      try{save=JSON.parse(root.localStorage.getItem(key))||{};}
      catch{save={};}
    }
    reload();
    const active=()=>profiles.saveKey()===key&&campaign.canEnter(save,'eastVillage');
    const legal=room=>rooms.includes(room)&&(room!=='depth'||!!save.story.eastGrateRaised);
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
      return pos&&legal(pos.room)?{...pos}:{room:'street'};
    }
    function setRoom(room){
      return write(s=>{
        if(!legal(room))return false;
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
    function label(id){
      const s=save.story||{};
      switch(id){
        case 'brina':return 'Talk to Brina';
        case 'oven':return s.eastBakeryLit?'Look into the oven':s.eastBrinaHeard?'Smother the Oven Briar':null;
        case 'oren':return 'Talk to Oren';
        case 'bucket':return s.eastBakeryLit&&!s.eastGrateRaised?'Draw up the bucket':null;
        case 'weights':return s.eastBellHeard&&!s.eastGrateRaised?'Arrange counterweights':null;
        case 'guardian':return s.eastGrateRaised&&!s.eastGuardianDefeated?'Face the bell guardian':null;
        case 'sunrise':return s.eastGuardianDefeated?(s.eastSunriseFreed?'Read the sounding plate':'Free the trapped sunrise'):null;
        case 'echo':return s.eastSunriseFreed&&s.compassMemoryTaken?'Look into the reflection':null;
        case 'sella':return 'Visit Sella’s workshop';
        case 'gate':return 'Look at the East Gate';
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
        kind,save,streetIndex:serial,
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
          if(kind==='oven')world.speak('Follow that root to Oren’s well.',art('oren'));
          if(kind==='guardian')world.speak('A piece of sunrise is caught in the roots.',art('underwell'));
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
          if(save.story.eastGrateRaised)world.speak('The open grate lets a stripe of gold onto the stairs.');
        }
      });
    }
    function soundWellBell(){
      const Audio=root.AudioContext||root.webkitAudioContext;
      if(!Audio)return;
      try{
        if(root.localStorage.getItem('willowmere-ambient-audio-v1')==='0'||
           root.localStorage.getItem('willowmere-overworld-music-enabled-v1')==='0')return;
        bellAudio||=new Audio();
        if(bellAudio.state==='suspended')bellAudio.resume().catch(()=>{});
        const start=bellAudio.currentTime+.55;
        if(start<nextBell)return;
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
    function action(id){
      reload();
      if(!active()||busy||!label(id))return false;
      const s=save.story;
      switch(id){
        case 'brina':
          if(!s.eastBrinaHeard&&!write(f=>{f.story.eastBrinaHeard=true;}))return false;
          world.speak(s.eastBakeryLit?'Look by Oren’s well. I saw the root go under his door.':'The flame is still there. Where did its light go?',art(s.eastBakeryLit?'oren':'brina'));
          break;
        case 'oven':
          if(!s.eastBakeryLit)return fight('oven');
          world.speak('The oven casts your shadow clear across the tiles.',art('brina'));
          break;
        case 'oren':
          world.speak(s.eastGrateRaised?'Those steps were under water yesterday.':s.eastBellHeard?'The weights to the right of the well lift the grate.':s.eastBakeryLit?'Pull up the bucket. Tell me what you hear.':'Brina sent up smoke at dawn. Her window stayed black.',art('oren'));
          break;
        case 'bucket':
          if(!s.eastBellHeard&&!write(f=>{f.story.eastBellHeard=true;}))return false;
          soundWellBell();
          world.speak('The bucket is dry. Far below, a bell rings once.',art('oren'));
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
            world.speak('Dawn touches the stone. One thin root still carries gold down.',art('underwell'));
          }else world.speak('Three cuts in bronze: “Lower Cistern · Third Arch.”',art('underwell'));
          break;
        case 'echo':
          world.speak('For a moment, a girl’s hand rests beside yours. The water moves.', '/shop/sister-memory-v1.svg');
          break;
        case 'sella':world.speak('My bells hang still when the one below rings.',art('sella'));break;
        case 'gate':world.speak('Edra has barred the gate. The roots pass beneath it.',art('edra'));break;
        default:return false;
      }
      world.refresh();
      return true;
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
    return {read:()=>save,objective:room=>campaign.eastObjective(save,room),action,step,location,remember,active,label,setRoom};
  }
  root.WillowmereEastChapter=Object.freeze({bind});
})(globalThis);
