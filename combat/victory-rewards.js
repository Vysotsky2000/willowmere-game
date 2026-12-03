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
    if(changed('libraryQuestComplete'))return ['/house-books/inkbound-librarian-v1.webp','Torren signed the Root Map. Ask him about the bell at the Worn Shield.'];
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
    const xpGain=after.xp-before.xp;
    const gains=coins.map(m=>'<span class="vr-money '+m+'">+'+(after[m]-before[m])+' <small>'+m+'</small></span>').join('');
    // The stream is decorative. The text always names the exact saved payout.
    const drops=coins.flatMap(m=>Array.from({length:Math.min(coins.length===3?10:16,(after[m]-before[m])*2)},()=>m)).slice(0,30)
      .map((m,i)=>'<i class="vr-coin '+m+'" style="--i:'+i+';--spread:'+((i*37)%109-54)+'px;--turn:'+((i*71)%250-125)+'deg;--mouth:'+((i*11)%25-12)+'px"></i>').join('');
    return '<div class="vr-rewards" aria-label="Battle rewards">'+
      (coins.length?'<div class="vr-purse"><div>'+gains+'</div><span class="vr-drops" aria-hidden="true">'+drops+'</span></div>':'')+
      '<div class="vr-xp" data-level="'+before.level+'" data-old="'+before.xp+'" data-end="'+after.xp+'">'+
      '<div class="vr-numbers"><strong aria-label="Earned '+xpGain+' experience points">+'+xpGain+' XP</strong>'+
      (end.level>old.level?'<em class="vr-up">Level up!</em>':'')+'</div>'+
      (xpGain>0?'<span class="vr-hero" hidden aria-hidden="true"><canvas width="142" height="160"></canvas></span>':'')+
      '<div class="vr-track" role="meter" aria-label="Level '+end.level+' experience" aria-valuemin="0" aria-valuemax="'+end.target+'" aria-valuenow="'+end.xp+'"><i style="transform:scaleX('+end.xp/end.target+')"></i></div>'+
      '<div class="vr-scale"><span>Level '+end.level+'</span><span>'+end.xp+' / '+end.target+' XP</span></div></div></div>';
  }
  function paintHero(el,art){
    const hero=el.querySelector('.vr-hero'),im=art?.image;
    if(!hero||!im?.complete||!im.naturalWidth||!art.rect)return null;
    const canvas=hero.firstElementChild,ctx=canvas.getContext('2d');
    if(!ctx)return null;
    const [x,y,w,h]=art.rect;
    ctx.drawImage(im,x+w*.17,y+h*.09,w*.62,h*.45,0,0,canvas.width,canvas.height);
    hero.hidden=false;
    el.classList.add('vr-with-hero');
    return hero;
  }
  function animate(host,art){
    const el=host.querySelector('.vr-xp');
    if(!el)return;
    const hero=paintHero(el,art);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const {level,old,end}=el.dataset,from=Number(old),to=Number(end),gain=to-from;
    if(gain<=0)return;
    const earned=el.querySelector('.vr-numbers strong');
    const bar=el.querySelector('.vr-track i'),[label,count]=el.querySelectorAll('.vr-scale span');
    const up=el.querySelector('.vr-up'),initial=progress(Number(level),from);
    const stepMs=Math.max(16,Math.min(43,980/gain));
    let step=0,last;
    function display(){
      const p=progress(Number(level),from+step);
      earned.textContent='+'+step+' XP';
      bar.style.transform='scaleX('+p.xp/p.target+')';
      label.textContent='Level '+p.level;
      count.textContent=p.xp+' / '+p.target+' XP';
      if(hero){
        const power=step/gain;
        hero.style.setProperty('--build',String(power));
        hero.style.setProperty('--lift',(-3*power)+'px');
        hero.style.setProperty('--brace',String(1+.15*power));
        if(step===gain)hero.classList.add('vr-hero-settle');
      }
      if(up){
        up.style.visibility=p.level>initial.level?'visible':'hidden';
        up.classList.toggle('vr-promoted',p.level>initial.level);
      }
    }
    function frame(now){
      if(!el.isConnected)return;
      if(last===undefined)last=now;
      if(now-last>=stepMs){
        // Paint every point, including when a busy mobile frame runs late.
        step++;
        last+=stepMs;
        display();
      }
      if(step<gain)requestAnimationFrame(frame);
    }
    display();
    requestAnimationFrame(frame);
  }
  const api={snapshot,clue,panel,animate};
  root.WillowmereVictoryRewards=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
