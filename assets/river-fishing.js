(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./willowmere-inventory.js'):root.WillowmereInventory);
  if(node)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(inventory){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const rows=[[27,6],[42,5],[36,8],[58,7],[73,9],[16,7],[65,4],[89,6],[24,8],[52,6],[47,8],[34,5],[69,5],[71,6],[53,9],[84,7]];
  const questions=rows.map(([a,b],i)=>{
    const answer=a+b, decoys=[answer-2,answer+(i%3===0?10:2)];
    decoys.splice(i%3,0,answer);
    return Object.freeze({text:a+' + '+b,answer,choices:Object.freeze(decoys)});
  });
  const reelGoal=8, escapeAt=-4.5, drift=.38;
  const finds=Object.freeze({
    boot:Object.freeze({id:'boot',title:'A waterlogged boot!',label:'Waterlogged boot',item:'riverBoot'}),
    perch:Object.freeze({id:'perch',title:'You caught a river perch!',label:'River perch'}),
    pearl:Object.freeze({id:'pearl',title:'A river pearl!',label:'River pearl',item:'riverPearl'})
  });
  function available(save){return !!save&&!save.testKit;}
  function at(hero,save,reachable){return available(save)&&Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&reachable(spot);}
  function cast(random=Math.random){
    const index=Math.min(questions.length-1,Math.max(0,Math.floor(random()*questions.length)));
    return {q:questions[index],index,stage:'cast',delay:500+Math.floor(random()*480),progress:0};
  }
  function tick(run){
    if(run.stage==='cast')run.stage='ripple';
    else if(run.stage==='ripple')run.stage='bite';
    return run.stage;
  }
  function hook(run,now=0){
    if(run.stage!=='bite')return false;
    run.stage='math';run.started=now;return true;
  }
  function advance(run,seconds){
    if(run.stage!=='math'||!Number.isFinite(seconds)||seconds<=0)return run.stage;
    run.progress=Math.max(escapeAt,run.progress-drift*seconds);
    if(run.progress<=escapeAt)run.stage='escaped';
    return run.stage;
  }
  function answer(run,n,now=0){
    if(run.stage!=='math'||!run.q.choices.includes(n))return 'unavailable';
    if(n===run.q.answer){
      run.progress=Math.min(reelGoal,run.progress+2.9);
      run.last='pull';
      if(run.progress===reelGoal){run.stage='aim';return 'aim';}
    }else{
      run.progress=Math.max(escapeAt,run.progress-.95);
      run.last='slip';
      if(run.progress<=escapeAt){run.stage='escaped';return 'escaped';}
    }
    run.index=(run.index+1)%questions.length;
    run.q=questions[run.index];
    run.started=now;
    return run.last;
  }
  function beginRoll(run){
    if(run.stage!=='aim')return false;
    run.stage='rolling';return true;
  }
  function roll(run,random=Math.random){
    if(run.stage!=='rolling')return 'unavailable';
    run.die=Math.min(20,Math.max(1,1+Math.floor(random()*20)));
    run.prize=finds[run.die<=4?'boot':run.die>=19?'pearl':'perch'];
    run.stage='landed';
    return run.stage;
  }
  function land(save,run){
    if(!available(save)||!questions.includes(run?.q)||run.stage!=='landed'||run.progress!==reelGoal)return false;
    if(!Object.values(finds).includes(run.prize))return false;
    if(run.prize.id==='perch'){if(!inventory.changePerch(save,1))return false;}
    else save.inventory={...save.inventory,[run.prize.item]:true};
    run.stage='done';return true;
  }
  function canGift(save){
    return !!save?.story?.healerCatFreed&&!save.testKit&&!save.story.mothFishGift&&inventory.perchCount(save)>0;
  }
  function giveFish(save){
    if(!canGift(save))return false;
    if(!inventory.changePerch(save,-1))return false;
    save.story.mothFishGift=true;
    return true;
  }
  return {spot,reelGoal,escapeAt,at,count:inventory.perchCount,cast,tick,hook,advance,answer,beginRoll,roll,land,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});
