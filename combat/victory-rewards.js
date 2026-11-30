/* Present one settled fight. This view only reads its before/after snapshots. */
(function(root){
  'use strict';
  const metals=['gold','silver','copper'];
  function snapshot(save){
    const {level=1,xp=0,gold=0,silver=0,copper=0}=save;
    return {level:Number(level)||1,xp:Number(xp)||0,gold:Number(gold)||0,
      silver:Number(silver)||0,copper:Number(copper)||0};
  }
  function progress(level,xp){
    let target=root.WillowmereTraining.target({level});
    while(xp>=target){
      xp-=target;
      target=root.WillowmereTraining.target({level:++level});
    }
    return {level,xp,target};
  }
  function clue(before,s,b,firstLoot){
    const story=s.story;
    const changed=key=>story[key]&&!before[key];
    if(changed('cottageShadeDefeated'))return ['/forest-cottage/bellmaker-portrait-v2.svg','Ilya is free. Talk to him in the cottage.'];
    if(changed('candlegrinDefeated')&&!story.millBellFound)return ['/combat/mill-bell-clue.svg','A cracked bell lies at the Old Mill door.'];
    if(changed('tavernRatsCleared'))return ['/tavern/duke-gnaw-v1.webp','Next: Search the cellar door at the back of the tavern.'];
    if(changed('tavernRatScoutsDefeated'))return ['/tavern/duke-gnaw-v1.webp','Follow the rats to the pantry sacks.'];
    if(changed('tavernShadeCleared'))return ['/tavern/last-candle-scene-v1.svg','The candle is safe. Speak to Mara.'];
    if(changed('libraryQuestComplete'))return ['/house-books/inkbound-librarian-v1.webp','Root Map found. Find Torren at the Worn Shield.'];
    if(changed('cursedBookCleansed'))return ['/house-books/chained-cover-v1.svg','The book gives up a silver bookmark.'];
    if(changed('libraryShadeDefeated'))return ['/house-books/library-interior-v1.webp','Open the archive cabinet at the back right.'];
    if(changed('healerCatFreed'))return ['/healer/moth-freed-portrait-v1.webp','Moth is safe. Check the boarded door.'];
    if(story.healerShades!==(before.healerShades||0)&&story.healerShades){
      const mask=story.healerShades&7;
      const next=mask===7?'All three shades are gone. Go back to Moth.':
        !(mask&2)?'Search the treatment table on the right.':!(mask&4)?'Search the dark corner past the table.':'Search the sickbed on the left.';
      return [mask===7?'/healer/moth-possessed-portrait-v1.webp':'/healer/moon-shade-v1.webp',next];
    }
    if(firstLoot?.map||firstLoot?.lockpicks)return ['/healer/lockpicks-discovery-v1.webp','The map marks the way to the healer’s door.'];
    if(b.source==='healer-ambush')return ['/healer/lockpicks-discovery-v1.webp','The step is clear. Try the cottage lock again.'];
    if(b.questVictory)return ['/house-books/chronicle-table-v1.svg','Job done. Return to the notice board.'];
    return null;
  }
  function panel(before,after){
    const old=progress(before.level,before.xp),end=progress(before.level,after.xp);
    const coins=metals.filter(m=>after[m]>before[m]);
    const gains=coins.map(m=>'<span class="vr-money">+'+(after[m]-before[m])+' <small>'+m+'</small></span>').join('');
    const drops=coins.map(m=>[0,1,2].slice(0,Math.min(3,after[m]-before[m])).map(i=>
      '<i class="vr-coin '+m+'" style="--i:'+i+'"></i>').join('')).join('');
    return '<div class="vr-rewards" aria-label="Battle rewards">'+
      (coins.length?'<div class="vr-purse"><div>'+gains+'</div><span class="vr-drops" aria-hidden="true">'+drops+'</span></div>':'')+
      '<div class="vr-xp" data-level="'+before.level+'" data-old="'+before.xp+'" data-end="'+after.xp+'">'+
      '<div class="vr-numbers"><strong>+'+(after.xp-before.xp)+' XP</strong>'+
      (end.level>old.level?'<em class="vr-up">Level up!</em>':'')+'</div>'+
      '<div class="vr-track" role="meter" aria-label="Level '+end.level+' experience" aria-valuemin="0" aria-valuemax="'+end.target+'" aria-valuenow="'+end.xp+'"><i style="transform:scaleX('+end.xp/end.target+')"></i></div>'+
      '<div class="vr-scale"><span>Level '+end.level+'</span><span>'+end.xp+' / '+end.target+' XP</span></div></div></div>';
  }
  function animate(host){
    const el=host.querySelector('.vr-xp');
    if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const {level,old,end}=el.dataset,from=Number(old),to=Number(end);
    const bar=el.querySelector('.vr-track i'),[label,count]=el.querySelectorAll('.vr-scale span');
    const up=el.querySelector('.vr-up'),initial=progress(Number(level),from);
    const started=performance.now();
    function frame(now){
      if(!el.isConnected)return;
      const t=Math.min(1,Math.max(0,(now-started)/920));
      const p=progress(Number(level),from+Math.round((to-from)*(1-(1-t)**2)));
      bar.style.transform='scaleX('+p.xp/p.target+')';
      label.textContent='Level '+p.level;
      count.textContent=p.xp+' / '+p.target+' XP';
      if(up){
        up.style.visibility=p.level>initial.level?'visible':'hidden';
        up.classList.toggle('vr-promoted',p.level>initial.level);
      }
      if(t<1)requestAnimationFrame(frame);
    }
    frame(started);
  }
  const api={snapshot,clue,panel,animate};
  root.WillowmereVictoryRewards=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
