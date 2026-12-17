/* A hunt chooses an existing road encounter. Its receipt is settled together
   with the ordinary payout, after the last living enemy is defeated. */
(function(root){
  'use strict';
  const hunts=[
    {id:'carry',foe:'slime',goal:1,instruction:'Win a fight using addition with carrying.'},
    {id:'sixes',foe:'rat',goal:1,instruction:'Beat a rat pack. Get one answer right from the 6× table.'},
    {id:'block',foe:'hound',goal:2,instruction:'Win two fights. Subtract to block a hound in each.'}
  ];
  function offer(save,state){
    if(save.testKit||state.hunt?.stamped)return null;
    const available=hunts.filter(h=>{
      if(h.id==='sixes')return root.WillowmereEncounterPacing.canTrackRatPacks(save);
      if(h.id==='block')return save.level>=2 && save.roamWins>0 && root.WillowmereInventory.hasEquippedShield(save);
      return true;
    });
    if(state.hunt?.id)return available.find(h=>h.id===state.hunt.id)||null;
    return available[state.day%available.length];
  }
  function credit(battle){
    const h=battle.hunt;
    if(!h)return null;
    if(h.id==='block'&&!battle.huntBlock)return null;
    if(h.id==='sixes'&&(!battle.pack||!battle.huntSix))return null;
    if(h.id==='carry'&&!battle.huntCarry)return null;
    return {day:h.day,id:h.id};
  }
  function settle(state,credit){
    const previous=state.hunt;
    const def=hunts.find(h=>h.id===credit?.id);
    if(!def||state.day!==credit.day||previous?.stamped||(previous&&previous.id!==credit.id))return previous;
    const count=Math.min(def.goal,(previous?.count||0)+1);
    return {day:state.day,id:def.id,count,stamped:count===def.goal};
  }
  function instructions(h,state,action){
    if(!h)return '';
    const progress=h.goal>1?' '+(state.hunt?.count||0)+'/'+h.goal+' blocks.':'';
    return '<div class="six-hunt"><h3>Today’s Hunt</h3><p>'+h.instruction+progress+'</p>'+
      '<button class="primary" type="button" '+action+'>Find a fight</button></div>';
  }
  const api=Object.freeze({offer,settle,credit,instructions});
  root.WillowmereHunt=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
