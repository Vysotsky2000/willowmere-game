
/* badges/six-win.js */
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
    if(save.testKit || !id || !Number.isInteger(defeated) || defeated<1 || defeated>4)return null;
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

;

/* badges/todays-hunt.js */
/* A hunt chooses an existing road encounter. Its receipt is settled together
   with the ordinary payout, after the last living enemy is defeated. */
(function(root){
  'use strict';
  const hunts=[
    {id:'carry',foe:'slime',goal:1,instruction:'Win a fight using addition with carrying.'},
    {id:'sixes',foe:'rat',goal:1,instruction:'Beat a rat pack. Get one answer right from the 6× table.'},
    {id:'block',foe:'hound',goal:2,instruction:'Win two fights. Subtract to block a hound in each.'}
  ];
  function offer(save,state){
    if(save.testKit||state.hunt?.stamped)return null;
    const available=hunts.filter(h=>{
      if(h.id==='sixes')return root.WillowmereEncounterPacing.canTrackRatPacks(save);
      if(h.id==='block')return save.level>=2 && save.roamWins>0 && root.WillowmereInventory.hasEquippedShield(save);
      return true;
    });
    if(state.hunt?.id)return available.find(h=>h.id===state.hunt.id)||null;
    return available[state.day%available.length];
  }
  function credit(battle){
    const h=battle.hunt;
    if(!h)return null;
    if(h.id==='block'&&!battle.huntBlock)return null;
    if(h.id==='sixes'&&(!battle.pack||!battle.huntSix))return null;
    if(h.id==='carry'&&!battle.huntCarry)return null;
    return {day:h.day,id:h.id};
  }
  function settle(state,credit){
    const previous=state.hunt;
    const def=hunts.find(h=>h.id===credit?.id);
    if(!def||state.day!==credit.day||previous?.stamped||(previous&&previous.id!==credit.id))return previous;
    const count=Math.min(def.goal,(previous?.count||0)+1);
    return {day:state.day,id:def.id,count,stamped:count===def.goal};
  }
  function instructions(h,state,action){
    if(!h)return '';
    const progress=h.goal>1?' '+(state.hunt?.count||0)+'/'+h.goal+' blocks.':'';
    return '<div class="six-hunt"><h3>Today’s Hunt</h3><p>'+h.instruction+progress+'</p>'+
      '<button class="primary" type="button" '+action+'>Find a fight</button></div>';
  }
  const api=Object.freeze({offer,settle,credit,instructions});
  root.WillowmereHunt=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);

;

/* badges/art.js */
/* Original illustrated Willowmere badge icons. Generated with generate-art.cjs. */
(function(root){
"use strict";
const images=Object.freeze({
 "village-regular":"/badges/village-regular.svg",
 "six-win-14":"/badges/six-win-14.svg",
 "six-win-7":"/badges/six-win-7.svg",
 "six-win-3":"/badges/six-win-3.svg",
 "west-trail-rider":"/badges/west-trail-rider.svg",
 "mill-gatekeeper":"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="rim" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#f7d590"/><stop offset=".28" stop-color="#ac7748"/><stop offset=".62" stop-color="#655141"/><stop offset=".82" stop-color="#b28a56"/><stop offset="1" stop-color="#54402d"/></linearGradient><linearGradient id="river" x1=".1" y1="0" x2=".75" y2="1"><stop stop-color="#25363b"/><stop offset=".66" stop-color="#485e59"/><stop offset="1" stop-color="#212c2d"/></linearGradient><linearGradient id="light" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fedb98"/><stop offset="1" stop-color="#a96642"/></linearGradient></defs><path d="M5 15 15 8 24 8Q32 0 40 8L49 8 59 15 57 42Q55 52 32 62 10 53 7 42Z" fill="#2b211e" stroke="#191916" stroke-width="1.8"/><path d="M8 17 16 11H25Q32 5 39 11H48L56 17 54 41Q51 52 32 59 13 52 10 41Z" fill="url(#rim)" stroke="#dbb578" stroke-width="1"/><path d="M14 20 19 16H26Q32 11 38 16H45L50 20 48 40Q45 48 32 54 19 48 16 40Z" fill="url(#river)" stroke="#302923" stroke-width="1.5"/><path d="M18 44Q23 40 28 44T39 44 47 43M20 48Q26 45 31 48T43 47" fill="none" stroke="#94a69c" stroke-opacity=".87" stroke-linecap="round" stroke-width="1.25"/><path d="M19 41V31A13 13 0 0 1 45 31V41H40V31A8 8 0 0 0 24 31V41Z" fill="url(#rim)" stroke="#272623" stroke-width="1.15"/><path d="M23 25l4 2m9 0 4-2m-20 7 4 1m16 0 4-1M30 19l1 4m2 0 1-4" fill="none" stroke="#e1b98b" stroke-opacity=".83" stroke-linecap="round"/><path d="M27 28h10v6H27zm2 7h6l-3 4z" fill="url(#light)" stroke="#312a26" stroke-width="1"/><g fill="#e5bb79"><circle cx="13" cy="18" r="1.15"/><circle cx="51" cy="18" r="1.15"/><circle cx="32" cy="56" r="1"/></g><path d="m12 29 1 7m36 5 1-3m-40-15 4-3m28 33 4-2m-29-2 2 2" stroke="#f0cb8b" stroke-opacity=".55" stroke-linecap="round"/></svg>'),
 "thread-hunter":"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#453529" stroke="#ccad72" stroke-width="3"/><path d="M5 39q14 17 28 2t25-8" fill="none" stroke="#87a8b5" stroke-width="4"/><g fill="#e4c48b" transform="rotate(-18 32 31)"><path d="M19 37q1-6 7-11 6-6 11 0t8 12q0 6-7 4-6-3-12 0-7 2-7-5"/><ellipse cx="16" cy="26" rx="4" ry="6"/><ellipse cx="26" cy="18" rx="4" ry="6"/><ellipse cx="37" cy="17" rx="4" ry="6"/><ellipse cx="46" cy="25" rx="4" ry="6"/></g></svg>'),
 "riddlekeeper":"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x2=".8" y2="1"><stop stop-color="#efdb9c"/><stop offset=".5" stop-color="#a17b57"/><stop offset="1" stop-color="#64434a"/></linearGradient></defs><path d="M32 3 55 15 59 38 46 56 32 61 18 56 5 38 9 15Z" fill="url(#g)" stroke="#392839" stroke-width="2"/><path d="M32 9 51 19 54 37 43 51 32 56 21 51 10 37 13 19Z" fill="#2a2840" stroke="#b59169"/><path d="M16 39 16 22 25 28Q31 25 38 28L47 22 48 40Q44 47 32 50 19 47 16 39Z" fill="#bb8795" stroke="#efc49d" stroke-width="1.3"/><path d="M22 35l6 2m14-2-6 2m-5 5h2" stroke="#39263d" stroke-width="1.6" stroke-linecap="round"/><path d="M25 19l2-3 2 3-2 3zm5-5 2-3 2 3-2 3zm6 5 2-3 2 3-2 3z" fill="#f4d591"/></svg>'),
 "friend-of-moth": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22silver%22%20x2%3D%220.75%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23fff1bc%22%2F%3E%3Cstop%20offset%3D%22.3%22%20stop-color%3D%22%23b8a984%22%2F%3E%3Cstop%20offset%3D%22.57%22%20stop-color%3D%22%23695e48%22%2F%3E%3Cstop%20offset%3D%22.78%22%20stop-color%3D%22%23c5ad82%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%235f4837%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22night%22%20x2%3D%22.4%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%233f5750%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23161c20%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22eye%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23eee9a0%22%2F%3E%3Cstop%20offset%3D%22.45%22%20stop-color%3D%22%23b6d16d%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23668343%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20fill%3D%22%23271b18%22%20d%3D%22M28%204Q32%200%2036%204L38%2010Q42%2012%2045%2017L55%2017Q59%2016%2059%2021L56%2035Q58%2052%2039%2059Q32%2064%2024%2059Q6%2054%208%2036L5%2021Q4%2017%209%2017L19%2017Q23%2012%2026%2010Z%22%2F%3E%3Cpath%20fill%3D%22url(%23silver)%22%20stroke%3D%22%23edd7a6%22%20stroke-width%3D%221.1%22%20d%3D%22M29%206Q32%203%2035%206L37%2012Q42%2014%2045%2020L56%2019L53%2035Q55%2050%2039%2057L32%2060L25%2057Q9%2052%2011%2036L8%2019L19%2020Q23%2015%2027%2012Z%22%2F%3E%3Cpath%20fill%3D%22%23282521%22%20d%3D%22M29%208Q32%205%2035%208L35%2012L29%2012Z%22%2F%3E%3Cpath%20fill%3D%22url(%23night)%22%20stroke%3D%22%23584936%22%20stroke-width%3D%221.2%22%20d%3D%22M13%2024L22%2026Q23%2018%2032%2017Q41%2019%2042%2026L51%2024L48%2037Q50%2046%2037%2052L32%2055L27%2052Q14%2048%2016%2037Z%22%2F%3E%3Cpath%20fill%3D%22%23ebd8ab%22%20d%3D%22M38%2024Q28%2024%2027%2032Q25%2040%2034%2043Q29%2044%2025%2041Q22%2037%2024%2032Q27%2025%2038%2024Z%22%2F%3E%3Cpath%20fill%3D%22url(%23eye)%22%20stroke%3D%22%2324251a%22%20stroke-width%3D%221.4%22%20d%3D%22M24%2038Q32%2028%2044%2035Q39%2045%2029%2043Z%22%2F%3E%3Cpath%20fill%3D%22%2320231b%22%20d%3D%22M35%2033L36%2038L33%2043L32%2038Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23d9c287%22%20stroke-linecap%3D%22round%22%20d%3D%22M21%2046L24%2048M39%2049L42%2047M16%2027L18%2031M48%2026L46%2030%22%2F%3E%3Ccircle%20fill%3D%22%23e8d7a4%22%20cx%3D%2243%22%20cy%3D%2227%22%20r%3D%221.5%22%2F%3E%3C%2Fsvg%3E",
 "garden-cartographer": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22vellum%22%20x2%3D%22.8%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23e5bb78%22%2F%3E%3Cstop%20offset%3D%22.32%22%20stop-color%3D%22%23f7daa0%22%2F%3E%3Cstop%20offset%3D%22.68%22%20stop-color%3D%22%23c49156%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23937043%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22roll%22%20x2%3D%22.2%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23edd09a%22%2F%3E%3Cstop%20offset%3D%22.42%22%20stop-color%3D%22%23d5a362%22%2F%3E%3Cstop%20offset%3D%22.64%22%20stop-color%3D%22%23a77141%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23523621%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20fill%3D%22url(%23vellum)%22%20stroke%3D%22%23382a1f%22%20stroke-width%3D%222.3%22%20stroke-linejoin%3D%22round%22%20d%3D%22M11%2012L53%207Q61%208%2057%2016L51%2045Q51%2053%2044%2054L6%2059Q2%2059%203%2053L9%2045L13%2019Z%22%2F%3E%3Cpath%20fill%3D%22url(%23roll)%22%20stroke%3D%22%234a3020%22%20stroke-width%3D%221.4%22%20d%3D%22M11%2012L53%207Q62%208%2056%2015L48%2016Q51%2014%2050%2012L13%2017Q7%2017%209%2013Z%22%2F%3E%3Cpath%20fill%3D%22url(%23roll)%22%20stroke%3D%22%2352351f%22%20stroke-width%3D%221.4%22%20d%3D%22M4%2052L43%2047Q52%2049%2046%2055L7%2060Q1%2059%204%2052Z%22%2F%3E%3Cpath%20fill%3D%22%23586e50%22%20opacity%3D%22.8%22%20d%3D%22M17%2024Q20%2020%2023%2024L24%2029L20%2031L16%2029ZM26%2027L31%2020L37%2023L36%2030L32%2032L27%2031ZM38%2035L43%2028L48%2033L45%2040L39%2041Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23506e75%22%20stroke-width%3D%222.45%22%20stroke-linecap%3D%22round%22%20d%3D%22M21%2042Q17%2037%2025%2033Q35%2028%2043%2022L47%2018%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23683f2b%22%20stroke-width%3D%221.2%22%20stroke-linecap%3D%22round%22%20stroke-dasharray%3D%222%202.6%22%20d%3D%22M18%2042Q29%2041%2034%2039Q40%2035%2039%2028%22%2F%3E%3Cpath%20fill%3D%22%23ae4e3f%22%20stroke%3D%22%23762c27%22%20stroke-width%3D%221.2%22%20d%3D%22M44%2036L49%2031L57%2034L61%2042L56%2050L48%2051L43%2045Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23f0b88b%22%20stroke-width%3D%221.5%22%20stroke-linecap%3D%22round%22%20d%3D%22M52%2038L51%2046M48%2042L56%2042M50%2040L54%2044%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23f7dfad%22%20stroke-linecap%3D%22round%22%20d%3D%22M15%2019L27%2017M24%2049L39%2047M9%2055L17%2054%22%2F%3E%3C%2Fsvg%3E",
 "sevens-scout": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22rim%22%20x2%3D%22.7%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23f3cf82%22%2F%3E%3Cstop%20offset%3D%22.37%22%20stop-color%3D%22%23a57341%22%2F%3E%3Cstop%20offset%3D%22.68%22%20stop-color%3D%22%23704e36%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23c09159%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22patina%22%20x2%3D%22.8%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23647b62%22%2F%3E%3Cstop%20offset%3D%22.5%22%20stop-color%3D%22%232d453b%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%231b2c28%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22stone%22%20x2%3D%22.6%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23edf4af%22%2F%3E%3Cstop%20offset%3D%22.5%22%20stop-color%3D%22%23bfce6d%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%236f8d59%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20fill%3D%22%23251f18%22%20d%3D%22M30%202L34%202L56%2019L61%2031L56%2045L34%2062L30%2062L8%2045L3%2032L8%2019Z%22%2F%3E%3Cpath%20fill%3D%22url(%23rim)%22%20stroke%3D%22%23d7b677%22%20stroke-width%3D%221.2%22%20d%3D%22M31%205H33L54%2021L58%2031L54%2043L33%2059H31L10%2043L6%2032L10%2021Z%22%2F%3E%3Cpath%20fill%3D%22url(%23patina)%22%20stroke%3D%22%2353452d%22%20stroke-width%3D%221.4%22%20d%3D%22M32%2011L49%2025L52%2032L49%2039L32%2053L15%2039L12%2032L15%2025Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23a8a172%22%20stroke-opacity%3D%22.65%22%20stroke-width%3D%221.15%22%20d%3D%22M16%2030L32%2015L48%2030M16%2034L32%2049L48%2034M23%2030L32%2039L41%2030M23%2034L32%2025L41%2034%22%2F%3E%3Cg%20fill%3D%22url(%23stone)%22%20stroke%3D%22%2323362d%22%20stroke-width%3D%221.4%22%3E%3Cpath%20d%3D%22M32%2013L36%2019L32%2023L28%2019Z%22%2F%3E%3Cpath%20d%3D%22M24%2022L28%2025L24%2030L20%2026Z%22%2F%3E%3Cpath%20d%3D%22M40%2022L44%2026L40%2030L36%2025Z%22%2F%3E%3Cpath%20d%3D%22M32%2025L40%2032L32%2040L24%2032Z%22%2F%3E%3Cpath%20d%3D%22M24%2034L28%2039L24%2042L20%2038Z%22%2F%3E%3Cpath%20d%3D%22M40%2034L44%2038L40%2042L36%2039Z%22%2F%3E%3Cpath%20d%3D%22M32%2042L36%2046L32%2051L28%2046Z%22%2F%3E%3C%2Fg%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23455c48%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20d%3D%22M29%2028H35L31%2036%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23f0d69b%22%20stroke-opacity%3D%22.7%22%20stroke-linecap%3D%22round%22%20d%3D%22M13%2022L19%2018M45%2018L51%2022M12%2042L18%2047M47%2046L51%2042M31%207L33%207%22%2F%3E%3C%2Fsvg%3E",
 "table-explorer": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22walnut%22%20x2%3D%22.8%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23d2a36a%22%2F%3E%3Cstop%20offset%3D%22.38%22%20stop-color%3D%22%23986037%22%2F%3E%3Cstop%20offset%3D%22.72%22%20stop-color%3D%22%23694129%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23493022%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22table%22%20x2%3D%22.4%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%233a595d%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23192f3b%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22conductor%22%20x2%3D%22.75%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23ffe6a0%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23c87937%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20fill%3D%22url(%23walnut)%22%20stroke%3D%22%23302117%22%20stroke-width%3D%222.2%22%20stroke-linejoin%3D%22round%22%20d%3D%22M7%209L13%206L49%205L55%208L57%2014L58%2044L62%2050L59%2056L9%2060L4%2053L6%2045Z%22%2F%3E%3Cpath%20fill%3D%22url(%23table)%22%20stroke%3D%22%23392921%22%20stroke-width%3D%221.7%22%20d%3D%22M12%2013Q12%2010%2017%2010L46%209Q50%209%2051%2013L54%2046L49%2049L17%2051L10%2048Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23e8bf84%22%20stroke-opacity%3D%22.76%22%20stroke-width%3D%221.25%22%20stroke-linecap%3D%22round%22%20d%3D%22M16%2020L46%2018M16%2029L47%2028M16%2038L48%2037M16%2046L48%2044M19%2016L20%2046M28%2015L29%2045M37%2014L38%2045M45%2013L47%2044%22%2F%3E%3Cpath%20fill%3D%22url(%23conductor)%22%20d%3D%22M20%2020L28%2019L28%2028L20%2029ZM29%2028L37%2028L38%2037L29%2038ZM38%2037H47L48%2044L38%2045Z%22%2F%3E%3Cpath%20fill%3D%22%23713a24%22%20opacity%3D%22.84%22%20d%3D%22M22%2024L25%2023L26%2025L23%2026ZM32%2032L35%2032L35%2034L32%2035ZM41%2040L45%2039L45%2042L42%2042Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23272419%22%20stroke-width%3D%225.3%22%20stroke-linecap%3D%22round%22%20d%3D%22M27%2055L58%2034%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22url(%23conductor)%22%20stroke-width%3D%222.7%22%20stroke-linecap%3D%22round%22%20d%3D%22M27%2055L58%2034%22%2F%3E%3Cpath%20fill%3D%22%23fff0bf%22%20d%3D%22M56%2035L61%2031L60%2037L57%2037Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23deb078%22%20stroke-width%3D%221.15%22%20stroke-linecap%3D%22round%22%20d%3D%22M8%2023L8%2012L13%209M13%2055L23%2054M52%2051L58%2050%22%2F%3E%3C%2Fsvg%3E",
 "roadwarden": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22iron%22%20x2%3D%221%22%20y2%3D%22.7%22%3E%3Cstop%20stop-color%3D%22%236b5e48%22%2F%3E%3Cstop%20offset%3D%22.41%22%20stop-color%3D%22%23d3ac69%22%2F%3E%3Cstop%20offset%3D%22.7%22%20stop-color%3D%22%2374604a%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23463d35%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22glass%22%20x2%3D%22.3%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23392735%22%2F%3E%3Cstop%20offset%3D%22.61%22%20stop-color%3D%22%236c4b43%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23b58b56%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22road%22%20x2%3D%22.1%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23efd39b%22%2F%3E%3Cstop%20offset%3D%22.68%22%20stop-color%3D%22%23daab5e%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23b3844f%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20fill%3D%22%2343332d%22%20stroke%3D%22%23291f1a%22%20stroke-width%3D%222%22%20d%3D%22M27%2011V7Q27%203%2032%203Q37%203%2037%207V12H34V7Q34%205%2032%205Q30%205%2030%207V12Z%22%2F%3E%3Cpath%20fill%3D%22url(%23iron)%22%20stroke%3D%22%232f261e%22%20stroke-width%3D%222%22%20stroke-linejoin%3D%22round%22%20d%3D%22M27%2010H37L49%2016L55%2023L50%2026L50%2044L54%2048L56%2055L50%2059L14%2059L8%2055L10%2048L14%2044V26L9%2023L15%2016Z%22%2F%3E%3Cpath%20fill%3D%22url(%23glass)%22%20stroke%3D%22%23503527%22%20stroke-width%3D%221.4%22%20d%3D%22M18%2024L46%2024V46L41%2051H23L18%2046Z%22%2F%3E%3Cpath%20fill%3D%22url(%23road)%22%20stroke%3D%22%23593c36%22%20stroke-width%3D%221%22%20d%3D%22M31%2030Q24%2038%2031%2042Q33%2045%2024%2050H36Q43%2044%2035%2039Q30%2036%2035%2030Z%22%2F%3E%3Cpath%20fill%3D%22%232c3441%22%20d%3D%22M19%2037Q22%2034%2024%2038L27%2041L26%2044L18%2044L18%2040ZM37%2037L40%2032L44%2034L46%2038L44%2041L38%2041ZM27%2029Q31%2026%2035%2029L36%2032L32%2034L28%2032Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%2383918a%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20d%3D%22M19%2040L22%2039M40%2035L42%2035M30%2030L33%2030%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23efc680%22%20stroke-width%3D%221.6%22%20stroke-linecap%3D%22round%22%20d%3D%22M15%2021L22%2017L31%2014M14%2051L20%2050M19%2056H45M49%2051L51%2053%22%2F%3E%3Cpath%20fill%3D%22%23e3ba71%22%20d%3D%22M32%2013L40%2019L32%2022L24%2019Z%22%2F%3E%3C%2Fsvg%3E",
 "bellbreaker": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22bronze%22%20x2%3D%221%22%20y2%3D%22.65%22%3E%3Cstop%20stop-color%3D%22%236f422c%22%2F%3E%3Cstop%20offset%3D%22.25%22%20stop-color%3D%22%23de9e58%22%2F%3E%3Cstop%20offset%3D%22.45%22%20stop-color%3D%22%23f3c581%22%2F%3E%3Cstop%20offset%3D%22.7%22%20stop-color%3D%22%23965733%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23c78852%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22lip%22%20x2%3D%22.95%22%20y2%3D%22.5%22%3E%3Cstop%20stop-color%3D%22%23a35c36%22%2F%3E%3Cstop%20offset%3D%22.5%22%20stop-color%3D%22%23ebbd79%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%2364382a%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%232d211c%22%20stroke-width%3D%228%22%20stroke-linecap%3D%22round%22%20d%3D%22M28%2016L28%2010Q30%202%2039%205Q45%207%2045%2012L43%2017%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23cd995e%22%20stroke-width%3D%224%22%20stroke-linecap%3D%22round%22%20d%3D%22M28%2016L28%2010Q30%202%2039%205Q45%207%2045%2012L43%2017%22%2F%3E%3Cpath%20fill%3D%22%232a211a%22%20stroke%3D%22%23241915%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%223.4%22%20d%3D%22M28%2047L26%2054Q26%2060%2020%2061Q13%2059%2014%2054Q15%2050%2020%2049L21%2044Z%22%2F%3E%3Cpath%20fill%3D%22url(%23lip)%22%20d%3D%22M24%2049L23%2054Q24%2057%2020%2059Q15%2058%2016%2055Q17%2052%2021%2052L22%2048Z%22%2F%3E%3Cpath%20fill%3D%22url(%23bronze)%22%20stroke%3D%22%23332219%22%20stroke-width%3D%222%22%20stroke-linejoin%3D%22round%22%20d%3D%22M12%2038Q18%2033%2020%2023Q21%2014%2030%2012Q38%2010%2045%2015Q52%2020%2051%2033L54%2043L48%2043L47%2047L40%2042L39%2038L35%2034L37%2030L31%2023L33%2030L29%2035L34%2042L32%2046L35%2052L8%2049Q5%2048%207%2044Z%22%2F%3E%3Cpath%20fill%3D%22url(%23lip)%22%20stroke%3D%22%233a271d%22%20stroke-width%3D%221.3%22%20d%3D%22M8%2043Q16%2041%2029%2045L32%2046L35%2053Q23%2055%208%2051Q4%2049%208%2043Z%22%2F%3E%3Cpath%20fill%3D%22url(%23lip)%22%20stroke%3D%22%233a271d%22%20stroke-width%3D%221.3%22%20d%3D%22M45%2049L50%2050L50%2046L56%2047L59%2052L53%2056L46%2056Z%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23f0c68c%22%20stroke-opacity%3D%22.8%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20d%3D%22M22%2032Q23%2022%2028%2019M42%2017Q47%2020%2047%2024M9%2045Q16%2044%2023%2046M49%2052L55%2050%22%2F%3E%3Cpath%20fill%3D%22%23f4ca8b%22%20d%3D%22M52%2018L58%2014L56%2022ZM55%2030L63%2031L58%2035ZM46%2059L48%2057L53%2061L48%2062Z%22%2F%3E%3C%2Fsvg%3E"
});
const url=id=>Object.prototype.hasOwnProperty.call(images,id)?images[id]:null;
const api=Object.freeze({url});
root.WillowmereBadgeArt=api;
if(typeof module==="object"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);

;

/* combat/legacy-encounters.js */
/* Retained authored mechanics, with the same timed shield interaction shared
 * by equipped shields. These interactions never write saves or change damage. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereLegacyEncounters=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const SHIELD_MS=11000,SCURRY_MS=245;
  function applies(id,source,testKit){
    if(testKit)return null;
    if(id==='cellar-rats'&&source==='tavern')return 'mice';
    if(id==='bellwraith'&&source==='cottage')return 'shield';
    return null;
  }
  function ringAttack(b){
    b.legacyCounter=(b.legacyCounter||0)+1;
    return (b.legacyCounter-1)%3===0;
  }
  const reduced=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function makeMouseRound(answer,options,baseTime){
    const offered=new Set(options);
    let tagged=false,finished=false,tapTime=0,tagAt=0;
    const bitten=new Set();
    return (value,now,still=false)=>{
      if(finished||!offered.has(value)||bitten.has(value))return {kind:'ignore'};
      if(value!==answer){bitten.add(value);return {kind:'nibble'};}
      if(!tagged){tagged=true;tagAt=now;tapTime=Math.max(0,now-baseTime);return {kind:'scurry'};}
      if(!still&&now-tagAt<SCURRY_MS)return {kind:'ignore'};
      finished=true;return {kind:'strike',responseMs:tapTime};
    };
  }
  function mountRats(M,host,exercise){
    const b=M.battle, options=M.numberChoices(exercise.answer);
    if(!Number.isInteger(b.legacyCheese))b.legacyCheese=3;
    if(typeof b.legacyStill!=='boolean')b.legacyStill=reduced();
    host.insertAdjacentHTML('beforeend','<div class="legacy-rats">'+
      '<p class="legacy-instructions" role="status" data-rat-status>Tag the right number, then catch that rat again.</p>'+
      '<div class="legacy-rat-lanes">'+options.map((n,i)=>
        '<div class="legacy-rat-lane" style="--rat-delay:-'+(i*.47)+'s"><button type="button" data-rat-value="'+n+'" aria-label="'+n+'">'+
        '<span class="legacy-rat-body" aria-hidden="true"></span><strong>'+n+'</strong></button></div>').join('')+'</div>'+
      '<div class="legacy-settings"><span data-rat-cheese></span><button type="button" aria-label="Keep rats still" data-rat-still></button></div></div>');
    const panel=host.querySelector('.legacy-rats'),status=panel.querySelector('[data-rat-status]');
    const cheese=panel.querySelector('[data-rat-cheese]'),toggle=panel.querySelector('[data-rat-still]');
    const choose=makeMouseRound(exercise.answer,options,root.performance.now());
    const live=()=>M.battle===b&&!b.busy&&!M.battleDone&&panel.parentNode===host;
    function render(){
      panel.classList.toggle('legacy-rats-still',b.legacyStill);
      cheese.textContent='Cheese: '+b.legacyCheese+' / 3 bites left';
      toggle.textContent=b.legacyStill?'Let rats move':'Keep rats still';
      toggle.setAttribute('aria-pressed',String(b.legacyStill));
    }
    toggle.addEventListener('click',()=>{if(live()){b.legacyStill=!b.legacyStill;render();}});
    for(const button of panel.querySelectorAll('[data-rat-value]'))button.addEventListener('click',()=>{
      if(!live())return;
      const result=choose(Number(button.dataset.ratValue),root.performance.now(),b.legacyStill);
      if(result.kind==='nibble'){
        const hadCheese=b.legacyCheese>0;
        b.legacyCheese=Math.max(0,b.legacyCheese-1);
        button.classList.add('legacy-nibbling');button.disabled=true;render();
        status.textContent=hadCheese?'That rat nibbled the cheese. Try another number.':'There’s no cheese left. Try another number.';
      }
      if(result.kind==='scurry'){
        button.classList.add('legacy-scurry');
        status.textContent='Right number. Catch the same rat once more!';
      }
      if(result.kind==='strike')M.answerCombat(button.dataset.ratValue,{responseMs:result.responseMs});
    });
    render();
  }
  function defenseQuestion(random=Math.random){
    const tens=1+Math.floor(random()*9);
    const ones=3+Math.floor(random()*7);
    const a=10*tens+ones, b=2+Math.floor(random()*(ones-1));
    return {a,b,question:a+' − '+b+' = ?',answer:a-b,kind:'Subtraction'};
  }
  function askShield(M,b,options={}){
    const host=M.$('combat-question'),exercise=options.exercise||defenseQuestion();
    const regular=options.regular===true;
    const defense=options.dodge?'dodge':'block';
    const paceLabel=options.attack?'defense':'shield';
    const limit=regular ? (options.limit || SHIELD_MS) : SHIELD_MS;
    if(typeof b.legacyUntimed!=='boolean')b.legacyUntimed=reduced();
    const choices=M.numberChoices(exercise.answer);
    host.innerHTML='<div class="legacy-shield'+(regular?' regular-shield':'')+'" data-defense="'+defense+'" data-attack="'+(options.attack||'')+'" aria-label="'+(regular?(options.dodge?'Dodge the attack':'Block the attack'):'Bellwraith shield challenge')+'">'+
      '<div class="legacy-shield-frame"><strong>'+(regular?M.esc(options.name || 'Block!'):'Raise your shield')+'</strong><p>'+M.esc(exercise.question)+'</p></div>'+
      (regular?'':'<p class="legacy-instructions" role="status">Answer correctly to block the Bellwraith’s strike.</p>')+
      '<div class="legacy-shield-answers">'+choices.map(n=>'<button type="button" data-shield-value="'+n+'">'+n+'</button>').join('')+'</div>'+
      '<div class="legacy-settings"><span aria-hidden="true" data-shield-clock></span><button type="button" data-shield-untimed>Untimed '+paceLabel+'</button></div>'+
      (regular?'<div class="shield-countdown" aria-hidden="true"><i data-shield-time></i></div>':'')+'</div>';
    const panel=host.querySelector('.legacy-shield'),clock=panel.querySelector('[data-shield-clock]'),toggle=panel.querySelector('[data-shield-untimed]');
    const track=regular?panel.querySelector('[data-shield-time]'):null;
    const buttons=[...panel.querySelectorAll('[data-shield-value]')];
    return new Promise(resolve=>{
      let last=root.performance.now(),remaining=limit,elapsed=0,done=false,timer;
      const active=()=>M.battle===b&&!M.battleDone&&panel.parentNode===host;
      function finish(result){
        if(done)return;
        done=true;root.clearInterval(timer);root.document.removeEventListener('visibilitychange',visibility);
        if(regular){
          panel.dataset.result=result;
          if(result==='blocked')options.onBlock?.(elapsed);
          if(result==='wrong'||result==='expired')options.onMiss?.(exercise.question.replace('?',String(exercise.answer)));
        }
        buttons.forEach(x=>x.disabled=true);toggle.disabled=true;resolve(result);
      }
      function display(){
        const seconds=Math.max(0,remaining)/1000;
        const urgent=regular&&!b.legacyUntimed&&remaining<=3000;
        clock.textContent=b.legacyUntimed?'No time limit':(urgent?(Math.ceil(seconds*10)/10).toFixed(1):Math.ceil(seconds))+'s remaining';
        if(regular)panel.dataset.urgent=String(urgent);
        toggle.textContent=(b.legacyUntimed?'Timed ':'Untimed ')+paceLabel;
        toggle.setAttribute('aria-label','Untimed '+paceLabel);
        toggle.setAttribute('aria-pressed',String(b.legacyUntimed));
        if(track){track.style.transform='scaleX('+(b.legacyUntimed?1:Math.max(0,remaining)/limit)+')';track.parentNode.hidden=b.legacyUntimed;}
      }
      function tick(){
        if(!active()){finish('stale');return;}
        const now=root.performance.now();
        if(!root.document.hidden){const dt=Math.max(0,now-last);elapsed+=dt;if(!b.legacyUntimed)remaining-=dt;}
        last=now;display();
        if(remaining<=0&&!b.legacyUntimed)finish('expired');
      }
      function visibility(){last=root.performance.now();}
      for(const button of buttons)button.addEventListener('click',()=>{
        if(done||root.document.hidden)return;
        tick();if(done)return;
        finish(Number(button.dataset.shieldValue)===exercise.answer?'blocked':'wrong');
      });
      toggle.addEventListener('click',()=>{
        if(done)return;
        tick();if(done)return;
        b.legacyUntimed=!b.legacyUntimed;remaining=limit;options.onPace?.(b.legacyUntimed);display();
      });
      root.document.addEventListener('visibilitychange',visibility);
      timer=root.setInterval(tick,regular?100:125);
      display();
    });
  }
  return Object.freeze({applies,ringAttack,makeMouseRound,mountRats,defenseQuestion,askShield,SHIELD_MS,SCURRY_MS});
});

;

/* healer/moth-dialogue.js */
/* Local story responses. Only topic counters and a riddle index live for
 * this conversation. Questions are classified, discarded, and never echoed. */
(function(root){
 'use strict';
 const limit=120;
 const main=Object.freeze(['Where are the shadows?','Is Alden safe?']);
 const riddlePrompt='Tell me a riddle';
 const play=Object.freeze(['Offer an imaginary fish','Can you meow?','Tell me a joke','Can I pet you?','Are you really Moth?']);
 const prompts=Object.freeze([...main,riddlePrompt,...play.slice(0,2)]);
 const voices=(shadow,cat)=>'Shadow: “'+shadow+'”\nMoth: “'+cat+'”';
 const riddles=[
  {id:'bell',question:'What has a tongue, wears a little coat of brass, and rings when I run?',hint:'It used to hang from my collar.',patterns:/^(?:a |the |your |moth's )?bell$|\bbrass bell\b/,options:['A bell','A spoon'],win:voices('It has no business making so much noise.','Exactly. It announces me.')},
  {id:'whiskers',question:'What grows on my face and tells me whether I can squeeze into a box?',hint:'I have some on both sides of my nose.',patterns:/^(?:(?:your|the|moth's|cat) )?whiskers?$/,options:['Whiskers','Paws'],win:voices('His measurements are not always correct.','The boxes are the wrong size.')},
  {id:'candle',question:'I stand taller when I’m new, and grow shorter while I light a room. What am I?',hint:'Alden melts wax to make me.',patterns:/^(?:a |the |wax )?candle$/,options:['A broom','A candle'],win:voices('It works so hard just to disappear.','And the best part is that it makes a warm place to sit.')},
  {id:'comb',question:'I have teeth in a row, but I can’t bite. I pull knots out of fur. What am I?',hint:'Alden keeps one in his grooming drawer.',patterns:/^(?:a |the |your )?comb$/,options:['A comb','A button'],win:voices('Unpleasant rows of little teeth.','Yes. Do not try it on my tail.')},
  {id:'footprints',question:'The more steps you take in fresh mud, the more of me you leave behind. What am I?',hint:'Look down behind you after a walk.',patterns:/^(?:(?:your|my|the) )?(?:pawprints|footprints|tracks)$/,options:['Buttons','Footprints'],win:voices('Even the quietest visitor leaves a trail.','Not me. I walk where the mud isn’t.')}
 ];
 const lines={
  alden:[voices('He is behind the boards. I can hear his heart.','Please hurry. He’s my person.'),voices('He is still behind the boards.','He always saves me the warm chair. I’d like him back.')],
  identity:[voices('I know his name. That is not the same as being him.','Then why do you answer when he shakes the dinner tin?'),voices('We share a body. Its name is Moth.','We do not share the sunny end of the blanket.')],
  fish:[voices('We hunger for the light of dying stars.','Fish. You mean fish.'),voices('I accept this offering.','That was imaginary. Your half can be imaginary too.')],
  meow:[voices('I could speak in thunder.','Mrrp.'),voices('Behold my ancient voice: mraaaow.','Not bad. Needs more squeak.')],
  joke:[voices('What do you call a ghost who can’t scare a cat?','Furniture.'),voices('Nothing escapes my notice.','Then where did I hide the second sock?')],
  pet:[voices('No mortal hand shall touch me.','Behind the left ear, please.'),voices('This is a temporary truce.','You may continue scratching.')],
  gentle:['Moth sits a little nearer. “We can keep it quiet. You don’t have to be brave all at once.”','Moth tucks his paws underneath himself. The shadow sits down too. “Look, we’re both just loafing.”'],
  dawn:[voices('I remember windows being warm.','Best place for a nap. I miss it.'),voices('Dawn is a faint and foolish hope.','So is opening a pantry. I still try every morning.')],
  greeting:[voices('Enter, little wanderer.','That means hello.'),voices('You have our undivided attention.','Except for one bit of string.')],
  unknown:[voices('Your words have slipped through a crack in the world.','Try Alden, shadows, or fish. I know all three.'),voices('A riddle, surely.','If it’s about a mouse, I didn’t see anything.'),voices('Say it in words an ancient thing can understand.','He means words a cat can understand.')]
 };
 function normalize(input){return String(input??'').slice(0,limit).trim().toLowerCase().replace(/[’‘]/g,"'");}
 function classify(m){
  if(/\b(?:less scary|too scary|don't scare|do not scare|i am scared|i'm scared|not so scary|be gentle)\b/.test(m))return 'gentle';
  if(/\b(?:alden|healer|barricade|boards|door)\b/.test(m))return 'alden';
  if(/\b(?:shadow\w*|sisters?|bed|table|corner)\b/.test(m)||/\bwhere\b.*\bhide\b|\b(?:clue|hint)\b/.test(m))return 'shadow';
  if(/\b(?:riddle|quiz|puzzle|guessing game)\b/.test(m))return 'riddle';
  if(/\b(?:fish|tuna|salmon|milk|food|treat\w*)\b/.test(m))return 'fish';
  if(/\b(?:meow\w*|mew\w*|mrrp|miaow\w*)\b/.test(m))return 'meow';
  if(/\b(?:joke\w*|funny|laugh)\b/.test(m))return 'joke';
  if(/\b(?:pet|scratch|stroke|purr|pat)\b/.test(m))return 'pet';
  if(/\b(?:help|save|free|fight|hurt|rescue|afraid|scared|okay)\b/.test(m))return 'help';
  if(/\b(?:dark|night|sun|dawn|morning|light|lantern)\b/.test(m))return 'dawn';
  if(/\b(?:moth|cat|name|who|really|possess\w*|real)\b/.test(m))return 'identity';
  if(/\b(?:hello|hi|hey|friend|goodbye|bye)\b/.test(m))return 'greeting';
  return 'unknown';
 }
 function line(topic,shades,index){
  const last=(shades&7)===7,alt=index%2===1;
  if(topic==='shadow'){
   if(last)return alt?voices('The other shadows are gone. Mine remains.','Look behind me, not at my whiskers.'):voices('Look at my shadow. It is the only one still standing.','Please. It’s the shadow you have to fight.');
   const hiding=[[1,'beneath the sickbed'],[2,'under the treatment table'],[4,'in the dark corner']].filter(([bit])=>!(shades&bit)).map(([,spot])=>spot);
   const spots=hiding.length===1?hiding[0]:hiding.slice(0,-1).join(', ')+' and '+hiding.at(-1);
   return alt?voices('The others are '+spots+'.','Mind the floorboards. They like to tattle.'):voices('Listen '+spots+'.','Quiet feet. Like mine.');
  }
  if(topic==='help')return last?voices('Only I remain.','It’s the shadow you have to fight. Not me.'):
    voices('Find the others first. Then come back for me.','I’ll be here. I’ve claimed this floorboard.');
  const choices=lines[topic]||lines.unknown;
  return choices[index%choices.length];
 }
 function createSession(solved=[]){
  const seen=Object.create(null),visited=new Set(Array.isArray(solved)?solved:[]);
  let pending=null,next=0,playAt=0;
  const suggested=()=>pending===null?[...main,riddlePrompt,play[playAt%play.length],play[(playAt+1)%play.length]]:
    [...main,...riddles[pending].options,'Riddle hint'];
  function ask(input,shades=0){
   const message=normalize(input);if(!message)return null;
   const topic=classify(message);
   let text,riddleSolved=null,wrongRiddle=false;
   if(pending!==null&&/\b(?:hint|clue)\b/.test(message)&&!(/\b(?:shadow|alden|healer)\b/.test(message))){
    text='Moth: “'+riddles[pending].hint+'”';
   }else if(topic==='riddle'){
    if(pending===null){
     const fresh=riddles.findIndex(r=>!visited.has(r.id));
     pending=fresh<0?next:fresh;next=(pending+1)%riddles.length;
    }
    text='Moth: “'+riddles[pending].question+'”';
   }else if(pending!==null&&(riddles[pending].patterns.test(message.replace(/[.!?]+$/,''))||
           topic==='unknown'||/^i guess\b|^my answer\b/.test(message))){
    const riddle=riddles[pending],guess=message.replace(/^(?:i guess(?: it's)?|my answer is|it's|it is)\s+/,'').replace(/[.!?]+$/,'');
    if(riddle.patterns.test(guess)){
     text=riddle.win;riddleSolved=riddle.id;visited.add(riddle.id);pending=null;playAt=(playAt+1)%play.length;
    }else if(guess.split(/\s+/).length<=4&&!/[<>@]/.test(guess)){
     text='Moth shakes his head. “Not quite. Try again, or ask for a riddle hint.”';
     wrongRiddle=riddle.options.some(option=>normalize(option)===message);
    }
   }
   if(!text){
    const visit=seen[topic]??0;
    seen[topic]=visit+1;text=line(topic,shades,visit);
    if(pending===null&&play.includes(input)&&!main.includes(input))playAt=(playAt+1)%play.length;
   }
   return {text,prompts:suggested(),riddleSolved,wrongRiddle};
  }
  return Object.freeze({ask,prompts:suggested});
 }
 function dodgeQuestion(random=Math.random){
  const choose=n=>Math.max(0,Math.min(n-1,Math.floor(random()*n)||0));
  const a=2+choose(8),b=2+choose(8),correct=a*b,wrong=[correct-a,correct+b];
  wrong.splice(choose(3),0,correct);
  return Object.freeze({equation:a+' × '+b+' = ?',choices:Object.freeze(wrong),correct});
 }
 const answer=(input,shades=0)=>createSession().ask(input,shades)?.text??null;
 const api=Object.freeze({limit,prompts,answer,createSession,dodgeQuestion});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereMothDialogue=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;

/* badges/book.js */
/* Reusable badge book. Its practice panels change only badge progress. */
(function(root){
 'use strict';
 const P=root.WillowmereBadgeProgress;
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function icon(id,cls='badge-medal'){
  const src=root.WillowmereBadgeArt?.url(id);
  return src?'<img class="'+cls+'" src="'+escape(src)+'" alt="" width="44" height="44">':'';
 }
 function study(id){
  const at=P.catalog.findIndex(x=>x.id===id);
  const picture=P.catalog[at]?.picture;
  if(picture)return '<img class="badge-study badge-study-image" src="'+escape(picture)+'" alt="" width="44" height="44">';
  return '<span aria-hidden="true" class="badge-study" style="background-position:'+((at%3)*50)+'% '+(Math.floor(at/3)*50)+'%"></span>';
 }
 function pinnedMarkup(save){
  const id=P.describe(save).pinned;
  if(!id)return '';
  const label='Favorite badge: '+escape(P.catalog.find(b=>b.id===id).name);
  return '<span class="badge-favorite" role="img" aria-label="'+label+'" title="'+label+'">'+icon(id,'badge-pin-image')+'</span>';
 }
 function mount({root:host,read,write,onExit,onMap,onChange=()=>{},name='Hero'}){
  let justEarned=[],alive=true,practice=null,riddlePractice=null,echo=null,echoUntimed,notice='';
  const item=id=>P.catalog.find(x=>x.id===id);
  const saveError='Could not save your badge changes. Try again.';
  function commit(change,onFailure){
   const s=read();
   const before=P.describe(s).pending;
   if(change(s)){
    if(write(s)===false){
     justEarned=[];onFailure?.();return read();
    }
    onChange(s);
    justEarned=P.describe(s).pending.filter(id=>!before.includes(id));
   }
   return s;
  }
  function closeEcho(){if(echo){echoUntimed=echo.battle?.legacyUntimed;echo.battle=null;}echo=null;}
  function button(label,act,attrs=''){return '<button type="button" data-badge-action="'+act+'" '+attrs+'>'+label+'</button>';}
  function recommendation(save,items){
   if(save.testKit)return null;
   const story=save.story||{};
   const enable={
    'roadwarden':true,'table-explorer':true,'sevens-scout':true,
    'friend-of-moth':story.healerDoorOpen&&!story.healerCatFreed,
    'riddlekeeper':(story.healerDoorOpen||story.healerCatFreed)&&root.WillowmereMothDialogue,
    'garden-cartographer':story.cottageComplete&&!story.alchemistWorkshopComplete,
    'bellbreaker':story.cottageBellTuned||story.cottageShadeDefeated
   };
   const priority=['roadwarden','table-explorer','sevens-scout','riddlekeeper','friend-of-moth','bellbreaker','garden-cartographer'];
   return items.filter(x=>!x.earned&&enable[x.id]).sort((a,b)=>b.count/b.goal-a.count/a.goal||priority.indexOf(a.id)-priority.indexOf(b.id))[0]||null;
  }
  function suggestion(save,x){
   const story=save.story||{},remaining=x.goal-x.count;
   const clues={
    'roadwarden':'Defeat '+(remaining===1?'one more kind':remaining+' different kinds')+' of roaming creatures. '+(onMap?'Choose Battle now on the Village Map.':'Look for roaming foes.'),
    'friend-of-moth':'Drive out the shades in the Healer’s Cottage, then return to Moth.',
    'riddlekeeper':story.healerCatFreed?'Try a fresh riddle from Alden’s notes below.':'Choose Talk to Moth, then ask for a riddle.',
    'garden-cartographer':'Find the alchemist in his workshop.',
    'bellbreaker':story.cottageShadeDefeated?'Practise blocking another heavy strike with the echo below.':'Block the Bellwraith’s heavy strikes during the fight.'
   };
   const fact=P.missing(save,x.id)[0];
   return clues[x.id]||(fact?'Try '+fact[0]+' × '+fact[1]+' next. Practise now, or answer in a battle.':x.description);
  }
  function render(){
   if(!alive)return;closeEcho();
   const save=commit(P.sync),state=P.describe(save,true);
   const fresh=state.items.filter(x=>state.pending.includes(x.id));
   const reveal=fresh.length?'<section class="badge-reveal"><div class="badge-unlock-message" role="status"><span>'+
    (fresh.length===1?'Badge unlocked':'Badges unlocked')+'</span>'+fresh.map(x=>'<strong'+(justEarned.includes(x.id)?' class="badge-first"':'')+'>'+study(x.id)+escape(x.name)+'</strong>').join('')+
    '</div>'+button('Keep exploring','dismiss-earned')+'</section>':'';
   const title='<header class="badge-book-title"><h2>Badge Book</h2><p>'+escape(typeof name==='function'?name():name)+pinnedMarkup(save)+' · '+state.items.filter(x=>x.earned).length+' / '+state.items.length+' earned</p>'+(root.WillowmereInventoryUI?button('View my showcase','showcase'):'')+'</header>';
   let body;
   if(riddlePractice){
    const progress=state.items.find(x=>x.id==='riddlekeeper'),r=riddlePractice;
    const question=escape(r.question.text.replace(/^Moth: “|”$/g,''));
    const next=r.solved?button('Next riddle','riddle-next'):
      r.question.prompts.slice(2).map((label,index)=>button(escape(label),'riddle-answer-'+index)).join('');
    body='<section class="badge-practice"><h3>Moth’s riddles</h3><p>From Alden’s notes · '+progress.count+' / 3</p>'+
      '<p><strong>'+question+'</strong></p><div class="badge-riddle-answers">'+next+'</div>'+
      '<p role="status">'+escape(notice)+'</p>'+button('Back to badges','back')+'</section>';
   }else if(practice){
    const data=item(practice),fact=P.missing(save,practice)[0];
    if(!fact||state.items.find(x=>x.id===practice).earned){practice=null;render();return;}
    const [a,b]=fact,n=a*b,values=[n,n+a,n-b].sort((x,y)=>x-y);
    body='<section class="badge-practice"><h3>'+escape(data.name)+' practice</h3><p>No XP or streak to lose. Try one of the facts you haven’t collected.</p>'+
      '<div class="badge-fact">'+a+' × '+b+' = ?</div><div class="badge-answers">'+values.map(x=>button(x,'answer-'+x)).join('')+'</div>'+
      '<p role="status">'+escape(notice)+'</p>'+button('Back to badges','back')+'</section>';
   }else{
    const recommended=recommendation(save,state.items);
    const tryNow=recommended?.id==='roadwarden'&&onMap?button('Open Village Map','roadwarden-map'):
     recommended?.kind==='Math'?button('Practise now','practice-'+recommended.id):
     recommended?.id==='riddlekeeper'&&save.story?.healerCatFreed?button('Practise now','riddle-start'):
     recommended?.id==='bellbreaker'&&save.story?.cottageShadeDefeated?button('Practise now','echo'):'';
    const next=recommended?'<section class="badge-next" aria-label="Suggested next badge"><small>Next badge to try</small><strong tabindex="-1">'+escape(recommended.name)+
     '</strong><p>'+escape(suggestion(save,recommended))+'</p><div><progress value="'+recommended.count+'" max="'+recommended.goal+
     '" aria-label="'+escape(recommended.name)+' progress"></progress><span>'+recommended.count+' / '+recommended.goal+'</span></div>'+tryNow+'</section>':'';
    const rows=state.items.map(x=>{
      const practiceable=(x.kind==='Math'&&!x.earned&&!save.testKit);
      const riddleReplay=x.id==='riddlekeeper'&&!x.earned&&!save.testKit&&save.story?.healerCatFreed&&root.WillowmereMothDialogue;
      const replay=x.id==='bellbreaker'&&!save.testKit&&save.story?.cottageShadeDefeated;
      return '<li data-badge-id="'+x.id+'" class="'+(x.earned?'earned':'locked')+'">'+(x.earned?study(x.id):icon(x.id))+
       '<div><strong>'+escape(x.name)+'</strong><small>'+escape(x.kind)+' · '+(x.earned?'Earned':x.count+' / '+x.goal)+'</small><p>'+escape(x.description)+'</p>'+
       (x.id==='sevens-scout'&&!x.earned?'<p>Try next: '+P.missing(save,x.id).slice(0,5-x.count).map(([a,b])=>a+' × '+b).join(', ')+'</p>':'')+
       (practiceable?button('Practise missing facts','practice-'+x.id):'')+
       (riddleReplay?button('Try Moth’s riddles','riddle-start'):'')+
       (replay?button('Practise with Bellwraith’s echo','echo'):'')+
       (x.earned?button(state.pinned===x.id?'Unpin':'Pin as favorite','pin-'+x.id,'aria-pressed="'+(state.pinned===x.id)+'"'):'')+'</div></li>';
    }).join('');
    body=reveal+(notice?'<p class="badge-notice" role="status">'+escape(notice)+'</p>':'')+
      (save.testKit?'<p>Test Kit is on. Badges can be viewed and pinned, but no new progress is recorded.</p>':'')+
      next+'<ul class="badge-list">'+rows+'</ul>'+button('Back to hero','exit');
   }
   host.innerHTML=title+body;justEarned=[];
  }
  async function startEcho(){
   const s=read();
   if(s.testKit||!s.story?.cottageShadeDefeated||!root.WillowmereLegacyEncounters)return;
   host.innerHTML='<div class="badge-practice"><h2>Bellwraith’s echo</h2><p>Solve the math to block. No damage, XP or loot.</p>'+
     '<div data-badge-echo-prompt></div>'+button('Back to badges','back')+'</div>';
   const panel=host.querySelector('[data-badge-echo-prompt]'),battle={id:'bellwraith',legacyUntimed:echoUntimed};
   echo={battle,battleDone:false,$:()=>panel,esc:escape,numberChoices:n=>{
    const choices=[n-2,n+2];choices.splice(Math.floor(Math.random()*3),0,n);return choices;
   }};
   const run=echo,result=await root.WillowmereLegacyEncounters.askShield(run,battle);
   if(!alive||echo!==run||result==='stale')return;
   if(result==='blocked'){
    if(P.describe(read()).items.find(x=>x.id==='bellbreaker')?.earned)notice='Shield holds!';
    else{
     commit(P.shield);
     notice='Shield holds. One block recorded for Bellbreaker.';
    }
   }else notice=result==='expired'?'Time ran out. Practise again whenever you like.':'The echo passes through. Nothing was lost.';
   render();
  }
  function action(e){
   const action=e.target.closest?.('[data-badge-action]')?.dataset.badgeAction;
   if(!alive||!action)return;
   if(action==='showcase'){
    root.WillowmereInventoryUI?.open('hero',()=>{if(alive){render();host.querySelector('[data-badge-action="showcase"]')?.focus();}});
    return;
   }
   if(action==='roadwarden-map'){if(onMap&&!read().testKit){destroy();onMap();}return;}
   if(action==='exit'){destroy();onExit?.();return;}
   if(action==='dismiss-earned'){
    notice='';
    commit(s=>{
     const state=P.describe(s);
     if(!state.nextReveal)return false;
     let changed=false;
     for(const badge of state.items)if(badge.earned)changed=P.reveal(s,badge.id)||changed;
     return changed;
    },()=>{notice=saveError;});
    render();host.querySelector(notice?'[data-badge-action="dismiss-earned"]':'.badge-next strong')?.focus?.();return;
   }
   if(action==='back'){practice=null;riddlePractice=null;notice='';render();return;}
   if(action==='riddle-start'){
    const s=read(),kit=root.WillowmereMothDialogue,milestone=P.describe(s).items.find(x=>x.id==='riddlekeeper');
    if(!kit||s.testKit||!s.story?.healerCatFreed||milestone.earned)return;
    const session=kit.createSession(s.story.mothRiddlesSolved);
    practice=null;riddlePractice={session,question:session.ask('Tell me a riddle'),solved:false};notice='';render();return;
   }
   if(action==='riddle-next'&&riddlePractice?.solved){
    riddlePractice.question=riddlePractice.session.ask('Tell me a riddle');riddlePractice.solved=false;notice='';render();return;
   }
   if(action.startsWith('riddle-answer-')&&riddlePractice&&!riddlePractice.solved&&!read().testKit){
    const r=riddlePractice,i=Number(action.slice('riddle-answer-'.length));
    const pick=r.question.prompts.slice(2)[i];if(!Number.isInteger(i)||!pick)return;
    const result=r.session.ask(pick);
    if(result?.riddleSolved){
     const s=commit(save=>P.riddle(save,result.riddleSolved));
     if(P.describe(s).items.find(x=>x.id==='riddlekeeper').earned){riddlePractice=null;notice='Riddlekeeper earned.';}
     else{r.solved=true;notice='Correct!';}
    }else if(pick==='Riddle hint')notice=result?.text.replace(/^Moth: “|”$/g,'')||'';
    else notice='Not quite. Try again.';
    render();return;
   }
   if(action==='echo'){startEcho();return;}
   if(action.startsWith('pin-')){
    const id=action.slice(4);
    notice='';
    commit(s=>P.pin(s,P.describe(s).pinned===id?null:id),()=>{notice=saveError;});
    render();host.querySelector('[data-badge-action="'+action+'"]')?.focus?.();return;
   }
   if(action.startsWith('practice-')&&!read().testKit){
    const id=action.slice(9);if(item(id)?.kind!=='Math')return;
    practice=id;notice='';render();return;
   }
   if(action.startsWith('answer-')&&practice){
    const save=read(),fact=P.missing(save,practice)[0];
    if(save.testKit||!fact)return;
    const [a,b]=fact;
    if(Number(action.slice(7))!==a*b){notice='Not quite. Try the same fact again.';render();return;}
    const id=practice;
    let saveFailed=false;
    const result=commit(s=>P.math(s,a,b),()=>{saveFailed=true;});
    if(saveFailed){
     notice='Correct, but it did not save. Tap the answer again.';
     render();host.querySelector('[data-badge-action="answer-'+(a*b)+'"]')?.focus();return;
    }
    notice='Correct: '+a+' × '+b+' = '+a*b+'.';
    if(P.describe(result).items.find(x=>x.id===id).earned)practice=null;
    render();
   }
  }
  function destroy(){if(!alive)return;alive=false;closeEcho();host.removeEventListener('click',action);}
  host.addEventListener('click',action);render();
  return {destroy};
 }
 root.WillowmereBadgeBook=Object.freeze({mount,pinnedMarkup,study});
})(window);

;

/* memory-trail.js */
/* The girl and the lost dawn are connected, but the diary never names her. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereMemoryTrail=api;
})(globalThis,function(){
  'use strict';
  const picture='/shop/compass-girl-memory-v1.svg';
  const ticketKey='willowmere-memory-road-fight-v1';
  const question='Ask about the girl';
  // The old investigation remains active for every completed legacy save.
  // A new battle opens it only after the hero has examined the compass.
  const active=save=>!save?.testKit&&save?.story?.compassMemoryTaken===true&&!save.story.memoryThief;
  const canReplay=save=>active(save)&&!save.story.girlTrail?.roadSpell;
  const eligible=save=>!!(save&&!save.testKit&&!save.story?.compassMemoryTaken);
  // One hidden draw per save. Each 12s threshold is a cumulative chance;
  // the last checkpoint guarantees the next safe chance, even on a new save.
  const odds=Object.freeze([0,.08,.19,.33,.51,.71,.88,1]);
  const interval=12000, limit=odds.length*interval;
  function schedule(roll){
    const i=odds.findIndex(p=>roll<p);
    return interval*(i<0?odds.length:i+1);
  }
  function advance(s,elapsed,random=Math.random){
    if(!eligible(s)||!Number.isFinite(elapsed)||elapsed<=0)return false;
    const story=s.story||={}, prior=story.memoryRoadPace;
    const valid=Number.isInteger(prior?.after)&&prior.after>=interval*2&&prior.after<=limit&&prior.after%interval===0;
    const after=valid?prior.after:schedule(random());
    const credit=story.sluiceWardenDefeated?24000:story.cottageComplete?12000:story.outfitterQuestComplete?6000:0;
    const walked=Math.min(limit,(valid?Math.max(0,Number(prior.walked)||0):credit)+Math.floor(elapsed));
    story.memoryRoadPace={walked,after};
    return true;
  }
  function due(s){
    if(!s?.testKit&&s?.story?.memoryThief?.retreated)return true;
    const p=s?.story?.memoryRoadPace;
    return eligible(s)&&Number.isFinite(p?.walked)&&Number.isFinite(p?.after)&&
      p.after>=interval*2&&p.after<=limit&&p.walked>=p.after;
  }
  function remaining(s){
    const p=s?.story?.memoryRoadPace;
    return p?Math.max(1,p.after-p.walked):Infinity;
  }
  // Buffer small frame deltas; the host merges against current storage every
  // two seconds and when leaving. Waiting in a menu never grants exploration.
  function tracker(write){
    let elapsed=0;
    function flush(){
      const ms=Math.floor(elapsed);
      if(ms>0&&write(ms))elapsed-=ms;
    }
    function walk(dt,until=Infinity){
      if(Number.isFinite(dt)&&dt>0&&dt<=.075)elapsed+=dt*1000;
      if(elapsed>=Math.min(2000,until))flush();
    }
    return {walk,flush};
  }
  const roadUrl=token=>'/combat/?villageEncounter=memory-thief&memoryRoad='+encodeURIComponent(token);
  function resumeRoad(save,includeRetreat=false){
    const fight=save?.story?.memoryThief;
    return !save?.testKit&&fight?.token&&(includeRetreat||!fight.retreated)?roadUrl(fight.token):'';
  }
  function openRoad(storage,key,fromEast=false){
    try{
      const token=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
      storage.setItem(ticketKey,JSON.stringify([key,token,fromEast?'east':'west']));
      storage.removeItem('willowmere-first-battle-origin');
      return roadUrl(token);
    }catch{return '';}
  }
  const asked=(s,id)=>s?.story?.girlTrail?.[id]===true;
  const route=Object.freeze({
    alden:'She had bitterleaf oil on her sleeve. Only the Alchemist presses it here.',
    torren:'I fixed her compass hinge. She asked me the way to the Alchemist’s workshop.'
  });
  const blocked=Object.freeze({
    brina:'Help me get the light back in my oven.',
    oren:'Help me raise the grate in the Well workroom. Then I’ll show you her straps.',
    edra:'Get water to the public well. Then I’ll show you where she went.'
  });
  const witnesses=Object.freeze(['brina','oren','edra']);
  function available(s,id){
    if(!active(s))return false;
    const f=s.story;
    switch(id){
      case 'brina':return !!(f.eastBakeryLit||f.eastSunriseFreed);
      case 'oren':return !!(f.eastGrateRaised||f.eastSunriseFreed);
      case 'edra':return !!f.eastSunriseFreed;
      case 'alchemist':return !!(f.alchemistSearch?.rescued||f.alchemistWorkshopComplete||asked(s,'alchemist'));
      case 'alden':return !!f.healerRescued;
      case 'torren':return true;
      default:return false;
    }
  }
  function mark(s,id){
    if(!Object.hasOwn(route,id)||!available(s,id)||asked(s,id))return false;
    (s.story.girlTrail||={})[id]=true;
    return true;
  }
  // Old witness conversations stay in girlTrail. Only an inspected object is
  // evidence. The original confession flag still means the player heard it.
  const evidenceFound=(s,id)=>witnesses.includes(id)&&s?.story?.girlTrail?.evidence?.[id]===true;
  function recordEvidence(s,id){
    if(!witnesses.includes(id)||!asked(s,'alchemist')||!available(s,id)||evidenceFound(s,id))return false;
    (s.story.girlTrail.evidence||={})[id]=true;
    return true;
  }
  const hasCure=s=>s?.inventory?.girlRemedy===true;
  const readyForCure=s=>active(s)&&asked(s,'alchemist')&&witnesses.every(id=>evidenceFound(s,id));
  const descended=s=>asked(s,'descended');
  function recordDescent(s){
    if(!active(s)||!hasCure(s)||descended(s)||!(s.story.eastGrateRaised||s.story.eastSunriseFreed))return false;
    (s.story.girlTrail||={}).descended=true;
    return true;
  }
  const workshopSteps=Object.freeze({
    ask:       ['deny','find-proof'],
    'find-proof':['take-proof','show-proof'],
    'show-proof':['show-proof','diplomacy'],
    diplomacy: ['trust','measure'],
    measure:   ['measure','fill'],
    fill:      ['fill','confess'],
    confess:   ['confess','east'],
    return:    ['give-cure','cured']
  });
  function workshopStage(s){
    if(!available(s,'alchemist'))return '';
    if(hasCure(s))return 'cured';
    if(asked(s,'alchemist'))return readyForCure(s)?'return':'east';
    const stage=s.story.girlTrail?.workshop;
    return stage!=='return'&&Object.hasOwn(workshopSteps,stage)?stage:'ask';
  }
  function advanceWorkshop(s,action){
    const step=workshopSteps[workshopStage(s)];
    if(!step||step[0]!==action)return false;
    const trail=s.story.girlTrail||={};
    if(action==='confess')trail.alchemist=true;
    else if(action==='give-cure')(s.inventory||={}).girlRemedy=true;
    else{
      if(action==='take-proof')(s.inventory||={}).girlPrescription=true;
      trail.workshop=step[1];
      return true;
    }
    delete trail.workshop;
    return true;
  }
  function destination(s){
    if(!active(s)||descended(s))return null;
    const stage=workshopStage(s);
    if(stage==='east'||stage==='cured')return 'eastVillage';
    if(stage&&stage!=='ask'||asked(s,'alden')||asked(s,'torren'))return 'alchemistWorkshop';
    return s.story.healerRescued?'healer':'shop';
  }
  const objectives=Object.freeze({
    'find-proof':'Look inside the herb book in the Alchemist’s workshop.',
    'show-proof':'Show the folded request to the Alchemist.',
    diplomacy:'Ask the Alchemist to trust you with the truth.',
    measure:'Help the Alchemist measure the order at his bench.',
    fill:'Finish filling the order at the Alchemist’s bench.',
    confess:'Ask the Alchemist what happened to the girl.',
    return:'Bring the three clues back to the Alchemist for the cure.',
    cured:'Take the cure below and find her before she loses herself.'
  });
  function firstLead(s){
    const f=s.story;
    const torrenReady=f.forgeRescue==='free'||f.outfitterQuestComplete||f.cottageComplete;
    if(f.healerRescued&&torrenReady)return 'Ask Alden or Torren about your sister.';
    if(f.healerRescued)return 'Ask Alden at the Healer’s Cottage about your sister.';
    if(torrenReady)return 'Ask Torren at the Worn Shield about your sister.';
    return 'Find Alden at the Healer’s Cottage. He might remember your sister.';
  }
  function recall(s){
    if(!active(s))return '';
    if(descended(s))return 'You took the cure down the public well steps. Her trail leads deeper.';
    const stage=workshopStage(s);
    if(stage==='east'){
      if(!evidenceFound(s,'brina'))return 'Cross the stone bridge to Brina’s bakery. Ask about the copper fox button.';
      if(!evidenceFound(s,'oren'))return 'Ask Oren in his cottage about the girl’s hands.';
      return 'Find Edra on the east bank. Ask where the girl went.';
    }
    if(objectives[stage])return objectives[stage];
    if(asked(s,'torren')||asked(s,'alden'))return 'Ask the Alchemist at his workshop about the girl.';
    return 'You remember a girl and a brass compass, but not her face. '+firstLead(s);
  }
  function handoff(s){
    return descended(s)||asked(s,'alden')||asked(s,'torren')||asked(s,'alchemist')||s.story.girlTrail?.workshop?recall(s):firstLead(s);
  }
  function cast(s,token){
    if(!eligible(s)||typeof token!=='string'||!token)return false;
    (s.story||={}).compassMemoryTaken=true;
    delete s.story.memoryRoadPace;
    (s.story.girlTrail||={}).roadSpell=token;
    return true;
  }
  function finish(s,token){
    if(s?.testKit||!s?.story?.compassMemoryTaken||s.story.girlTrail?.roadSpell!==token)return false;
    const battle=s.story.memoryThief;
    if(battle&&(battle.token!==token||battle.phase!=='reward'))return false;
    delete s.story.memoryThief;
    delete s.story.girlTrail.roadSpell;
    return true;
  }
  // The separate repair quest records earlier assistance for its own receipt.
  const helped=s=>[2,3,4].includes(Number(s?.story?.alchemistErrand))||asked(s,'workshopHelp');
  function ticket(storage,key,token){
    try{
      const data=JSON.parse(storage.getItem(ticketKey)||'null');
      return !!(token&&data?.[0]===key&&data?.[1]===token);
    }catch{return false;}
  }
  function fromEast(storage,key,token){
    try{return ticket(storage,key,token)&&JSON.parse(storage.getItem(ticketKey))[2]==='east';}
    catch{return false;}
  }
  return Object.freeze({picture,ticketKey,question,active,canReplay,eligible,odds,interval,limit,schedule,advance,due,remaining,tracker,openRoad,resumeRoad,fromEast,asked,route,blocked,available,mark,recall,handoff,destination,workshopStage,advanceWorkshop,evidenceFound,recordEvidence,readyForCure,hasCure,recordDescent,descended,cast,finish,helped,ticket});
});

;

/* east-village/night-trail.js */
/* The original rescue owns Pip and his four silver. This journal starts from
 * its receipt even on saves made before the chapter existed. No load writes. */
(function(root){
  'use strict';
  const title='The Night the Village Forgot';
  const route={
    bakery:['street','welcome','Meet Oren and Pip outside Brina’s bakery.'],
    supper:['orenHome','oren','Take Pip’s supper to Oren in his cottage.'],
    inspect:['orenHome','dogBed','Look for signs of Pip in Oren’s cottage.'],
    thread:['orenHome','thread','Catch the pale thread at Oren’s window.'],
    oil:['lampBend','oil','Follow the thread to the oil post at the culvert.'],
    boards:['lampBend','boards','Mend the flooded walk by the ferry steps.'],
    toad:['lampBend','toad','Drive the Briar Toad off the new boards.'],
    search:['lampHouse','tools','Find the lamplighter’s trail inside his house.'],
    thief:['lampHouse','shuttersLight','Open the shutters. Free Oren’s memory.'],
    return:['orenHome','oren','Bring the memory back to Oren’s cottage.'],
    sella:['street','sella','Show the ledger page to Sella at the Bell workshop.'],
    sounding:['depth','sunrise','Take Sella’s fork to the sounding plate below the well.'],
    finished:['street',null,'The compass points below the Third Arch.']
  };
  const order=Object.keys(route);
  const evidence={
    dogBed:['Pip’s bed','Oren’s old blanket smells of woodsmoke. Pip knows it.','dog-bed'],
    wetRope:['Pip’s lead','A little brass tag on the lead reads “Pip”.','empty-lead'],
    scratches:['The scratched door','Three low scratches. Pip’s paw fits every mark.','door-scratches'],
    tools:['Lamp tools','A brass key fits the shutters. Someone hid it in the wick shears.'],
    drawer:['Open drawer','Someone tore through the oil bottles. A pale thread leads to the ledger.'],
    ledger:['14 Frostfall · Lamp book','“The girl with the brass compass asked me to light the well steps. I left her tuning fork with Sella.”']
  };
  const tasks={inspect:['dogBed','wetRope','scratches'],search:['tools','drawer','ledger']};
  function stage(save){
    const s=save?.story;
    if(s?.eastHouses?.dog!=='home')return null;
    return order.includes(s.pipNight?.stage)?s.pipNight.stage:'bakery';
  }
  const reached=(s,step)=>order.indexOf(stage(s))>=order.indexOf(step);
  const seen=(s,id)=>s?.story?.pipNight?.found?.[id]===true;
  const forgotten=s=>reached(s,'inspect')&&!reached(s,'sella');
  const bendOpen=s=>reached(s,'oil');
  const houseOpen=s=>reached(s,'search');
  function advance(s,step,id){
    if(stage(s)!==step||step==='finished'||!order.includes(step))return false;
    const group=tasks[step];
    if(group&&(!group.includes(id)||seen(s,id)))return false;
    const n=s.story.pipNight||={};
    if(group){
      (n.found||={})[id]=true;
      if(!group.every(item=>seen(s,item))){n.stage=step;return true;}
    }
    delete n.work;
    n.stage=order[order.indexOf(step)+1];
    return true;
  }
  function purpose(s){
    if(reached(s,'sella'))return 'Pip is home. Oren remembers him.';
    if(stage(s)==='return')return 'Oren’s memory is free.';
    if(forgotten(s))return 'Find what stole Oren’s memory.';
    if(stage(s)==='bakery')return 'Pip is safe. Brina wants to thank you.';
    return 'Brina saved a bowl of stew for Pip.';
  }
  function guidance(s,room){
    const step=stage(s);
    if(!step||step==='finished'||(step==='sounding'&&!s.story.eastSunriseFreed))return null;
    let [where,target,objective]=route[step];
    if(step==='sounding'){
      if(room==='well')return {target:'down',objective:'Take the well steps to the sounding plate.',goal:purpose(s),night:true};
      if(room==='depth')return {target,objective:'Touch the fork to the plate’s third cut.',goal:purpose(s),night:true};
    }
    const group=tasks[step];
    if(group){
      target=group.find(id=>!seen(s,id));
      if(room===where)objective='Inspect '+evidence[target][0].replace(/^The /,'the ')+'.';
      if(room===where&&step==='search')objective={
        tools:'Check the lamp tools.',drawer:'Look in the open drawer.',ledger:'Read the ledger on the desk.'
      }[target];
    }
    if(where!==room){
      if(room==='street'){
        target=where==='orenHome'?'well':where==='depth'?'publicWell':'river';
        if(target==='publicWell')objective='Carry the fork to the Well workroom by Oren’s cottage.';
        if(target==='river')objective='Take the culvert steps to the lower lane.';
      }else if(room==='lampBend'&&where==='lampHouse'){
        target='lampDoor';objective='Climb the ferry steps to the lamplighter’s door.';
      }else{
        target='exit';
        if(where==='street'&&room!=='lampBend'&&room!=='depth')objective='Step outside. '+objective;
        if(room==='depth')objective='Climb to the Well workroom. '+objective;
        if(room==='lampHouse'||room==='lampBend')objective='Go back to Blackwater Row. '+objective;
      }
    }
    return {target,objective,goal:purpose(s),night:true};
  }
  function mapGuide(save,guide){
    const step=stage(save);
    if(!step||step==='finished'||(step==='sounding'&&!save.story.eastSunriseFreed)||!guide.houses.some(h=>h.id==='eastVillage'&&h.enter))return null;
    return {...guide,next:'eastVillage',purpose:title,discovery:purpose(save),
      objective:'East Village · '+route[step][2],
      houses:guide.houses.map(h=>({...h,current:h.id==='eastVillage'}))};
  }
  function notes(s){
    if(!stage(s))return [];
    const lines=['Pip came home safe.'];
    if(reached(s,'supper'))lines.push('Oren held Pip outside Brina’s bakery.');
    if(reached(s,'inspect'))lines.push('At supper, Oren did not know his own dog.');
    for(const id of tasks.inspect)if(seen(s,id))lines.push(evidence[id][1]);
    if(bendOpen(s))lines.push('A silver thread slipped out of the window toward the culvert on Blackwater Row.');
    if(reached(s,'boards'))lines.push('Seven lamps lit the lane to the ferry steps.');
    if(reached(s,'toad'))lines.push('The planks hold above the flood.');
    for(const id of tasks.search)if(seen(s,id))lines.push(evidence[id].join(' · '));
    if(reached(s,'thief'))lines.push('The thief hid in the shutters with Oren’s memory.');
    if(reached(s,'sella'))lines.push('Oren called Pip by name. They are together again.');
    if(stage(s)==='sounding')lines.push('Sella gave me the girl’s fork. Look for three cuts on the plate in the First Sounding below the well.');
    if(reached(s,'finished'))lines.push('The girl’s tuning fork rang at the third cut. Her compass pointed down below the Third Arch.');
    return lines;
  }
  root.WillowmerePipNight=Object.freeze({title,stage,reached,seen,forgotten,bendOpen,houseOpen,advance,guidance,mapGuide,notes,evidence,tasks});
})(globalThis);

;
