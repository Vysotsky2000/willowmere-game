/* Monotonic, profile-local badge progress. Callers choose the current slot. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereBadgeProgress=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const tables=[3,4,5,6,7,8,9];
 const sluiceId='mill-gatekeeper';
 // The seal and win already persist in older builds. Keep new UI state outside
 // badgeBook, whose older writers drop badge IDs they do not recognize.
 const hasSluice=save=>save.story?.sluiceWardenDefeated===true&&save.inventory?.sluiceSeal===true;
 const catalog=Object.freeze([
  {id:'riddlekeeper',name:'Riddlekeeper',kind:'Story',goal:3,description:'Solve three different Moth riddles.'},
  {id:'friend-of-moth',name:'Friend of Moth',kind:'Story',goal:1,description:'Free Moth in the Healer’s Cottage.'},
  {id:'thread-hunter',name:'Thread Hunter',kind:'Story',goal:1,description:'Follow all three ribbon trails with cured Moth.'},
  {id:'garden-cartographer',name:'Garden Cartographer',kind:'Story',goal:1,description:'Recover the survey sketch from the Alchemist’s Workshop.'},
  {id:'sevens-scout',name:'Sevens Scout',kind:'Math',goal:5,description:'Answer five different facts in the sevens table.'},
  {id:'table-explorer',name:'Table Explorer',kind:'Math',goal:7,description:'Answer a fact from each table, 3 through 9.'},
  {id:'roadwarden',name:'Roadwarden',kind:'Battle',goal:3,description:'Defeat three different kinds of roaming creatures.'},
  {id:'bellbreaker',name:'Bellbreaker',kind:'Battle',goal:3,description:'Block three heavy strikes from the Bellwraith or its echo. Timed or untimed.'},
  {id:sluiceId,name:'Mill Gatekeeper',kind:'Battle',goal:1,description:'Open the water gate beneath the Old Mill.'}
 ].map(Object.freeze));
 const ids=new Set(catalog.map(x=>x.id).filter(id=>id!==sluiceId)),storyIds=new Set(['friend-of-moth','garden-cartographer','thread-hunter']);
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
  if(id==='riddlekeeper')return solvedRiddles(save).length;
  if(storyIds.has(id))return Number(state.earned.includes(id));
  if(id==='sevens-scout')return foundSevens(state).size;
  if(id==='table-explorer')return foundTables(state).size;
  if(id==='roadwarden')return state.foes.length;
  if(id==='bellbreaker')return state.blocks;
  return 0;
 }
 function earned(state,save){
  for(const item of catalog)if(item.id!==sluiceId&&!state.earned.includes(item.id)&&count(state,item.id,save)>=item.goal)state.earned.push(item.id);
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
  if(save.badgeBook.pinned&&save.millGatekeeperBadge?.pinned){
   save.millGatekeeperBadge={...save.millGatekeeperBadge,pinned:false};
   return true;
  }
  return changed;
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
  if(id===sluiceId){
   if(!hasSluice(save))return false;
   const changed=update(save,st=>{st.pinned=null;});
   if(save.millGatekeeperBadge?.pinned===true)return changed;
   save.millGatekeeperBadge={...save.millGatekeeperBadge,pinned:true};
   return true;
  }
  const state=clean(save);migrate(save,state);
  if(id!==null&&!state.earned.includes(id))return false;
  const changed=update(save,st=>{st.pinned=id;});
  if(save.millGatekeeperBadge?.pinned===true){
   save.millGatekeeperBadge={...save.millGatekeeperBadge,pinned:false};
   return true;
  }
  return changed;
 }
 function reveal(save,id){
  if(save.testKit)return false;
  if(id===sluiceId){
   if(!hasSluice(save)||save.millGatekeeperBadge?.seen===true)return false;
   save.millGatekeeperBadge={...save.millGatekeeperBadge,seen:true};
   return true;
  }
  return update(save,state=>{if(state.earned.includes(id)&&!state.seen.includes(id))state.seen.push(id);});
 }
 function describe(save){
  const state=clean(save);migrate(save,state);earned(state,save);
  const sluiceEarned=hasSluice(save);
  const ids=sluiceEarned?[...state.earned,sluiceId]:state.earned;
  const pending=save.testKit?[]:ids.filter(id=>id===sluiceId?!save.millGatekeeperBadge?.seen:!state.seen.includes(id));
  return {nextReveal:pending[0]||null,pending,
    pinned:state.earned.includes(state.pinned)?state.pinned:sluiceEarned&&save.millGatekeeperBadge?.pinned===true?sluiceId:null,
    items:catalog.map(item=>item.id===sluiceId?{...item,count:Number(sluiceEarned),earned:sluiceEarned}:{...item,count:Math.min(item.goal,count(state,item.id,save)),earned:state.earned.includes(item.id)})};
 }
 function missing(save,id){
  const state=clean(save);
  if(id==='sevens-scout')return tables.filter(n=>!foundSevens(state).has(n)).map(n=>[7,n]);
  if(id==='table-explorer')return tables.filter(n=>!foundTables(state).has(n)).map(n=>[n,n===3?4:3]);
  return [];
 }
 return Object.freeze({catalog,sync,story,riddle,math,roamWin,shield,pin,reveal,describe,missing});
});
