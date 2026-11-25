(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const question=(text,answer,choices)=>Object.freeze({text,answer,choices:Object.freeze(choices)});
  const questions=[
    question('4 × 6 − 5',19,[14,19,24]), question('3 × 7 + 4',25,[21,28,25]),
    question('6 × 5 − 8',22,[22,28,18]), question('24 ÷ 4 + 9',15,[13,15,17]),
    question('7 × 4 − 9',19,[21,18,19]), question('5 × 8 − 7',33,[33,35,27]),
    question('28 ÷ 4 + 8',15,[12,16,15]), question('6 × 4 + 7',31,[27,31,28])
  ];
  function available(save){return !!save&&!save.testKit&&save.inventory?.riverPerch!==true;}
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
  function hook(run){
    if(run.stage!=='bite')return false;
    run.stage='math';return true;
  }
  function answer(run,n){
    if(run.stage!=='math')return 'unavailable';
    if(n!==run.q.answer)return 'retry';
    run.stage='landed';return 'landed';
  }
  function land(save,run){
    if(!available(save)||!questions.includes(run?.q)||run.stage!=='landed')return false;
    save.inventory={...save.inventory,riverPerch:true};
    run.stage='done';return true;
  }
  function canGift(save){
    return !!save?.story?.healerCatFreed&&!save.testKit&&!save.story.mothFishGift&&save.inventory?.riverPerch===true;
  }
  function giveFish(save){
    if(!canGift(save))return false;
    delete save.inventory.riverPerch;
    save.story.mothFishGift=true;
    return true;
  }
  return {spot,at,cast,tick,hook,answer,land,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});
