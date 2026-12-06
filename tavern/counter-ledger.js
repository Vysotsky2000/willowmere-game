(function(root,factory){
  const node=typeof module==='object';
  const api=factory(node?require('../assets/willowmere-inventory.js'):root.WillowmereInventory,
    node?require('../assets/hearty-meal.js'):root.WillowmereHeartyMeal);
  if(typeof module==='object')module.exports=api;else root.MaraLedger=api;
})(globalThis,function(bag,meal){
  'use strict';
  const natural=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  const ingredients={
    riverPerch:['River perch',30,'Fish from the bank north of the bridge.'],
    riverSalmon:['River salmon',45,'Fish at the riverbank. Salmon sometimes come up with perch.'],
    riverClam:['River clam',18,'Dive and gather a clam on the riverbed.'],
    gardenVegetables:['Garden vegetables',15,'Ask Garrick for vegetables at his garden.'],
    crowMeat:['Crow meat',25,'Win an encounter with a dusk crow.'],
    burdockRoot:['Burdock root',8,'Dig burdock beside the forest campsite.'],
    wildMint:['Wild mint',6,'Pick wild mint beside the forest campsite.'],
    chamomile:['Chamomile',6,'Gather chamomile beside the forest campsite.']
  };
  const recipes={
    heartyMeat:{name:'Beef and barley soup',needs:[],price:60,hp:0,art:'beef',hearty:true,action:'Mara ladles beef, barley and carrots from the hearth.'},
    heartyFish:{name:'River fish chowder',needs:[],price:50,hp:0,art:'fish',hearty:true,action:'Mara stirs river fish and potatoes into the hot broth.'},
    perch:{name:'Pan-fried perch',needs:['riverPerch'],price:70,hp:2,art:0,action:'Turn the perch in browned butter.'},
    salmon:{name:'Smoked salmon',needs:['riverSalmon'],price:65,hp:2,art:1,action:'Lift the salmon from the alder smoke.'},
    stew:{name:'Clam stew',needs:['riverClam'],price:45,hp:2,art:2,action:'Simmer the clams in cream.'},
    roast:{name:'Roasted garden vegetables',needs:['gardenVegetables'],price:35,hp:1,art:3,action:'Roast the roots until their edges caramelise.'},
    pie:{name:'Crow-and-root pie',needs:['crowMeat','burdockRoot'],price:75,hp:3,art:4,action:'Crimp the crust and slide it into the oven.'},
    soup:{name:'River fish soup',needs:['riverPerch'],price:50,hp:0,art:5,action:'Ladle the broth into a travelling crock.'},
    brew:{name:'Root brew',needs:['burdockRoot'],price:15,hp:2,art:6,drink:true,action:'Steep the bruised burdock root.'},
    mint:{name:'Wild mint tea',needs:['wildMint'],price:12,hp:1,art:7,drink:true,action:'Bruise the mint, then pour the hot water.'},
    chamomile:{name:'Chamomile tea',needs:['chamomile'],price:14,hp:1,art:8,drink:true,action:'Steep the golden flower heads.'}
  };
  function wealth(s){
    return natural(s.gold)*100+natural(s.silver)*(s.maraCounter?.decimalPurse?10:25)+natural(s.copper);
  }
  function coins(total){
    return {gold:Math.floor(total/100),silver:Math.floor(total%100/10),copper:total%10};
  }
  const amount=(value)=>Object.entries(coins(value)).filter(([,n])=>n).map(([key,n])=>n+' '+key).join(' + ')||'0 copper';
  const revision=s=>natural(s.maraCounter?.revision);
  const serving=(s,id)=>natural(s.maraCounter?.servings?.[id]);
  const hp=s=>Number.isFinite(s.hp)?s.hp:4;
  const maxHp=s=>Math.max(1,Number(s.maxHp)||4);
  const healing=(s,id)=>Math.max(0,Math.min(recipes[id].hp,maxHp(s)-2,maxHp(s)-hp(s)));
  function reason(s,kind,id){
    if(s.testKit)return 'Turn off Test Kit to trade.';
    if(kind==='eat'){
      if(!serving(s,id))return 'That serving is gone.';
      if(recipes[id].hearty)return meal.remaining(s)?'You’re still fortified. Mara will keep this bowl warm.':'';
      return !healing(s,id)?'You’re full. Mara will keep it warm.':'';
    }
    if(kind==='sell')return bag.ingredientCount(s,id)?'':ingredients[id][2];
    const item=recipes[id],missing=item.needs.find(key=>!bag.ingredientCount(s,key));
    if(missing)return ingredients[missing][2];
    if(id==='soup'&&s.inventory?.riverFishSoup)return 'Deliver your soup to Alden, Nell or Ilya first.';
    return wealth(s)<item.price?'Sell ingredients to fill your purse.':'';
  }
  function quote(s,kind,id){
    if(!['cook','sell','eat'].includes(kind)||!Object.hasOwn(kind==='sell'?ingredients:recipes,id)||reason(s,kind,id))return null;
    const price=kind==='sell'?ingredients[id][1]:recipes[id].price;
    const change=kind==='cook'&&natural(s.maraCounter?.orders)%2===1&&wealth(s)>=100;
    return {kind,id,price,change,revision:revision(s),target:change?100-price:price};
  }
  // The displayed quote is a snapshot. Reprice and check stock at the single commit point.
  function settle(s,offer,tender){
    if(!offer||revision(s)!==offer.revision)return {status:'stale'};
    const {kind,id}=offer,fresh=quote(s,kind,id);
    if(!fresh||fresh.target!==offer.target||fresh.change!==offer.change)return {status:'stale'};
    const next={...s,inventory:{...s.inventory},maraCounter:{...s.maraCounter,revision:revision(s)+1}};
    const book=next.maraCounter;
    if(kind==='eat'){
      const hearty=!!recipes[id].hearty,gain=healing(s,id);
      if(hearty&&!meal.arm(next))return {status:'stale'};
      if(!hearty)next.hp=hp(s)+gain;
      book.servings={...book.servings,[id]:serving(s,id)-1};
      return {status:'eaten',save:next,gain,hearty};
    }
    if(tender!==fresh.target){
      next.hp=Math.min(hp(s),Math.max(1,hp(s)-1));
      return {status:'refused',save:next,loss:hp(s)-next.hp};
    }
    const sell=kind==='sell';
    Object.assign(next,coins(wealth(s)+(sell?fresh.price:-fresh.price)));
    book.decimalPurse=true;
    for(const key of sell?[id]:recipes[id].needs)bag.changeIngredient(next,key,-1);
    if(!sell){
      book.orders=natural(book.orders)+1;
      book.recipes={...book.recipes,[id]:true};
      if(id==='soup')next.inventory.riverFishSoup=true;
      else book.servings={...book.servings,[id]:serving(s,id)+1};
    }
    return {status:sell?'sold':'cooked',save:next};
  }
  return {ingredients,recipes,wealth,coins,amount,revision,serving,healing,reason,quote,settle};
});
