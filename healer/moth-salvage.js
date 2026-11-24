(function(root){
 'use strict';
 const items=Object.freeze([
  Object.freeze({id:'ribbon',bit:1,place:'journal',name:'Blue ribbon',clue:'at the bottom of Alden’s journal',find:'A frayed blue ribbon is tucked between the journal’s last two pages.'}),
  Object.freeze({id:'bell',bit:2,place:'medicineChest',name:'Brass bell',clue:'beneath the old medicine chest',find:'A tiny brass bell rolls out from under the chest. It still has its soft little ring.'})
 ]);
 const rewardXP=3;
 const unlocked=story=>!!story?.healerCatFreed;
 const held=story=>(Number(story?.mothKeepsakesMask)||0)&3;
 const stage=story=>!unlocked(story)?'locked':story.mothKeepsakesReturned?'done':!story.mothKeepsakesAccepted?'offer':held(story)===3?'ready':'collect';
 const missing=story=>items.filter(item=>!(held(story)&item.bit));
 function accept(story){
  if(stage(story)!=='offer')return false;
  story.mothKeepsakesAccepted=true;return true;
 }
 function at(story,place){
  return stage(story)==='collect'?missing(story).find(item=>item.place===place):undefined;
 }
 function collect(story,place){
  const item=at(story,place);
  if(item)story.mothKeepsakesMask=held(story)|item.bit;
  return item;
 }
 function turnIn(save){
  if(stage(save?.story)!=='ready')return false;
  save.story.mothKeepsakesReturned=true;
  save.xp=(Number(save.xp)||0)+rewardXP;
  return true;
 }
 const api=Object.freeze({stage,missing,accept,at,collect,turnIn,rewardXP});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WillowmereMothSalvage=api;
})(globalThis);
