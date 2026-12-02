/* Willowmere character saves, shared by the village, healer and battles.
   Existing heroes keep their original keys. A deleted slot gets a new backing
   key so a stale room cannot write into the next character. */
(() => {
  'use strict';
  const legacyKey='math-quest-willowmere-v3';
  const selectionKey='willowmere-selected-character-v1';
  const namesKey='willowmere-character-names-v1';
  const countKey='willowmere-character-slots-v1';
  const versionKey=slot=>'willowmere-character-generation-v1-'+slot;
  const defaultSlots=3,maxSlots=999;
  const sessionKeys=[
    'willowmere-2d-encounter-return','willowmere-2d-encounter-result',
    'willowmere-healer-village-return','willowmere-healer-return',
    'willowmere-healer-wake','willowmere-healer-combat','willowmere-healer-monster',
    'willowmere-tavern-village-return','willowmere-tavern-return',
    'willowmere-tavern-combat','willowmere-tavern-foe','willowmere-tavern-rat-flight',
    'willowmere-library-village-return','willowmere-library-return','willowmere-library-combat','willowmere-library-foe',
    'willowmere-cottage-return','willowmere-cottage-combat','willowmere-cottage-foe','willowmere-shop-village-return',
    'willowmere-workshop-return','willowmere-garden-roots-return','willowmere-sluice-return','willowmere-altar-wake'
  ];
  const classes={
    Fighter:{stats:{STR:14,DEX:12,CON:14,INT:10,WIS:10,CHA:10},skills:{Climb:2,Swim:1,Ride:1,'Open Lock':0,Spot:1,Hide:0}},
    Rogue:{stats:{STR:11,DEX:15,CON:12,INT:13,WIS:11,CHA:12},skills:{Climb:1,Swim:1,Ride:1,'Open Lock':3,Spot:2,Hide:0}},
    Ranger:{stats:{STR:13,DEX:14,CON:12,INT:11,WIS:13,CHA:10},skills:{Climb:2,Swim:2,Ride:2,'Open Lock':0,Spot:3,Hide:0}},
    Cleric:{stats:{STR:12,DEX:10,CON:13,INT:10,WIS:15,CHA:12},skills:{Climb:1,Swim:1,Ride:0,'Open Lock':0,Spot:2,Hide:0}}
  };
  const validSlot=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=maxSlots?Number(n):null;
  const storageGet=key=>{try{return localStorage.getItem(key);}catch(e){return null;}};
  const storageSet=(key,value)=>{try{localStorage.setItem(key,value);return true;}catch(e){return false;}};
  const readJSON=key=>{try{return JSON.parse(storageGet(key)||'null');}catch(e){return null;}};
  const activeSlot=()=>validSlot(storageGet(selectionKey))||1;
  const selectedExplicitly=()=>{
    const slot=validSlot(storageGet(selectionKey));
    return slot!==null&&readSlot(slot)!==null;
  };
  const version=slot=>{
    const n=Number(storageGet(versionKey(slot)));
    return Number.isSafeInteger(n)&&n>0?n:0;
  };
  const baseKey=slot=>slot===1?legacyKey:legacyKey+'-slot-'+slot;
  const saveKey=slot=>{
    const id=validSlot(slot)||activeSlot(),revision=version(id);
    return baseKey(id)+(revision?'-g-'+revision:'');
  };
  const occupied=slot=>!!validSlot(slot)&&storageGet(saveKey(slot))!=null;
  const reserved=()=>Math.max(defaultSlots,validSlot(storageGet(countKey))||0);
  const listSlots=()=>{
    const ids=Array.from({length:reserved()},(_,i)=>i+1);
    if(ids.length<maxSlots&&ids.every(occupied))ids.push(ids.length+1);
    return ids;
  };
  const clearJourney=()=>{for(const item of sessionKeys){try{sessionStorage.removeItem(item);}catch(e){}}};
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
  const nameIndex=slot=>version(slot)?saveKey(slot):slot;
  const displayName=slot=>{
    const name=names()[nameIndex(slot)];
    return typeof name==='string'&&name.trim()?name.trim():(slot===1?'Original Hero':'Hero '+slot);
  };
  const rename=(slot,name)=>{
    slot=validSlot(slot);
    if(!slot||!readSlot(slot))return false;
    const trimmed=String(name||'').replace(/\s+/g,' ').trim().slice(0,22);
    if(!trimmed)return false;
    return storageSet(namesKey,JSON.stringify({...names(),[nameIndex(slot)]:trimmed}));
  };
  const create=(slot,name,className)=>{
    slot=validSlot(slot);
    if(!slot||occupied(slot))return false;
    if(slot>reserved()&&(!listSlots().includes(slot)||!storageSet(countKey,String(slot))))return false;
    const chosen=Object.prototype.hasOwnProperty.call(classes,className)?className:'Fighter';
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
    if(trimmed)storageSet(namesKey,JSON.stringify({...names(),[nameIndex(slot)]:trimmed}));
    return true;
  };
  // Stable per-hero room data outside the main save. Never copy a session
  // ticket, identity, transient cooldown, or an arbitrary prefixed key.
  const copySuffixes=['-west-trail-v1','-west-stable-bale-v1','-west-forest-light-v1'];
  const copy=(source,expectedKey)=>{
    source=validSlot(source);
    if(!source||expectedKey!==saveKey(source))return {error:'missing'};
    const state=readJSON(expectedKey);
    if(!state||typeof state!=='object'||Array.isArray(state))return {error:'missing'};
    const slot=listSlots().find(id=>!occupied(id));
    if(!slot)return {error:'full'};
    const target=saveKey(slot),index=nameIndex(slot),limit=reserved();
    const beforeCount=storageGet(countKey);
    const beforeNames=storageGet(namesKey);
    const name=displayName(source).slice(0,15).trimEnd()+' (copy)';
    const snapshots=copySuffixes.map(suffix=>[target+suffix,storageGet(expectedKey+suffix)]);
    const undo=[];
    const restore=(key,value)=>{try{
      if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
    }catch(_){}};
    const set=(key,value,before=storageGet(key))=>{
      try{
        if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
        undo.push([key,before]);return true;
      }catch(_){return false;}
    };
    const rollback=()=>{for(const [key,value] of undo.reverse())restore(key,value);return {error:'storage'};};
    retireTestKit(state);
    // Keep a private local marker; the shared roster must never treat an
    // inherited history as a new independent player's earned record.
    state.localSaveCopy=true;
    if(slot>limit&&!set(countKey,String(slot),beforeCount))return rollback();
    for(const [key,value] of snapshots)if(!set(key,value))return rollback();
    if(!set(namesKey,JSON.stringify({...names(),[index]:name}),beforeNames))return rollback();
    // Publish the slot only after its data and label have safely written.
    if(saveKey(slot)!==target||occupied(slot)||!storageSet(target,JSON.stringify(state)))return rollback();
    return {slot,name};
  };
  const activate=slot=>{
    if(!validSlot(slot)||!readSlot(slot)||!storageSet(selectionKey,String(slot)))return false;
    // A journey-in-progress belongs to the former hero, not the new slot.
    clearJourney();
    return true;
  };
  const remove=(slot,expectedKey)=>{
    slot=validSlot(slot);
    if(!slot||!occupied(slot)||expectedKey!==saveKey(slot))return false;
    const revision=version(slot),oldName=nameIndex(slot),wasActive=validSlot(storageGet(selectionKey))===slot;
    // Commit the replacement identity first. Old tabs can only write their
    // captured key, never resurrect this character in the newly empty slot.
    if(!Number.isSafeInteger(revision+1)||!storageSet(versionKey(slot),String(revision+1)))return false;
    if(wasActive){try{localStorage.removeItem(selectionKey);}catch(e){}clearJourney();}
    const nextNames=names();
    if(Object.prototype.hasOwnProperty.call(nextNames,oldName)){
      delete nextNames[oldName];
      storageSet(namesKey,JSON.stringify(nextNames));
    }
    try{
      const related=[];
      for(let i=0;i<localStorage.length;i++){
        const item=localStorage.key(i);
        if(typeof item!=='string'||!item.startsWith(expectedKey+'-'))continue;
        const suffix=item.slice(expectedKey.length+1);
        // Legacy slot 1 is a prefix of the other slots. Never touch them,
        // or keys belonging to any later incarnation of this slot.
        if(!/^(?:slot|g)-\d+(?:-|$)/.test(suffix))related.push(item);
      }
      for(const item of [expectedKey,...related]){try{localStorage.removeItem(item);}catch(e){}}
    }catch(e){try{localStorage.removeItem(expectedKey);}catch(e){}}
    return true;
  };
  for(const slot of listSlots())readSlot(slot);
  window.WillowmereProfiles={retireTestKit,activeSlot,selectedExplicitly,saveKey,readSlot,displayName,rename,create,copy,activate,classes,listSlots,occupied,remove};
})();
