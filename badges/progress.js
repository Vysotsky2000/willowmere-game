/* Monotonic, profile-local badge progress. Callers choose the current slot. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereBadgeProgress=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const tables=[3,4,5,6,7,8,9];
 const sluiceId='mill-gatekeeper',riderId='west-trail-rider';
 // The seal and win already persist in older builds. Keep new UI state outside
 // badgeBook, whose older writers drop badge IDs they do not recognize.
 const hasSluice=save=>save.story?.sluiceWardenDefeated===true&&save.inventory?.sluiceSeal===true;
 const horses=['bracken','ripple','ember'];
 function riderCount(save){
  const herd=save.story?.westHerd;
  if(herd?.started!==true||!Array.isArray(herd.home))return 0;
  const safe=horses.filter(id=>herd.home.includes(id)).length;
  return safe+Number(safe===3&&herd.trained===true);
 }
 const milestones=new Map([
  [sluiceId,{key:'millGatekeeperBadge',count:s=>Number(hasSluice(s)),goal:1}],
  [riderId,{key:'westTrailRiderBadge',count:riderCount,goal:4}]
 ]);
 const won=(s,m)=>m.count(s)>=m.goal;
 function clearMilestonePins(s,except){
  let changed=false;
  for(const [id,m] of milestones)if(id!==except&&s[m.key]?.pinned===true){
   s[m.key]={...s[m.key],pinned:false};
   changed=true;
  }
  return changed;
 }
 const catalog=Object.freeze([
  {id:'riddlekeeper',name:'Riddlekeeper',kind:'Story',goal:3,description:'Solve three different Moth riddles.'},
  {id:'friend-of-moth',name:'Friend of Moth',kind:'Story',goal:1,description:'Free Moth in the Healer’s Cottage.'},
  {id:'thread-hunter',name:'Thread Hunter',kind:'Story',goal:1,description:'Follow all three ribbon trails with cured Moth.'},
  {id:'garden-cartographer',name:'Garden Cartographer',kind:'Story',goal:1,description:'Recover the survey sketch from the Alchemist’s Workshop.'},
  {id:'sevens-scout',name:'Sevens Scout',kind:'Math',goal:5,description:'Answer five different facts in the sevens table.'},
  {id:'table-explorer',name:'Table Explorer',kind:'Math',goal:7,description:'Answer a fact from each table, 3 through 9.'},
  {id:'roadwarden',name:'Roadwarden',kind:'Battle',goal:3,description:'Defeat three different kinds of roaming creatures.'},
  {id:'bellbreaker',name:'Bellbreaker',kind:'Battle',goal:3,description:'Block three heavy strikes from the Bellwraith or its echo. Timed or untimed.'},
  {id:sluiceId,name:'Mill Gatekeeper',kind:'Battle',goal:1,description:'Open the water gate beneath the Old Mill.'},
  {id:riderId,name:'West Trail Rider',kind:'Story',goal:4,description:'Bring all three horses home. Finish the riding lesson.',picture:'/badges/west-trail-rider.svg'},
  {id:'village-regular',name:'Village Regular',kind:'Streak',goal:5,localOnly:true,picture:'/badges/village-regular.svg',
    description:'Light five lanterns in one Monday–Sunday week.'},
  ...[[3,'Candle Keeper'],[7,'Lantern Bearer'],[14,'Dawn Warden']].map(([goal,name])=>({
    id:'six-win-'+goal,name,kind:'Streak',goal,picture:'/badges/six-win-'+goal+'.svg',
    description:'Defeat six enemies a day for '+goal+' days in a row.'
  }))
 ].map(Object.freeze));
 const ids=new Set(catalog.map(x=>x.id).filter(id=>!milestones.has(id))),storyIds=new Set(['friend-of-moth','garden-cartographer','thread-hunter']);
 const riddleIds=new Set(['bell','whiskers','candle','comb','footprints']);
 const foes=new Set(['slime','rat','beetle','crow','hound','veilmoth','briar-revenant']);
 const list=value=>Array.isArray(value)?value:[];
 const solvedRiddles=save=>[...new Set(list(save.story?.mothRiddlesSolved).filter(x=>riddleIds.has(x)))];
 function clean(save){
  const old=save.badgeBook||{};
  const valid=list(old.facts).filter(x=>typeof x==='string'&&/^[3-9]x[3-9]$/.test(x));
  return {facts:[...new Set(valid.map(x=>x.split('x').sort().join('x')))],foes:[...new Set(list(old.foes).filter(x=>foes.has(x)))],
    blocks:Math.max(0,Math.min(3,Math.floor(Number(old.blocks)||0))),
    earned:[...new Set(list(old.earned).filter(x=>ids.has(x)))],seen:[...new Set(list(old.seen).filter(x=>ids.has(x)))],
    testStory:[...new Set(list(old.testStory).filter(x=>storyIds.has(x)))],
    pinned:ids.has(old.pinned)?old.pinned:null};
 }
 const factPairs=state=>state.facts.map(x=>x.split('x').map(Number));
 const foundSevens=state=>new Set(factPairs(state).filter(pair=>pair.includes(7)).map(([a,b])=>a===7?b:a));
 const foundTables=state=>new Set(factPairs(state).flat());
 function count(state,id,save){
  if(id==='village-regular'){
   if(state.earned.includes(id)||save.sixWinStreak?.regularEarned)return 5;
   const week=globalThis.WillowmereSixWin?.status(save);
   return week?.regularEarned?5:week?.weeklyDays||0;
  }
  if(id.startsWith('six-win-'))return save.sixWinStreak?.best || 0;
  if(id==='riddlekeeper')return solvedRiddles(save).length;
  if(storyIds.has(id))return Number(state.earned.includes(id));
  if(id==='sevens-scout')return foundSevens(state).size;
  if(id==='table-explorer')return foundTables(state).size;
  if(id==='roadwarden')return state.foes.length;
  if(id==='bellbreaker')return state.blocks;
  return 0;
 }
 function earned(state,save){
  for(const item of catalog)if(!milestones.has(item.id)&&!state.earned.includes(item.id)&&count(state,item.id,save)>=item.goal)state.earned.push(item.id);
 }
 function migrate(s,state){
  if(s.testKit)return;
  const facts={'thread-hunter':!!s.story?.mothThreadHuntWon,'friend-of-moth':!!s.story?.healerCatFreed,'garden-cartographer':!!s.story?.alchemistWorkshopComplete&&!!s.inventory?.gardenSurveySketch};
  for(const [id,yes] of Object.entries(facts))if(yes&&!state.testStory.includes(id)&&!state.earned.includes(id))state.earned.push(id);
 }
 function update(save,change){
  const state=clean(save);migrate(save,state);
  change(state);earned(state,save);
  if(JSON.stringify(save.badgeBook)===JSON.stringify(state))return false;
  save.badgeBook=state;return true;
 }
 function sync(save){
  const changed=update(save,()=>{});
  return (save.badgeBook.pinned?clearMilestonePins(save):false)||changed;
 }
 function story(save,id){
  if(!storyIds.has(id))return false;
  return update(save,state=>{
   if(save.testKit){if(!state.earned.includes(id)&&!state.testStory.includes(id))state.testStory.push(id);return;}
   state.testStory=state.testStory.filter(x=>x!==id);
   if(!state.earned.includes(id))state.earned.push(id);
  });
 }
 function riddle(save,id){
  if(save.testKit||!riddleIds.has(id))return false;
  const solved=solvedRiddles(save);
  if(solved.includes(id))return false;
  (save.story||(save.story={})).mothRiddlesSolved=[...solved,id];
  sync(save);return true;
 }
 function math(save,a,b){
  if(save.testKit||!tables.includes(a)||!tables.includes(b))return false;
  return update(save,state=>{const key=[a,b].sort().join('x');if(!state.facts.includes(key))state.facts.push(key);});
 }
 function roamWin(save,foe,eligible){
  if(save.testKit||!eligible||!foes.has(foe))return false;
  return update(save,state=>{if(!state.foes.includes(foe))state.foes.push(foe);});
 }
 function shield(save){
  return !save.testKit&&update(save,state=>{state.blocks=Math.min(3,state.blocks+1);});
 }
 function pin(save,id){
  const milestone=milestones.get(id);
  if(milestone){
   if(!won(save,milestone)||(id===riderId&&save.testKit&&!save[milestone.key]?.seen&&!save[milestone.key]?.pinned))return false;
   const changed=update(save,st=>{st.pinned=null;});
   const cleared=clearMilestonePins(save,id);
   if(save[milestone.key]?.pinned===true)return changed||cleared;
   save[milestone.key]={...save[milestone.key],pinned:true};
   return true;
  }
  const state=clean(save);migrate(save,state);
  if(id!==null&&!state.earned.includes(id))return false;
  const changed=update(save,st=>{st.pinned=id;});
  return clearMilestonePins(save)||changed;
 }
 function reveal(save,id){
  if(save.testKit)return false;
  const milestone=milestones.get(id);
  if(milestone){
   if(!won(save,milestone)||save[milestone.key]?.seen===true)return false;
   save[milestone.key]={...save[milestone.key],seen:true};
   return true;
  }
  return update(save,state=>{if(state.earned.includes(id)&&!state.seen.includes(id))state.seen.push(id);});
 }
 // The existing roster consumes the shared view. Local collections opt into local-only medals.
 function describe(save,includeLocal=false){
  const state=clean(save);migrate(save,state);earned(state,save);
  const earnedMilestones=[...milestones.keys()].filter(id=>{
   const m=milestones.get(id);
   return won(save,m)&&(id!==riderId||!save.testKit||save[m.key]?.seen||save[m.key]?.pinned);
  });
  const ids=[...state.earned,...earnedMilestones];
  const pending=save.testKit?[]:ids.filter(id=>{
   const m=milestones.get(id);
   return m?save[m.key]?.seen!==true:!state.seen.includes(id);
  });
  return {nextReveal:pending[0]||null,pending,
    pinned:state.earned.includes(state.pinned)?state.pinned:earnedMilestones.find(id=>save[milestones.get(id).key]?.pinned===true)||null,
    items:catalog.filter(item=>includeLocal||!item.localOnly).map(item=>{
     const m=milestones.get(item.id);
     return m?{...item,count:Math.min(item.goal,m.count(save)),earned:earnedMilestones.includes(item.id)}:
      {...item,count:Math.min(item.goal,count(state,item.id,save)),earned:state.earned.includes(item.id)};
    })};
 }
 function missing(save,id){
  const state=clean(save);
  if(id==='sevens-scout')return tables.filter(n=>!foundSevens(state).has(n)).map(n=>[7,n]);
  if(id==='table-explorer')return tables.filter(n=>!foundTables(state).has(n)).map(n=>[n,n===3?4:3]);
  return [];
 }
 return Object.freeze({catalog,sync,story,riddle,math,roamWin,shield,pin,reveal,describe,missing});
});
