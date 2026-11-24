(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereDive=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:26});
  const maxBreath=5;
  const names=Object.freeze(['Just below the surface','Between the reeds','At the riverbed']);
  function at(hero,passable){
    return Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&passable(spot);
  }
  function begin(){return {depth:0,breath:maxBreath,reachedBed:false,end:null};}
  function move(run,action){
    if(!run||run.end)return run;
    if(action==='surface')return {...run,end:'surface'};
    const next=run.depth+(action==='deeper'?1:action==='shallower'?-1:0);
    if(!['deeper','shallower'].includes(action)||next<0||next>=names.length)return run;
    const breath=run.breath-1;
    return {...run,depth:next,breath,reachedBed:run.reachedBed||next===names.length-1,end:breath===0?'air':null};
  }
  function learned(save){return save?.story?.riverDiveLearned===true;}
  function finish(save,run){
    if(!save||save.testKit||learned(save)||run?.end!=='surface'||!run.reachedBed)return false;
    save.story={...save.story,riverDiveLearned:true};
    return true;
  }
  return {spot,maxBreath,names,at,begin,move,learned,finish};
});
