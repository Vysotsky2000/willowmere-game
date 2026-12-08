/* One road encounter uses the ordinary combat engine. Only the interrupted
   exchange and the unacknowledged story beat need extra save state. */
(() => {
  'use strict';
  const trail=window.WillowmereMemoryTrail;
  const beats=['still','reach','strands','sister','dissolve','face','purpose','empowered','fight'];
  const empowered=new Set(['empowered','fight','compass','reason','reward']);
  function stamp(story){
    const fight=story?.memoryThief;
    return JSON.stringify([fight?.token,fight?.revision,story?.compassMemoryTaken===true,story?.girlTrail?.roadSpell]);
  }
  function canEnter(save,storage,key,token){
    if(!token||save?.testKit)return false;
    const fight=save?.story?.memoryThief;
    if(fight)return fight.token===token;
    return trail.ticket(storage,key,token)&&(trail.eligible(save)||save.story.girlTrail?.roadSpell===token);
  }
  function checkpoint(M){
    if(M.save())return Promise.resolve(true);
    window.WillowmereThiefScene.close(M);
    if(M.battle?.memoryStale)return Promise.resolve(false);
    return new Promise(resolve=>{
      const retry=()=>{
        if(!M.save()){
          if(M.battle?.memoryStale)resolve(false);
          return;
        }
        M.close();resolve(true);
      };
      M.open('<h2>Couldn’t save this moment</h2><p>Make room on this device, then try again.</p><button type="button" class="option" data-memory-retry>Retry save</button>',false);
      const button=M.$('dialog').querySelector('[data-memory-retry]');
      button.onclick=retry;button.focus({preventScroll:true});
    });
  }
  async function show(M){
    const b=M.battle, record=M.s.story.memoryThief;
    if(!b||b.memoryStale||!record||M.battleDone)return;
    const phase=record.phase;
    b.hp=record.hp;
    b.enemy={...b.enemy,hp:record.maxHp,attack:empowered.has(phase)?2:1};
    b.memoryEmpowered=empowered.has(phase);
    M.$('battle').dataset.memoryEmpowered=String(b.memoryEmpowered);
    M.battleHearts();
    if(phase==='opening'||phase==='fight'){
      window.WillowmereThiefScene.close(M);
      if(record.counter){b.busy=true;M.enemyStrike();}
      else M.combatQuestion();
      return;
    }
    b.busy=true;
    if(phase==='reward'){window.WillowmereThiefScene.close(M);M.victory();return;}
    if(phase==='compass'||phase==='reason'){
      window.WillowmereBattleMusic?.stop();
      M.animateBattle('victory');M.$('monster').classList.add('dead');
    }else M.animateBattle('idle');
    M.$('combat-question').replaceChildren();
    M.$('battle-message').classList.remove('is-visible');
    let acknowledged=false;
    window.WillowmereThiefScene.play(M,phase,async()=>{
      if(acknowledged||M.battle!==b||b.memoryStale||record.phase!==phase)return;
      acknowledged=true;
      const next=phase==='compass'?'reason':phase==='reason'?'reward':beats[beats.indexOf(phase)+1];
      if(next==='dissolve'&&!trail.cast(M.s,record.token))return;
      if(next==='empowered')record.hp=Math.max(record.hp,Math.ceil(record.maxHp/2));
      record.phase=next;
      if(await checkpoint(M))show(M);
    });
  }
  async function begin(M,token){
    const b=M.battle,story=M.s.story;
    b.memoryToken=token;b.busy=true;
    window.WillowmereThiefScene.preload();
    let changed=!story.memoryThief||story.memoryThief.retreated;
    if(!story.memoryThief){
      const legacy=story.compassMemoryTaken&&story.girlTrail?.roadSpell===token;
      const weapon=window.WillowmereInventory.weaponDamage(M.s);
      // Three ordinary exchanges, then a special guard on the fourth counter.
      // Even a late hero's combination leaves enough health to see the theft.
      const maxHp=Math.max(6,weapon*(M.s.feats.includes('combo2')?9:M.s.feats.includes('combo')?8:6));
      story.memoryThief={token,east:trail.fromEast(sessionStorage,M.KEY,token),
        phase:legacy?'fight':'opening',rounds:0,hp:legacy?Math.ceil(maxHp/2):maxHp,maxHp,
        startXP:b.startXP,revision:0,counter:false};
    }else if(story.memoryThief.phase==='dissolve'){
      // The theft and its flag already committed. Return to the first message.
      story.memoryThief.phase='face';changed=true;
    }
    delete story.memoryThief.retreated;
    b.startXP=story.memoryThief.startXP;
    if(story.memoryThief.east)history.replaceState({...history.state,memoryEastFor:M.KEY},'');
    if(!changed||await checkpoint(M))show(M);
  }
  function hit(M,b,dealt,firstStrike){
    const record=M.s.story.memoryThief;
    const hp=Math.max(record.phase==='opening'?1:0,b.hp-dealt);
    if(firstStrike){
      if(b.badgeFact)window.WillowmereBadgeProgress?.math(M.s,...b.badgeFact);
      M.s.xp++;
      if(record.phase==='opening')record.rounds++;
    }
    record.counter=true;
    if(hp===0){record.phase='compass';record.counter=false;}
    record.hp=hp;
    return hp;
  }
  function isTheftCounter(M){
    const record=M.s.story.memoryThief;
    return record?.phase==='opening'&&record.rounds>=4;
  }
  async function breakGuard(M){
    const record=M.s.story.memoryThief;
    record.phase='still';record.counter=false;
    if(await checkpoint(M))show(M);
  }
  function retreat(M){
    const record=M.s.story.memoryThief;
    record.retreated=true;
    record.counter=false;
  }
  window.WillowmereMemoryBattle=Object.freeze({stamp,canEnter,checkpoint,show,begin,hit,isTheftCounter,breakGuard,retreat});
})();
