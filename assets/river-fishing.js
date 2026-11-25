(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const band=[5,6];
  // Each short reel has one safe adjustment per turn, but the fish does not
  // always pull in the same order. No real-time button or reaction penalty.
  const patterns=[
    {start:2,pulls:[1,3,-1]}, // reel, loosen, hold
    {start:5,pulls:[-2,1,2]}, // reel, hold, loosen
    {start:6,pulls:[2,-1,-2]} // loosen, hold, reel
  ];
  const actions=Object.freeze([
    Object.freeze({id:'reel',label:'Reel in',change:2}),
    Object.freeze({id:'hold',label:'Hold steady',change:0}),
    Object.freeze({id:'loosen',label:'Let line out',change:-2})
  ]);
  function available(save){return !!save&&!save.testKit&&save.inventory?.riverPerch!==true;}
  function at(hero,save,reachable){return available(save)&&Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&reachable(spot);}
  function cast(random=Math.random){
    const pattern=patterns[Math.min(patterns.length-1,Math.max(0,Math.floor(random()*patterns.length)))];
    return {pattern,round:0,tension:pattern.start};
  }
  function current(run){
    const pull=run?.pattern?.pulls?.[run.round];
    if(!Number.isInteger(pull))return null;
    return {pull,tension:run.tension,round:run.round,total:run.pattern.pulls.length};
  }
  function adjust(run,id){
    const turn=current(run),action=actions.find(choice=>choice.id===id);
    if(!turn||!action)return {status:'unavailable'};
    const result=turn.tension+turn.pull+action.change;
    if(result<band[0]||result>band[1])return {status:result<band[0]?'slack':'tight'};
    run.tension=result;run.round++;
    return {status:current(run)?'advance':'landed'};
  }
  function land(save,run){
    if(!available(save)||!patterns.includes(run?.pattern)||run.round!==run.pattern.pulls.length)return false;
    save.inventory={...save.inventory,riverPerch:true};
    return true;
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
  return {spot,band,actions,at,cast,current,adjust,land,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});
