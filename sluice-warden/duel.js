(function(root){
 'use strict';
 const game=root.WillowmereSluice, doc=root.document, $=id=>doc.getElementById(id);
 const storage=root.localStorage,key=root.WillowmereProfiles.saveKey();
 const read=()=>{try{return JSON.parse(storage.getItem(key)||'{}')||{};}catch{return {};}};
 const entered=read();
 if(!game.canEnter(entered)){root.location.replace('/village-2d/');return;}
 const practice=!!entered.story?.sluiceWardenDefeated;
 const battle=game.create(),status=$('duel-status'),table=$('match-table'),transition=$('duel-transition'),health=$('warden-health'),phaseLabel=$('phase-label');
 const phasePairs=$('phase-pairs'),equations=$('equations'),products=$('products'),motion=$('motion');
 const canvas=$('duel-art'),ctx=canvas.getContext('2d');
 // Row 1 of the cloth atlas: measured last opaque boot row of each 362 px cell.
 const bootInsets=[21,19,19,19].map(px=>px/362);
 const stillPreferred=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let calm=!!(stillPreferred||entered.horrorQuiet),lastHit=-10000,lastPhase=-10000,wrong=[];
 const art=new root.Image(),heroArt=new root.Image();
 window.WillowmereSceneRaster.load(art,'./warden-raster.json');heroArt.src='/assets/hero-walk-cloth-v2.webp';
 const backdrop=new root.Image();
 backdrop.onload=()=>doc.querySelector('.arena')?.style.setProperty('--sluice-backdrop','url("'+backdrop.src+'")');
 window.WillowmereSceneRaster.load(backdrop,'./scene-raster.json',true);
 function paintMotion(){motion.textContent=calm?'Enable motion':'Calm motion';motion.setAttribute('aria-pressed',String(calm));}
 motion.onclick=()=>{calm=!calm;paintMotion();};paintMotion();
 function leaveMill(seeGarrick=false){
  const sameHero=root.WillowmereProfiles.saveKey()===key;
  if(sameHero){
   // A tab can sit inside the mill overnight or open at the duel directly.
   try{root.sessionStorage.setItem('willowmere-sluice-return',JSON.stringify({save:key,door:'mill',at:Date.now()}));}catch(e){}
  }
  root.location.assign(seeGarrick&&sameHero?'/village-2d/?route=garrick-cottage':'/village-2d/');
 }
 const canReturn=()=>leaveMill();
 const leaveButton=$('leave-duel'),leaveConfirmation=$('leave-confirmation');
 leaveButton.onclick=()=>{
  const run=battle.snapshot();
  if(run.matched>0&&!run.done){if(!leaveConfirmation.open)leaveConfirmation.showModal();}
  else canReturn();
 };
 $('confirm-leave').onclick=canReturn;
 leaveConfirmation.addEventListener('close',()=>leaveButton.focus({preventScroll:true}));
 function button(text,action){
  const b=doc.createElement('button');b.type='button';b.className='primary';b.textContent=text;b.onclick=action;return b;
 }
 function transitionTo(text,label,action,extra=null,follow=null){
  transition.replaceChildren();
  const p=doc.createElement('p');p.textContent=text;const b=button(label,action);
  transition.append(p);
  if(follow){const links=doc.createElement('div');links.className='duel-handoff';links.append(b,follow);transition.append(links);}
  else transition.append(b);
  if(extra)transition.append(extra);
  transition.hidden=false;b.focus?.({preventScroll:true});
 }
 function render(focus=null,fresh=false){
  const s=battle.snapshot();
  health.value=game.HITS*game.PHASES-s.matched;
  phaseLabel.textContent=s.done?(practice?'Practice complete':'Duel complete'):(s.phase===1?'Phase 1 · Iron guard':'Phase 2 · Exposed roots');
  const pairCount=s.hits+'/'+game.HITS+' pairs';
  if(phasePairs.textContent!==pairCount)phasePairs.textContent=pairCount;
  table.hidden=!s.ready;transition.hidden=s.ready;
  if(!s.ready)return;
  const columns=[['equation',equations,s.equations.map(e=>[e.value,e.a+' × '+e.b])],['product',products,s.products.map(n=>[n,String(n)])]];
  for(const [side,column,items] of columns){
   const old=new Map(Array.from(column.children).map(n=>[Number(n.dataset.sluiceValue),n]));
   const ordered=[];
   for(const [value,text] of items){
    let b=old.get(value);if(b)old.delete(value);
    else{
     b=doc.createElement('button');b.type='button';b.textContent=text;b.dataset.sluiceSide=side;b.dataset.sluiceValue=String(value);
     b.onclick=()=>choose(side,value,b);
     if(fresh)b.classList.add('new-card');
    }
    b.setAttribute('aria-pressed',String(s.selected?.side===side&&s.selected?.value===value));
    b.classList.toggle('wrong',wrong.some(card=>card.side===side&&card.value===value));
    ordered.push(b);
   }
   for(const b of old.values())b.remove();
   // Wrong-answer feedback and Escape only update attributes. Do not
   // detach the active card on those renders: the browser drops focus.
   ordered.forEach((b,index)=>{
    const at=column.children[index]||null;
    if(at!==b)column.insertBefore(b,at);
   });
  }
  if(focus){
   const column=focus.side==='product'?products:equations;
   const b=Array.from(column.children).find(n=>Number(n.dataset.sluiceValue)===focus.value)||column.children[0];
   b?.focus?.({preventScroll:true});
  }
 }
 let errorTimer=null;
 function clearWrong(){
  root.clearTimeout(errorTimer);errorTimer=null;wrong=[];
 }
 function begin(){
  if(!battle.begin())return;
  root.WillowmereBattleMusic?.start('sluice-warden');
  clearWrong();status.textContent='Match a problem to its answer.';
  render({side:'equation'},true);
 }
 const beginButton=$('begin-duel');
 beginButton.onclick=begin;
 beginButton.textContent=practice?'Begin practice duel':'Begin the duel';
 const visitGarrick=()=>leaveMill(true);
 if(practice){
  status.textContent='Water runs through the open gate. Replay the duel for practice.';
  transition.querySelector('p').textContent='The roots washed loose here. Garrick’s gate lamp is lit again.';
  const visit=button('See Garrick’s lamp',visitGarrick);
  const replay=beginButton;replay.className='';
  const links=doc.createElement('div');links.className='duel-handoff';links.append(visit,replay);
  transition.append(links);
 }
 beginButton.disabled=false;
 function rewardReceipt(){
  const receipt=doc.createElement('ul');receipt.className='reward-receipt';receipt.setAttribute('aria-label','New rewards');
  for(const [name,where,icon] of [['Mill Gatekeeper','Pack · Badges',root.WillowmereBadgeArt?.url('mill-gatekeeper')],['Sluice seal','Pack · Finds',null]]){
   const row=doc.createElement('li'),words=doc.createElement('div'),label=doc.createElement('strong'),place=doc.createElement('small');
   const mark=doc.createElement(icon?'img':'span');
   if(icon){mark.src=icon;mark.alt='';}else{mark.textContent='◇';mark.setAttribute('aria-hidden','true');}
   mark.className='reward-mark';label.textContent=name;place.textContent=where;
   words.append(label,place);row.append(mark,words);receipt.append(row);
  }
  return receipt;
 }
 let stored=false;
 function victory(){
  if(stored)return;stored=true;
  root.WillowmereBattleMusic?.start('sluice-chamber');
  if(root.WillowmereProfiles.saveKey()!==key){canReturn();return;}
  const save=read(),result=game.claim(save,battle);
  let streak=null;
  let line,saved=false;
  if(result==='earned'){
   try{
    if(root.WillowmereSixWin?.gameMode(root.location.search))streak=root.WillowmereSixWin.record(save,'sluice-warden',1);
    storage.setItem(key,JSON.stringify(save));

    line='The water tore the roots loose. Garrick’s lamp burns again. The roots are carrying daylight into East Village.';
    saved=true;
   }catch{line='The duel is over. This browser could not save the win.';}
  }else line=result==='already'?'Garrick’s gate lamp still burns. No new rewards.':'Practice victory. No rewards in Test Kit mode.';
  status.textContent=saved?'Chapter complete · The watergate opens':
   result==='earned'?'Duel complete · Rewards not saved.':'Practice complete · No new rewards.';
  if(saved)phaseLabel.textContent='Gate unsealed';
  else if(result!=='earned')phaseLabel.textContent='Practice complete';
  if(saved){
   const arena=doc.querySelector('.arena');
   arena.classList.add('gate-open');
   arena.classList.toggle('still',calm);
   arena.setAttribute('aria-label','The mill gives back the stolen light');
   $('mill-payoff').hidden=false;
   const outside=button('Return to the Old Mill',canReturn);outside.className='';
   transitionTo(line,'See Garrick’s lamp',visitGarrick,rewardReceipt(),outside);
   if(streak)transition.insertAdjacentHTML('beforeend',root.WillowmereSixWin.panel(streak));
  }else if(result==='earned'){
   // Read a fresh save on each retry. The completed duel stays in memory,
   // so a transient storage failure never costs the player eight matches.
   stored=false;
   const outside=button('Return to the Old Mill',canReturn);outside.className='';
   transitionTo(line,'Retry save',victory,null,outside);
  }else{
   transitionTo(line,'Return to the Old Mill',canReturn);
  }
 }
 function choose(side,value,node){
  clearWrong();
  const move=battle.pick(side,value),focus=doc.activeElement===node?{side,value}:null;
  if(move.kind==='ignore')return;
  if(move.kind==='wrong'){
   wrong=move.attempt;status.textContent='Not a match. Try again.';
   errorTimer=root.setTimeout(()=>{wrong=[];render();},1100);
  }else if(move.kind==='select'){
   const select=battle.snapshot().selected;
   status.textContent=select?(side==='equation'?'Tap its answer.':'Tap its problem.'):'Match a problem to its answer.';
  }else{
   lastHit=root.performance.now();
   status.textContent='Matched! You land a strike.';
  }
  render(focus,move.kind==='strike');
  if(move.kind==='phase'){
   lastPhase=root.performance.now();
   status.textContent='The armor breaks. Gold seeps from the roots.';
   transitionTo('Break the roots’ grip. Match four more pairs.','Begin phase two',begin);
  }
  if(move.kind==='victory')victory();
 }
 doc.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!leaveConfirmation.open&&battle.snapshot().selected){battle.clear();clearWrong();status.textContent='Selection cleared. Match a problem and its answer.';render();}
 });
 function ready(image){return image.complete&&image.naturalWidth>0;}
 function shadow(x,y,width){ctx.fillStyle='#06070a84';ctx.beginPath();ctx.ellipse(x,y,width,width*.20,0,0,Math.PI*2);ctx.fill();}
 function actor(img,x,y,height,tilt=0,scale=1){
  if(!ready(img))return;
  const width=height*img.naturalWidth/img.naturalHeight;
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(scale,1);ctx.drawImage(img,-width/2,-height,width,height);ctx.restore();
 }
 function slash(x,y,size,rise,strong){
  ctx.save();ctx.translate(x,y);ctx.rotate(rise);
  ctx.strokeStyle=strong?'#ffe49be3':'#a7d0c8a2';ctx.lineWidth=strong?6:3;ctx.shadowColor=strong?'#e5a552':'#8ed5d2';ctx.shadowBlur=strong?18:9;
  ctx.beginPath();ctx.ellipse(0,0,size,size*.47,0,-.8,1.05);ctx.stroke();ctx.restore();
 }
 let last=0,staticFrame='';
 function frame(now){
  root.requestAnimationFrame(frame);
  if(doc.hidden||now-last<30)return;
  last=now;
  const r=canvas.getBoundingClientRect(),w=r.width,h=r.height;
  if(!w||!h)return;
  const d=Math.min(1.5,root.devicePixelRatio||1);
  const s=battle.snapshot(),active=s.ready,death=s.done;
  const impact=!calm?Math.max(0,1-(now-lastHit)/630):0,deflect=!calm?Math.max(0,1-(now-lastPhase)/540):0;
  // A still room needs one paint for each pose, newly decoded sprite or
  // viewport change. Keep the final clean frame after a strike fades out.
  const animated=(!calm&&active)||impact>0||deflect>0;
  const signature=animated?'':[w,h,d,active,death,calm,ready(art),ready(heroArt)].join('/');
  if(!animated&&signature===staticFrame)return;
  staticFrame=signature;
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const tick=active&&!calm?(now%2750)/2750:0;
  const heroLead=tick<.42?Math.sin(tick/.42*Math.PI):0,wardenLead=tick>.53?Math.sin((tick-.53)/.47*Math.PI):0;
  const ground=h*.82,heroH=Math.min(w*.38,h*.50),bossH=Math.min(w*.49,h*.66);
  const xHero=w*(.25+.105*heroLead-.042*wardenLead+.125*impact);
  const bossHalf=ready(art)?bossH*art.naturalWidth/art.naturalHeight*.5:bossH*.5;
  const xBoss=Math.min(w-bossHalf-12,w*(.70-.097*wardenLead+.044*heroLead+.067*impact));
  shadow(xHero,ground,heroH*.28);shadow(xBoss,ground,bossH*.27);
  actor(art,xBoss,ground,bossH,death?.17:wardenLead*-.045+impact*.10,death?.91:1);
  if(ready(heroArt)){
   const x=heroArt.naturalWidth/4,y=heroArt.naturalHeight/3,width=heroH*x/y,pose=active&&!calm?[1,0,1,2][Math.floor(now/165)%4]:1;
   ctx.save();ctx.translate(xHero,ground-heroLead*(calm?0:6));ctx.rotate(wardenLead*-.065+impact*.12);ctx.drawImage(heroArt,pose*x,y,x,y,-width/2,-heroH+heroH*bootInsets[pose],width,heroH);ctx.restore();
  }
  if(!calm&&active&&heroLead>.83)slash(w*.49,ground-heroH*.59,heroH*.24,-.64,false);
  if(!calm&&active&&wardenLead>.89)slash(w*.5,ground-bossH*.51,bossH*.22,2.1,false);
  if(impact>.24||deflect>.22)slash(w*.56,ground-heroH*.57,heroH*.33,-.45,true);
  canvas.dataset.motion=calm?'calm':active?'dueling':'idle';
 }
 root.requestAnimationFrame(frame);
})(window);
