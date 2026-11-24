(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const problems=Object.freeze([
    Object.freeze({prompt:'3 × 4',answer:12,choices:Object.freeze([10,12,14])}),
    Object.freeze({prompt:'2 × 6',answer:12,choices:Object.freeze([12,8,16])}),
    Object.freeze({prompt:'4 × 5',answer:20,choices:Object.freeze([16,24,20])}),
    Object.freeze({prompt:'3 × 6',answer:18,choices:Object.freeze([21,18,15])})
  ]);
  function available(save){
    return !!save&&!save.testKit&&!save.inventory?.riverPerch&&!save.story?.mothFishGift;
  }
  function at(hero,save,reachable){
    return available(save)&&Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&reachable(spot);
  }
  function catchFish(save,question,answer){
    if(!available(save)||!problems.includes(question)||question.answer!==answer)return false;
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
  return {spot,problems,at,catchFish,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});
