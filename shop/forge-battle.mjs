import './forge-raid.js';
const raid=window.WornShieldRaid;
const art='/shop/forge/';
const names={bristle:'Bristle',hook:'Hook'};
const score={id:'forge-raiders',title:'Hammer on the Chain',tempo:114,meter:6,
 roots:[38,38,41,36],line:[[62,0,57,65,0,62],[62,63,0,57,0,0],[65,0,60,68,67,0],[60,0,67,63,0,57]],
 lead:'bell',back:'strings',register:0,accents:[0,3,5]};

export function open(M){
 const profiles=window.WillowmereProfiles,inv=window.WillowmereInventory;
 const key=M.KEY,back=()=>location.replace('/shop/');
 const latest=()=>profiles.saveKey()===key?JSON.parse(localStorage.getItem(key)||'null'):null;
 function eligible(s){return !!s&&window.WillowmereCampaign.canEnter(s,'shop')&&raid.phase(s)==='raid';}
 if(!eligible(latest())){back();return;}
 // Read the current profile for each durable change, including after BFCache or a second tab.
 function commit(update,stageStreak){
  const s=latest();
  if(!eligible(s)){back();return false;}
  M.s=M.load();
  update(M.s);
  if(M.save(stageStreak))return true;
  status.textContent='Couldn’t save. Reopen the fight to try again.';
  view('defeat');strike.textContent='Reopen fight';strike.onclick=()=>location.reload();
  return false;
 }
 const music=window.WillowmereBattleMusic;
 music.registerScores([score]);music.start('forge-raiders');void music.resume();
 const s=M.s,bow=inv.itemById(inv.wornId(s,'weapon'))?.attackMode==='ranged';
 const enemies={bristle:2,hook:1},cards=raid.deck();
 const fight=M.battle={id:'forge-raiders',source:'shop',enemy:{name:'Forge raiders',hp:3},hp:3};
 const stage=document.createElement('main');
 stage.className='forge-fight';stage.innerHTML=`
  <header><div><small>The Worn Shield</small><h1>Raid at the forge</h1></div><span class="forge-health" aria-label="Hero health"></span></header>
  <div class="forge-paint" aria-label="Forge floor">
   <div class="forge-set">
    <img class="forge-place" src="${art}battle.svg" alt="">
    <img class="hanging-shield" src="${art}shield.svg" alt="">
    <button class="forge-actor bristle" aria-label="Bristle, in sword range"><img src="${art}bristle.svg" alt=""></button>
    <button class="forge-actor hook" aria-label="Hook, behind the bench"><img src="${art}hook.svg" alt=""></button>
    <img class="forge-bench" src="${art}bench.svg" alt="">
    <img class="forge-rack" src="${art}rack.svg" alt="">
    <i class="forge-arrow" aria-hidden="true"></i><i class="forge-cut" aria-hidden="true"></i>
   </div>
  </div>
  <div class="forge-desk">
   <p class="forge-line" role="status" aria-live="polite"></p>
   <div class="forge-machine">
    <div class="forge-fact"><span class="tooth-label">Wheel teeth</span><strong></strong><span class="forge-instruction">Put what’s left on the wheel.</span></div>
    <button type="button" class="forge-wheel" aria-label="Set forge wheel"><img src="${art}wheel.svg" alt=""><b></b><span class="forge-chips" aria-hidden="true"></span></button>
   </div>
   <div class="forge-choices" aria-label="Teeth left"></div>
   <button type="button" class="forge-strike"></button>
   <div class="forge-tools"><button class="forge-hint">Hint</button><button class="forge-shoot">Shoot Hook</button></div>
   <div class="forge-steps" hidden></div>
  </div>`;
 document.body.append(stage);
 document.documentElement.classList.add('forge-route','encounter-ready');
 const $=q=>stage.querySelector(q),status=$('.forge-line'),wheel=$('.forge-wheel'),choices=$('.forge-choices'),strike=$('.forge-strike');
 const hp=$('.forge-health'),hint=$('.forge-hint'),shoot=$('.forge-shoot'),steps=$('.forge-steps');
 let streak=null;
 let state='wheel',target='bristle',card,selected=null,drag=null,done=false;
 const alive=()=>stage.isConnected&&!done;
 const wait=ms=>M.wait(ms);
 function health(){
  hp.innerHTML=M.hearts(M.s.hp,M.s.maxHp);
  hp.setAttribute('aria-label','Health '+M.s.hp+' of '+M.s.maxHp);
  fight.hp=enemies.bristle+enemies.hook;
  M.battleHearts();
 }
 function view(next){
  state=next;stage.dataset.state=state;stage.dataset.target=target;
  hint.hidden=state!=='wheel';
  shoot.hidden=!bow||!enemies.hook||state!=='wheel';
  strike.hidden=state!=='strike'&&state!=='defeat'&&state!=='victory';
  if(state!=='wheel')steps.hidden=true;
  for(const b of choices.children)b.disabled=state!=='wheel';
 }
 function round(){
  target=enemies.bristle?'bristle':'hook';selected=null;
  card=cards.shift();wheel.querySelector('b').textContent=card.a;wheel.setAttribute('aria-label','Set forge wheel marked '+card.a);
  $('.forge-fact strong').textContent=card.a+' − '+card.b;
  choices.replaceChildren();
  for(const number of card.choices){
   const b=document.createElement('button');b.type='button';b.textContent=number;b.dataset.teeth=number;b.setAttribute('aria-pressed','false');choices.append(b);
  }
  stage.dataset.effect='';
  status.textContent=names[target]+(target==='bristle'?' knocks off ':' pries off ')+card.b+' teeth.';
  const chips=wheel.querySelector('.forge-chips');
  chips.replaceChildren(...Array.from({length:card.b},(_,i)=>{
   const chip=document.createElement('i');
   chip.style.setProperty('--spread',(i-(card.b-1)/2)*6+'px');
   chip.style.animationDelay=(i*.055)+'s';return chip;
  }));
  steps.hidden=true;hint.setAttribute('aria-expanded','false');view('wheel');health();
 }
 function choose(b){
  selected=Number(b.dataset.teeth);
  for(const cell of choices.children)cell.setAttribute('aria-pressed',String(cell===b));
 }
 function clearDrag(){
  if(drag){drag.ghost?.remove();drag=null;}
  wheel.classList.remove('over');
 }
 choices.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-teeth]');if(!b||state!=='wheel'||drag||!e.isPrimary)return;
  choose(b);drag={id:e.pointerId,b,x:e.clientX,y:e.clientY,ghost:null};
  b.setPointerCapture(e.pointerId);
 });
 choices.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  if(!drag.ghost){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
   drag.ghost=document.createElement('div');drag.ghost.className='forge-ghost';drag.ghost.textContent=selected;stage.append(drag.ghost);
  }
  drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
  wheel.classList.toggle('over',wheel.contains(document.elementFromPoint(e.clientX,e.clientY)));
 });
 choices.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const hit=drag.ghost&&wheel.contains(document.elementFromPoint(e.clientX,e.clientY));
  clearDrag();if(hit)void turn();
 });
 choices.addEventListener('pointercancel',clearDrag);choices.addEventListener('lostpointercapture',clearDrag);
 choices.addEventListener('click',e=>{const b=e.target.closest('[data-teeth]');if(b&&state==='wheel')choose(b);});
 wheel.onclick=()=>{if(selected!==null)void turn();else if(state==='wheel')status.textContent='Choose a number first.';};
 hint.onclick=()=>{
  steps.hidden=!steps.hidden;hint.setAttribute('aria-expanded',String(!steps.hidden));
  const units=card.a%10,ten=card.a-units;
  steps.textContent=units<card.b?card.a+' → '+ten+'  ·  Now take away '+(card.b-units)+'.':'Start at '+card.a+'. Count back '+card.b+' teeth.';
 };
 function finish(victory){
  if(done)return;done=true;M.battleDone=true;music.stop();
  view(victory?'victory':'defeat');
  status.textContent=victory?'The raiders scatter. Torren is still tied up.':'You stumble back to the shop door. Your health is restored.';
  if(victory&&streak)status.insertAdjacentHTML('afterend',window.WillowmereSixWin.panel(streak));
  strike.textContent=victory?'Return to Torren':'Return to the shop and retry';
  strike.onclick=back;strike.focus({preventScroll:true});
 }
 async function turn(){
  if(state!=='wheel'||selected===null||done)return;
  view('moving');stage.dataset.effect='';
  if(selected!==card.answer){
   M.animateBattle('enemy-attack');stage.dataset.effect='counter';
   status.textContent=target==='bristle'?'His shoulder catches you!':'Hook flings a hammer!';
   raid.clang('tool');await wait(330);if(!alive())return;
   let lost=false;
   if(!commit(s=>{
    s.hp=Math.max(0,s.hp-M.incomingDamage(2));lost=s.hp===0;
    if(lost){s.lossCount=(s.lossCount||0)+1;s.hp=s.maxHp;}
   }))return;
   health();await wait(440);if(!alive())return;
   if(lost){finish(false);return;}
   stage.dataset.effect='';selected=null;
   for(const cell of choices.children)cell.setAttribute('aria-pressed','false');
   status.textContent='The wheel slipped. Try again.';view('wheel');return;
  }
  wheel.querySelector('b').textContent=card.answer;
  stage.dataset.effect=target==='bristle'?'shield':'rack';
  M.animateBattle('hero-block');status.textContent=target==='bristle'?'The shield catches his charge!':'The rack falls. Hook jumps clear!';
  await wait(315);if(!alive())return;raid.clang(target==='bristle'?'shield':'rack');
  await wait(560);if(!alive())return;
  if(target==='hook')stage.classList.add('hook-exposed');
  view('strike');strike.textContent=(bow?'Shoot ':'Strike ')+names[target];strike.focus({preventScroll:true});
 }
 async function attack(id,ranged){
  if(done||!enemies[id]||!(state==='strike'&&id===target||state==='wheel'&&ranged&&bow&&id==='hook'))return;
  clearDrag();target=id;view('moving');stage.dataset.effect=ranged?'arrow':'cut';
  M.animateBattle('hero-attack');raid.clang('tool');
  const strength=window.WillowmereInventory?.weaponDamage?.(M.s)??M.WEAPONS[M.s.weapon||0].damage;
  enemies[id]=Math.max(0,enemies[id]-(strength>=3?2:1));health();
  status.textContent=enemies[id]?names[id]+' stumbles back.':names[id]+' flees!';
  await wait(290);if(!alive())return;
  if(!enemies[id])stage.classList.add(id+'-gone');
  if(!enemies.bristle&&!enemies.hook){
   if(!commit(s=>{
    if(raid.transition(s,'raid','ropes')){
      s.winCount=(s.winCount||0)+1;
    }
   },()=>{
    if(window.WillowmereSixWin?.gameMode(location.search))streak=window.WillowmereSixWin.record(M.s,'forge-raiders',2);
   }))return;
   await wait(470);finish(true);return;
  }
  await wait(510);if(alive())round();
 }
 strike.onclick=()=>void attack(target,bow);
 shoot.onclick=()=>void attack('hook',true);
 $('.bristle').onclick=()=>void attack('bristle',bow);
 $('.hook').onclick=()=>void attack('hook',bow);
 window.addEventListener('pageshow',e=>{if(e.persisted)back();});
 window.addEventListener('storage',e=>{if((e.key===key||profiles.saveKey()!==key)&&!eligible(latest()))back();});
 round();
}
