(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const api=factory(node?require('./willowmere-inventory.js'):root.WillowmereInventory);
  if(node)module.exports=api;
  else root.WillowmereFishing=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(inventory){
  'use strict';
  const spot=Object.freeze({x:1301,y:574,radius:25});
  const shoals=[
    // Keep the same readable 4 → 6 → 7 progression, but each cast should
    // demand fresh arithmetic rather than repeat the three starter numbers.
    {table:4,good:[12,16,20,24,28,32,36],other:[13,18,22,27,30,33,35,38]},
    {table:6,good:[24,30,36,42,48,54],other:[27,33,39,45,51,55,56]},
    {table:7,good:[28,35,42,49,56,63],other:[29,36,45,48,54,62,64]}
  ];
  const finds=Object.freeze({
    boot:Object.freeze({id:'boot',title:'A waterlogged boot!',label:'Waterlogged boot',item:'riverBoot'}),
    perch:Object.freeze({id:'perch',title:'A river perch!',label:'River perch'}),
    pearl:Object.freeze({id:'pearl',title:'A river pearl!',label:'River pearl',item:'riverPearl'})
  });
  function available(save){return !!save&&!save.testKit;}
  function at(hero,save,reachable){return available(save)&&Math.hypot(hero.x-spot.x,hero.y-spot.y)<=spot.radius&&reachable(spot);}
  function shuffle(values,random){
    const list=values.slice();
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function fillWave(run){
    const {table,good,other}=shoals[run.wave];
    run.table=table;
    run.bubbles=shuffle([...shuffle(good,run.random).slice(0,3),...shuffle(other,run.random).slice(0,3)],run.random);
    run.popped=new Set();
  }
  function cast(random=Math.random){
    const run={stage:'water',wave:0,progress:.23,random};
    fillWave(run);
    return run;
  }
  function advance(run,seconds){
    if(run.stage==='water'&&Number.isFinite(seconds)&&seconds>0){
      run.progress=Math.max(0,run.progress-seconds*(run.wave===0?.005:.011));
      if(run.progress===0)run.stage='escaped';
    }
    return run.stage;
  }
  function pop(run,wave,value){
    if(run.stage!=='water'||run.wave!==wave||!run.bubbles.includes(value)||run.popped.has(value))return 'unavailable';
    run.popped.add(value);
    if(value%run.table!==0){
      run.progress=Math.max(0,run.progress-.045);
      if(run.progress===0)run.stage='escaped';
      return 'slip';
    }
    run.progress+=.078;
    if(run.bubbles.some(n=>n%run.table===0&&!run.popped.has(n)))return 'pull';
    if(run.wave===shoals.length-1){run.stage='landing';return 'landing';}
    run.wave++;
    fillWave(run);
    return 'wave';
  }
  function finishLanding(run){
    if(run.stage!=='landing')return false;
    run.stage='bank';return true;
  }
  function roll(run,random=Math.random){
    if(run.stage!=='bank')return false;
    run.die=Math.min(20,Math.max(1,1+Math.floor(random()*20)));
    run.prize=finds[run.die<=4?'boot':run.die>=19?'pearl':'perch'];
    run.stage='reveal';return true;
  }
  function land(save,run){
    if(!available(save)||run?.stage!=='reveal'||!Object.values(finds).includes(run.prize))return false;
    if(run.prize.id==='perch'){if(!inventory.changePerch(save,1))return false;}
    else save.inventory={...save.inventory,[run.prize.item]:true};
    if(run.die>=16&&run.die<=18)inventory.changeIngredient(save,'riverSalmon',1);
    run.stage='done';return true;
  }
  function canGift(save){
    return !!save?.story?.healerCatFreed&&!save.testKit&&!save.story.mothFishGift&&inventory.perchCount(save)>0;
  }
  function giveFish(save){
    if(!canGift(save)||!inventory.changePerch(save,-1))return false;
    save.story.mothFishGift=true;return true;
  }
  return {spot,at,roundCount:shoals.length,count:inventory.perchCount,cast,advance,pop,finishLanding,roll,land,canGift,giveFish,thankYou:'Moth purrs so loudly his whiskers shake. He leaves the tail on your boot.'};
});
