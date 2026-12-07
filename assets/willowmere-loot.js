/* Save-compatible exploration treasures and occasional roaming battle drops.
 * Deliberately has no storage, DOM, or random side effects unless called.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereLoot=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const FIXED={healerChest:'patched-boots',forestCamp:'dented-helm',tavernDuke:'duke-needle',bellkeeper:'whisper-ring'};
  const LABELS={
    shortbow:'Field shortbow',
    'patched-boots':'Patched boots',
    'dented-helm':'Dented iron helm',
    'duke-needle':'Duke Gnaw’s Needle',
    'whisper-ring':'Whisper Ring',
    'cloth-wraps':'Cloth hand wraps',
    'leather-cap':'Stiff leather cap',
    'leather-greaves':'Leather greaves',
    'worn-gauntlets':'Worn iron gauntlets',
    'hobnail-boots':'Hobnailed boots',
    'rusty-greaves':'Rusted iron greaves'
  };
  function award(s,id){
    if(!s||!LABELS[id])return null;
    if(!s.shopOwned||typeof s.shopOwned!=='object')s.shopOwned={};
    if(s.shopOwned[id])return null;
    s.shopOwned[id]=true;
    return {id,name:LABELS[id]};
  }
  // Only a victory in normal illustrated-village play is eligible. Older
  // saves without the map are backfilled on their next eligible victory;
  // existing lockpicks are retained rather than awarded a second time.
  function awardFirstBattle(s,{source,eligible,opening=false}={}){
    if(!eligible||source!=='roam'||!s||s.testKit)return null;
    s.story=s.story||{};s.inventory=s.inventory||{};
    if(s.story.firstBattleLootClaimed)return null;
    const lockpicks=!s.inventory.lockpickTools,map=!s.inventory.healerCottageMap;
    // The verified starter rat carries the letter/map. The next eligible
    // victory grants the tools; older saves keep the original backfill.
    if(opening&&lockpicks&&map&&!s.story.healerRescueLetter){
      s.story.healerRescueLetter=true;
      s.inventory.healerCottageMap=true;
      return {letter:true,lockpicks:false,map:true};
    }
    s.story.firstBattleLootClaimed=true;s.story.lockpicksFound=true;
    s.inventory.lockpickTools=true;s.inventory.healerCottageMap=true;
    return lockpicks||map?{lockpicks,map}:null;
  }
  // The safer roads drop basic worn gear less often than the forest.
  // No quest or scripted enemy can repeatedly be farmed for these drops.
  function rollDrop(s,context={},random=Math.random){
    if(context.source!=='roam'||['night-witness','candlegrin'].includes(context.foe))return null;
    const forest=context.biome==='forest',deep=forest&&context.zone==='southern-hushwood';
    const chance=deep?.21:forest?.14:.07;
    if(random()>=chance)return null;
    const common=['cloth-wraps','leather-cap','leather-greaves'];
    const unusual=['worn-gauntlets','hobnail-boots','rusty-greaves'];
    const bag=deep?[...common,...unusual,...unusual]:forest?[...common,...unusual]:common;
    const available=bag.filter(id=>!s?.shopOwned?.[id]);
    if(!available.length)return null;
    const index=Math.min(available.length-1,Math.floor(Math.max(0,random())*available.length));
    return award(s,available[index]);
  }
  return {FIXED,LABELS,award,awardFirstBattle,rollDrop};
});
