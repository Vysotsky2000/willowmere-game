/* A day follows the hero's device calendar. UTC ordinals compare local dates
   without assuming that a daylight-saving day lasts exactly 24 hours. */
(function(root){
  'use strict';
  function dayNumber(now){
    return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000;
  }
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const monday=day=>day-(day+3)%7;
  function weekLights(s,start){
    if(s.weekStart===start)return s.lights;
    // #406 stored the last completed date and consecutive run. Each date in
    // that run is known, even if the hero last played in a different week.
    return days.map((_,i)=>start+i<=s.completedDay && start+i>s.completedDay-s.current);
  }
  function status(save,now=new Date()){
    const s=save.sixWinStreak || {};
    const day=Math.max(dayNumber(now),s.day || 0),weekStart=monday(day);
    const victories=s.day===day ? s.victories : 0;
    const current=s.completedDay>=day-1 ? s.current : 0;
    const lights=weekLights(s,weekStart),weeklyDays=lights.filter(Boolean).length;
    // Nine consecutive days always include five in a single calendar week.
    const lastWeek=monday(s.completedDay);
    const regularEarned=!!s.regularEarned || s.best>=9 || weeklyDays>=5 ||
      (s.weekStart===undefined && Number.isInteger(lastWeek) &&
       [lastWeek,lastWeek-7].some(start=>weekLights(s,start).filter(Boolean).length>=5));
    const hunt=s.hunt?.day===day?s.hunt:null;
    return {day,victories,current,best:s.best || 0,weekStart,lights,weeklyDays,regularEarned,hunt,completedDay:s.completedDay || 0};
  }
  function record(save,id,defeated,now=new Date(),credit=null){
    if(save.testKit || !id || !Number.isInteger(defeated) || defeated<1 || defeated>3)return null;
    const previous=save.sixWinStreak || {},today=status(save,now);
    if(previous.recent?.includes(id))return {...today,completed:false};
    const victories=Math.min(6,today.victories+defeated);
    const completed=today.victories<6 && victories===6;
    const current=today.current+Number(completed),best=Math.max(today.best,current);
    const lights=today.lights.slice();
    if(completed)lights[today.day-today.weekStart]=true;
    const regularEarned=today.regularEarned||lights.filter(Boolean).length>=5;
    const hunt=root.WillowmereHunt?.settle(today,credit)??today.hunt;
    save.sixWinStreak={day:today.day,victories,current,best,weekStart:today.weekStart,lights,regularEarned,hunt,
      completedDay:completed ? today.day : previous.completedDay,
      stamps:hunt?.stamped&&!today.hunt?.stamped ? {...previous.stamps,[today.day]:hunt.id} : previous.stamps,
      recent:[...(previous.recent || []).slice(-11),id]};
    if(completed)root.WillowmereBadgeProgress?.sync(save);
    return {...status(save,now),completed,newBest:best>today.best,newRegular:regularEarned&&!today.regularEarned};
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
  function panel(state,huntMarkup='',receipt=false){
    if(!state)return '';
    const {victories,current,best,completed,weekStart,day}=state;
    const awards=[];
    if(completed && [3,7,14].includes(current) && state.newBest)awards.push('six-win-'+current);
    if(state.newRegular)awards.push('village-regular');
    const medals=awards.map(id=>root.WillowmereBadgeProgress.catalog.find(item=>item.id===id)).filter(Boolean);
    const lanterns=days.map((label,i)=>{
      const today=weekStart+i===day,lit=state.lights[i];
      return '<li'+(today?' aria-current="date"':'')+' class="'+(lit?'lit':'unlit')+'" aria-label="'+
        label+(today?', today':'')+(lit?', lit':', unlit')+'"><i aria-hidden="true"></i><b>'+(today?'Today':label)+'</b></li>';
    }).join('');
    const stamp=state.hunt?.stamped?'<span class="hunt-stamp">✓ Hunt stamped</span>':'';
    // Keep the calendar for the hero who actually won, even if a different tab switches saves.
    const roll=receipt?' data-six-win-receipt="'+[state.completedDay,current,best,weekStart,
      state.lights.map(Number).join('')].join(',')+'"':'';
    return '<section class="six-win'+(completed?' six-win-lit':'')+'" data-six-win-day="'+day+'"'+roll+' aria-label="Daily lanterns">'+
      '<strong>'+victories+'/6 enemies defeated</strong><span class="six-run">'+current+(current===1?' day':' days')+
      ' in a row</span><ol class="six-lanterns" aria-label="Monday to Sunday">'+lanterns+'</ol>'+
      '<div class="six-records"><span>'+Math.min(5,state.weeklyDays)+'/5 days this week</span><small>Best streak · '+best+(best===1?' day':' days')+'</small></div>'+
      medals.map(b=>'<div class="six-medal"><img src="'+b.picture+'" width="38" height="38" alt=""><b>'+b.name+'</b></div>').join('')+
      (typeof huntMarkup==='string'?huntMarkup:'')+stamp+'</section>';
  }
  if(root.document){
    let timer;
    function rollover(){
      clearTimeout(timer);
      for(const row of document.querySelectorAll('[data-six-win-day]')){
        let save;
        const receipt=row.dataset.sixWinReceipt;
        if(receipt){
          const [completedDay,current,best,weekStart,lights]=receipt.split(',');
          save={sixWinStreak:{day:Number(row.dataset.sixWinDay),completedDay:Number(completedDay),
            current:Number(current),best:Number(best),weekStart:Number(weekStart),
            lights:[...lights].map(x=>x==='1')}};
        }else{
          const profiles=root.WillowmereProfiles;
          save=profiles?.readSlot(profiles.activeSlot());
        }
        if(!save)continue;
        const today=status(save);
        if(Number(row.dataset.sixWinDay)!==today.day){
          const detail={row,handled:false};
          row.dispatchEvent(new CustomEvent('willowmere-new-day',{bubbles:true,detail}));
          if(!detail.handled)row.outerHTML=panel(today,'',!!receipt);
        }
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
