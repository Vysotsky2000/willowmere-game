/* Each successful pour or drink updates one hero in a single save write. */
(function(root){
  'use strict';
  const bag = root.WillowmereInventory || (typeof require === 'function' && require('./willowmere-inventory.js'));
  const clarity = () => root.WillowmereClarity || (typeof require === 'function' && require('./clarity-potion.js'));
  const ingredients = {
    wildMint: {name:'Wild mint', tile:0, clue:'Pick mint at the forest campsite.'},
    gardenVegetables: {name:'Garden vegetables', tile:2, clue:'Ask Garrick at his garden for vegetables.'},
    chamomile: {name:'Chamomile', tile:1, clue:'Gather chamomile at the forest campsite.'}
  };
  const recipes = {
    clarity:{name:'Clarity Potion', need:'chamomile', effect:'Shows the running total in your next Dusk Crow fight.', hue:35},
    mending:{name:'Mending Potion', need:'gardenVegetables', effect:'Restores up to ½ heart now.', hue:130},
    frostward:{name:'Frostward Potion', need:'wildMint', effect:'Softens the next magic hit by ¼ heart.', hue:0},
    antidote:{name:'Antidote', need:'wildMint', second:'chamomile', effect:'Clears poison immediately.', hue:274}
  };
  function trusted(s){
    return !!s && !s.testKit && !!s.story?.alchemistSearch?.rescued;
  }
  function requestAntidote(s){
    if (!trusted(s) || s.alchemy?.antidoteQuest) return false;
    (s.alchemy ||= {}).antidoteQuest = 'gathering';
    return true;
  }
  function hasAntidoteHerbs(s){
    return bag.ingredientCount(s,'wildMint') > 0 && bag.ingredientCount(s,'chamomile') > 0;
  }
  function learnAntidote(s){
    if (!trusted(s) || s.alchemy?.antidoteQuest !== 'gathering' || !hasAntidoteHerbs(s)) return false;
    s.alchemy.antidoteQuest = 'learned';
    return true;
  }
  function poisonTurns(s){
    return Number.isInteger(s?.poisonTurns) ? Math.min(3,Math.max(0,s.poisonTurns)) : 0;
  }
  function poison(s){
    if (!s || s.testKit || !(s.hp > 0) || poisonTurns(s)) return false;
    s.poisonTurns = 3;
    return true;
  }
  function tickPoison(s){
    const turns = poisonTurns(s);
    if (!turns || s.testKit || !(s.hp > 0)) return false;
    s.hp = Math.max(1,s.hp-1);
    if (turns === 1) delete s.poisonTurns;
    else s.poisonTurns = turns - 1;
    return true;
  }
  function count(s,id){
    if (id === 'clarity') return Number(clarity().status(s).bottle);
    const n = s?.alchemy?.bottles?.[id];
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  }
  function bottlesPerBrew(s,id){
    if (!s?.alchemy?.taught) return 1;
    const rank = Number(s.skills?.Alchemy) || 0;
    return (id === 'mending' && rank >= 1) || (id === 'frostward' && rank >= 2) ? 2 : 1;
  }
  function batch(s,id){
    if (!trusted(s) || !Object.hasOwn(recipes,id)) return null;
    const antidote = id === 'antidote';
    if (antidote && s.alchemy?.antidoteQuest !== 'learned') return null;
    const guided = !s.alchemy?.taught && !antidote;
    if (guided && id !== 'mending') return null;
    const revision = (antidote ? s.alchemy.antidoteBatches : s.alchemy?.batches) || 0;
    const shift = (revision % 4) * 3;
    const divided = id === 'clarity';
    const target = guided ? 50 : divided ? 72 : antidote ? 64 : 85;
    const first = guided ? 32 : divided ? [6,8,9][Math.floor(revision / 3) % 3] :
      antidote ? [27,38,19,46][revision % 4] : (id === 'mending' ? 37 : 48) + shift;
    const answer = divided ? target / first : target - first;
    const choices = [answer, answer + (divided ? 2 : 10), answer - (divided ? 3 : 8)];
    const rotate = (revision + 1) % choices.length;
    return {id,guided,revision,target,first,answer,divided,bottles:bottlesPerBrew(s,id),choices:[...choices.slice(rotate),...choices.slice(0,rotate)]};
  }
  function unavailable(s,b){
    if (!b) return 'Return after the rescue.';
    if (b.id === 'clarity'){
      const p = clarity().status(s);
      if (p.bottle || p.primed) return 'Use your Clarity Potion first.';
    }
    if (!b.guided){
      for (const key of [recipes[b.id].need,recipes[b.id].second].filter(Boolean)){
        if (!bag.ingredientCount(s,key)) return ingredients[key].clue;
      }
    }
    return '';
  }
  function brew(s,offer,amount){
    const b = batch(s,offer?.id);
    if (!b || b.revision !== offer.revision || b.guided !== offer.guided ||
        b.bottles !== offer.bottles || amount !== b.answer || unavailable(s,b)) return false;
    if (b.id === 'clarity' && !clarity().earn(s)) return false;
    const a = s.alchemy ||= {};
    if (b.id !== 'clarity') (a.bottles ||= {})[b.id] = count(s,b.id) + b.bottles;
    if (!b.guided) bag.changeIngredient(s,recipes[b.id].need,-1);
    if (b.id === 'antidote'){
      bag.changeIngredient(s,recipes.antidote.second,-1);
      a.antidoteBatches = b.revision + 1;
    } else {
      a.taught = true;
      a.batches = b.revision + 1;
    }
    return true;
  }
  function drink(s,id){
    if (!s || s.testKit || !Object.hasOwn(recipes,id) || !count(s,id)) return false;
    if (id === 'clarity') return clarity().drink(s);
    if (id === 'antidote'){
      if (!poisonTurns(s)) return false;
      delete s.poisonTurns;
    } else if (id === 'mending'){
      if (!(s.hp > 0 && s.hp < s.maxHp)) return false;
      s.hp = Math.min(s.maxHp,s.hp+2);
    } else {
      if (s.alchemy.frostward) return false;
      s.alchemy.frostward = true;
    }
    s.alchemy.bottles[id]--;
    return true;
  }
  function absorb(s,damage){
    if (!s?.alchemy?.frostward || s.testKit || damage <= 0) return damage;
    s.alchemy.frostward = false;
    return damage - 1;
  }
  function transaction(key,update){
    return navigator.locks ? navigator.locks.request('willowmere-potions-'+key, update) : Promise.resolve(update());
  }
  const api = Object.freeze({recipes,ingredients,trusted,requestAntidote,hasAntidoteHerbs,learnAntidote,
    poisonTurns,poison,tickPoison,count,batch,unavailable,brew,drink,absorb,transaction});
  root.WillowmereAlchemy = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
