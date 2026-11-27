/* Willowmere character saves, shared by the village, healer and battles.
   Slot 1 deliberately keeps the original key so an existing hero is never
   migrated, overwritten or stranded by a failed migration. */
(() => {
  'use strict';
  const legacyKey='math-quest-willowmere-v3';
  const selectionKey='willowmere-selected-character-v1';
  const namesKey='willowmere-character-names-v1';
  const sessionKeys=[
    'willowmere-2d-encounter-return','willowmere-2d-encounter-result',
    'willowmere-healer-village-return','willowmere-healer-return',
    'willowmere-healer-wake','willowmere-healer-combat','willowmere-healer-monster',
    'willowmere-tavern-village-return','willowmere-tavern-return',
    'willowmere-tavern-combat','willowmere-tavern-foe','willowmere-tavern-rat-flight'
  ];
  const classes={
    Fighter:{stats:{STR:14,DEX:12,CON:14,INT:10,WIS:10,CHA:10},skills:{Climb:2,Swim:1,Ride:1,'Open Lock':0,Spot:1,Hide:0}},
    Rogue:{stats:{STR:11,DEX:15,CON:12,INT:13,WIS:11,CHA:12},skills:{Climb:1,Swim:1,Ride:1,'Open Lock':3,Spot:2,Hide:0}},
    Ranger:{stats:{STR:13,DEX:14,CON:12,INT:11,WIS:13,CHA:10},skills:{Climb:2,Swim:2,Ride:2,'Open Lock':0,Spot:3,Hide:0}},
    Cleric:{stats:{STR:12,DEX:10,CON:13,INT:10,WIS:15,CHA:12},skills:{Climb:1,Swim:1,Ride:0,'Open Lock':0,Spot:2,Hide:0}}
  };
  const validSlot=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=3?Number(n):null;
  const storageGet=key=>{try{return localStorage.getItem(key);}catch(e){return null;}};
  const storageSet=(key,value)=>{try{localStorage.setItem(key,value);return true;}catch(e){return false;}};
  const readJSON=key=>{try{return JSON.parse(storageGet(key)||'null');}catch(e){return null;}};
  const activeSlot=()=>validSlot(storageGet(selectionKey))||1;
  const selectedExplicitly=()=>{
    const slot=validSlot(storageGet(selectionKey));
    return slot!==null&&readSlot(slot)!==null;
  };
  const saveKey=slot=>(validSlot(slot)||activeSlot())===1?legacyKey:legacyKey+'-slot-'+(validSlot(slot)||activeSlot());
  // Test Kit was temporary: remove only its flag and virtual sword.
  // Real rank, owned gear, quests and test-era badge provenance stay intact.
  const retireTestKit=state=>{
    if(!state||typeof state!=='object'||Array.isArray(state))return false;
    let changed=Object.prototype.hasOwnProperty.call(state,'testKit');
    if(changed)delete state.testKit;
    for(const [item,key] of [[state,'weaponVariant'],[state.shopEquip,'weapon'],[state.equipment,'weapon']]){
      if(item?.[key]==='tester-sword'){delete item[key];changed=true;}
    }
    if(Object.prototype.hasOwnProperty.call(state.shopOwned||{},'tester-sword')){
      delete state.shopOwned['tester-sword'];changed=true;
    }
    if(state.collectionPins?.item?.id==='tester-sword'){delete state.collectionPins.item;changed=true;}
    return changed;
  };
  const readSlot=slot=>{
    if(!validSlot(slot))return null;
    const key=saveKey(slot),state=readJSON(key);
    if(retireTestKit(state))storageSet(key,JSON.stringify(state));
    return state&&typeof state==='object'&&!Array.isArray(state)?state:null;
  };
  const names=()=>{const value=readJSON(namesKey);return value&&typeof value==='object'&&!Array.isArray(value)?value:{};};
  const displayName=slot=>{
    const name=names()[slot];
    return typeof name==='string'&&name.trim()?name.trim():(slot===1?'Original Hero':'Hero '+slot);
  };
  const rename=(slot,name)=>{
    if(!validSlot(slot)||!readSlot(slot))return false;
    const trimmed=String(name||'').replace(/\s+/g,' ').trim().slice(0,22);
    if(!trimmed)return false;
    return storageSet(namesKey,JSON.stringify({...names(),[slot]:trimmed}));
  };
  const create=(slot,name,className)=>{
    if(!validSlot(slot)||readSlot(slot))return false;
    const chosen=classes[className]?className:'Fighter';
    const preset=classes[chosen];
    const state={
      started:true,className:chosen,level:1,xp:0,hp:4,maxHp:4,gold:12,
      weapon:0,armor:0,roamWins:0,streetWins:0,questWins:0,steps:0,
      worldX:1082,worldY:714,questStage:0,activeJob:null,jobProgress:0,
      stats:{...preset.stats},skills:{...preset.skills},feats:[],
      quest:'locked',completed:{},answeredSkills:{},winCount:0,lossCount:0,
      story:{lockpicksFound:false,postLevelWins:0,healerShades:0,healerCatFreed:false,
        healerBarricadeRemoved:false,healerInnerLockOpened:false,healerRescued:false,
        tavernVisited:false,tavernRatScoutsDefeated:false,tavernRatsCleared:false,tavernClueRead:false,
        tavernShadeCleared:false,tavernQuestComplete:false},
      inventory:{lockpickTools:false},
      villagePosition:{x:787,y:544,face:'down'}
    };
    if(!storageSet(saveKey(slot),JSON.stringify(state)))return false;
    const trimmed=String(name||'').replace(/\s+/g,' ').trim().slice(0,22);
    if(trimmed)storageSet(namesKey,JSON.stringify({...names(),[slot]:trimmed}));
    return true;
  };
  const activate=slot=>{
    if(!validSlot(slot)||!readSlot(slot)||!storageSet(selectionKey,String(slot)))return false;
    // A journey-in-progress belongs to the former hero, not the new slot.
    for(const key of sessionKeys){try{sessionStorage.removeItem(key);}catch(e){}}
    return true;
  };
  for(const slot of [1,2,3])readSlot(slot);
  window.WillowmereProfiles={retireTestKit,activeSlot,selectedExplicitly,saveKey,readSlot,displayName,rename,create,activate,classes};
})();
