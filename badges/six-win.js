/* A day follows the hero's device calendar. UTC ordinals compare local dates
   without assuming that a daylight-saving day lasts exactly 24 hours. */
(function(root){
  'use strict';
  function dayNumber(now){
    return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000;
  }
  function status(save,now=new Date()){
    const s=save.sixWinStreak || {};
    const day=Math.max(dayNumber(now),s.day || 0);
    const victories=s.day===day ? s.victories : 0;
    const current=s.completedDay>=day-1 ? s.current : 0;
    return {day,victories,current,best:s.best || 0};
  }
  function record(save,id,defeated,now=new Date()){
    if(save.testKit || !id || !Number.isInteger(defeated) || defeated<1 || defeated>3)return null;
    const previous=save.sixWinStreak || {};
    const today=status(save,now);
    if(today.victories===6 || previous.recent?.includes(id))return {...today,completed:false};
    const victories=Math.min(6,today.victories+defeated);
    const completed=victories===6;
    const current=today.current+Number(completed);
    const best=Math.max(today.best,current);
    save.sixWinStreak={day:today.day,victories,current,best,
      completedDay:completed ? today.day : previous.completedDay,
      recent:[...(previous.recent || []).slice(-11),id]};
    if(completed)root.WillowmereBadgeProgress?.sync(save);
    return {day:today.day,victories,current,best,completed,newBest:best>today.best};
  }
  function countBattle(battle){
    if(!(battle.hp<=0))return 0;
    if(!battle.pack)return 1;
    const members=battle.pack.members;
    return members.every(rat=>rat.hp===0) ? members.length : 0;
  }
  function gameMode(search){
    const params=new URLSearchParams(search);
    return !['debug','qa','test','testKit','tutorial','practice','replay'].some(key=>params.has(key));
  }
  function panel(state,showBest=false){
    if(!state)return '';
    const {victories,current,best,completed}=state;
    const badge=completed && [3,7,14].includes(current) && state.newBest ?
      root.WillowmereBadgeProgress.catalog.find(item=>item.id==='six-win-'+current) : null;
    return '<section class="six-win'+(completed?' six-win-lit':'')+'" data-six-win-day="'+state.day+'" aria-label="Six-Win Streak">'+
      (badge?'<img src="'+badge.picture+'" width="42" height="42" alt="">':'')+
      '<div>'+(completed?'<strong>'+(badge?badge.name:'Six victories!')+'</strong>':'')+
      '<span>'+victories+'/6 victories today</span><span>'+current+(current===1?' day':' days')+
      ' in a row</span>'+(showBest?'<small>Best streak · '+best+(best===1?' day':' days')+'</small>':'')+
      '</div></section>';
  }
  if(root.document){
    let timer;
    function rollover(){
      clearTimeout(timer);
      for(const row of document.querySelectorAll('[data-six-win-day]')){
        const profiles=root.WillowmereProfiles;
        const save=profiles?.readSlot(profiles.activeSlot());
        if(!save)continue;
        const today=status(save);
        if(Number(row.dataset.sixWinDay)!==today.day)
          row.outerHTML=panel(today,!!row.querySelector('small'));
      }
      const midnight=new Date();
      midnight.setHours(24,0,0,0);
      timer=setTimeout(rollover,Math.max(1,midnight.getTime()-Date.now()));
    }
    root.addEventListener('pageshow',rollover);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollover();});
  }
  const api=Object.freeze({status,record,countBattle,gameMode,panel});
  root.WillowmereSixWin=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
