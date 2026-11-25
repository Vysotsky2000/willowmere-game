(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./willowmere-inventory.js'):root.WillowmereInventory);
  if(node)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(inventory){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const question=(text,answer,choices)=>Object.freeze({text,answer,choices:Object.freeze(choices)});
  const questions=[
    question('4 × 6 − 5',19,[14,19,24]), question('3 × 7 + 4',25,[21,28,25]),
    question('6 × 5 − 8',22,[22,28,18]), question('24 ÷ 4 + 9',15,[13,15,17]),
    question('7 × 4 − 9',19,[21,18,19]), question('5 × 8 − 7',33,[33,35,27]),
    question('28 ÷ 4 + 8',15,[12,16,15]), question('6 × 4 + 7',31,[27,31,28])
  ];
  function available(save){return !!save&&!save.testKit;}
  function at(hero,save,reachable){return available(save)&&Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&reachable(spot);}
  function cast(random=Math.random){
    const q=questions[Math.min(questions.length-1,Math.max(0,Math.floor(random()*questions.length)))];
    return {q,stage:'cast',delay:500+Math.floor(random()*480)};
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
  function answer(run,n,now=0){
    if(run.stage!=='math')return 'unavailable';
    if(n!==run.q.answer){run.retried=true;return 'retry';}
    const elapsed=Math.max(0,now-run.started);
    run.target=run.retried?11:elapsed<=3600?4:elapsed<=7000?8:11;
    run.stage='aim';return 'aim';
  }
  function beginRoll(run){
    if(run.stage!=='aim')return false;
    run.stage='rolling';return true;
  }
  function roll(run,random=Math.random){
    if(run.stage!=='rolling')return 'unavailable';
    run.die=Math.min(20,Math.max(1,1+Math.floor(random()*20)));
    run.stage=run.die>=run.target?'landed':'escaped';
    return run.stage;
  }
  function land(save,run){
    if(!available(save)||!questions.includes(run?.q)||run.stage!=='landed')return false;
    if(!inventory.changePerch(save,1))return false;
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
  return {spot,at,count:inventory.perchCount,cast,tick,hook,answer,beginRoll,roll,land,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});
