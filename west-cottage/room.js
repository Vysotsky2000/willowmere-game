(()=>{'use strict';
 const M=window.WillowmereWestCottage, key=window.WillowmereProfiles.saveKey(), $=s=>document.querySelector(s);
 function read(){try{return JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{return {};}}
 function write(s){try{localStorage.setItem(key,JSON.stringify(s));return true;}catch{notify('Progress could not save. Try again.');return false;}}
 const leave=()=>location.assign('/village-2d/');
 if(!M.canEnter(read())){location.replace('/village-2d/');return;}
 const canvas=$('#scene'),g=canvas.getContext('2d',{alpha:false}), tip=$('#tip'), action=$('#action'),dialog=$('#dialog'),vision=$('#vision'),form=$('#question'),answer=$('#answer');
 const hero={...M.SPAWN},camera={x:hero.x,y:hero.y}, keys=new Set(),stick=window.WillowmereIndoorJoystick.attach($('#stick'));
 const atlas=new Image();atlas.src='/assets/hero-walk-painterly-v1.webp';
 const map=new Image(),nell=new Image(),mother=new Image();nell.src='./nell-sprite.svg?v=1';mother.src='./nells-mother-sprite.svg?v=1';
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const W=M.W,H=M.H,height=290,supper=window.WillowmereSupper,serve=$('#serve-nell'),talk=$('#nell-story');
 let nellCanReceive=!!supper?.canDeliver(read(),'nell');
 const base=document.createElement('canvas');base.width=W;base.height=H;
 let ready=false,layers=[],route=[],act=null,objective=0,dawnAt=-Infinity,prev=performance.now(),timer=0,dialogReturn=null,ending=false;
 const boyKeys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
 const clear=()=>{route=[];keys.clear();stick.reset();};
 function showObjective(){
  clearTimeout(timer);
  tip.textContent=['Look for the flower beside the bed.','Count the embers in the hearth on the right.',
   'Set the candle beside the bed.','Watch the window on the back wall.','Dawn letter saved · Pack → Finds → Letters.'][objective];
 }
 function notify(msg,ms=5000){clearTimeout(timer);tip.textContent=msg;timer=setTimeout(showObjective,ms);}
 function persistOutcome(id,input){
  const result=M.step(read(),id,input);if(result.status!=='ok')return result.status;
  if(!write(result.save))return 'blocked';
  objective=M.stage(result.save);showObjective();return 'ok';
 }
 function button(label,onClick,primary=false){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=onClick;if(primary)b.className='primary';return b;
 }
 function finishDialog(){if(dialog.open)dialog.close();form.hidden=true;act=null;}
 function panel(heading,line,buttons,challenge=null,showVision=false){
  clear();act=challenge;form.hidden=!act;answer.value='';$('#feedback').textContent='';
  $('#heading').textContent=heading;$('#words').textContent=line;
  window.WillowmereStoryLanguage?.bind($('#story-language'),[$('#heading'),$('#words')]);
  vision.hidden=!showVision;vision.replaceChildren();
  if(showVision){const art=document.createElement('img');art.className='dawn-story';art.width=720;art.height=294;
   art.alt='The old flower remembers: the sun rose, then a dark door came down and blocked its light.';
   art.src='./last-morning.svg?v=1';vision.replaceChildren(art);}
  $('#buttons').replaceChildren(...buttons.map(([label,callback,primary])=>button(label,callback,primary)));
  if(!dialog.open){dialogReturn=document.activeElement;dialog.showModal();}
  requestAnimationFrame(()=>{if(dialog.open)(form.hidden?$('#buttons').firstElementChild:answer)?.focus();});
 }
 dialog.addEventListener('close',()=>{form.hidden=true;act=null;dialogReturn?.focus?.();});
 form.addEventListener('submit',event=>{
  event.preventDefault();if(!act)return;
  const task=act,result=persistOutcome(task.id,answer.value);
  if(result==='retry'){$('#feedback').textContent='Not quite. Count again.';answer.select();return;}
  if(result!=='ok')return;
  panel(task.heading,task.after,[['Continue',finishDialog,true]]);
 });
 function begin(){
  if(!ready||uiBlocked())return;
  const at=objective,task=M.stages[at];
  if(!task||Math.hypot(hero.x-task.x,hero.y-task.y)>120)return;
  if(task.id==='flower'){
   if(persistOutcome(task.id)!=='ok')return;
   panel(task.heading,task.line,[['Try the hearth',finishDialog,true]]);
  }else if(task.answer!==undefined)panel(task.heading,task.line,[['Step back',finishDialog]],task);
  else{
   if(persistOutcome(task.id)!=='ok')return;
   clear();ending=true;dawnAt=performance.now();notify('The window turns gold…',1700);
   setTimeout(()=>{ending=false;showMorning(true);},1150);
  }
 }
 function showMorning(first=false){const task=M.stages[3];
  panel(task.heading,task.line,[[first?'Keep the letter':'Close',()=>{finishDialog();if(first)showObjective();},true],['Read the letter',readLetter]],null,true);
 }
 function readLetter(){panel(M.letter.title,M.letter.text,[['Close',finishDialog,true]]);}
 $('#leave').onclick=leave;
 action.onclick=()=>{if(!uiBlocked())objective===4?showMorning():begin();};
 // Touch browsers can deliver pointerup without synthesizing a click just
 // after leaving the candle form and walking to the window.
 let dawnTouch=null;
 action.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'&&event.isPrimary&&objective===3){
   dawnTouch={id:event.pointerId,x:event.clientX,y:event.clientY};
  }
 });
 action.addEventListener('pointercancel',event=>{
  if(dawnTouch?.id===event.pointerId)dawnTouch=null;
 });
 action.addEventListener('pointerup',event=>{
  if(dawnTouch?.id!==event.pointerId)return;
  const {x,y}=dawnTouch;dawnTouch=null;
  const box=action.getBoundingClientRect();
  if(objective!==3||action.hidden||Math.hypot(event.clientX-x,event.clientY-y)>9||
    event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)return;
  begin();
 });
 serve.onclick=()=>{
  if(!ready||uiBlocked()||!supper?.canDeliver(read(),'nell')||Math.hypot(hero.x-426,hero.y-550)>155)return;
  supper.quiz({id:'deliver',destination:'nell',read,
   write:s=>{const ok=write(s);if(ok)nellCanReceive=!!supper.canDeliver(s,'nell');return ok;},
   getKey:()=>window.WillowmereProfiles.saveKey(),back:finishDialog,
   open:(heading,line,choices)=>panel(heading,line,choices.map(c=>[c.label,c.act??finishDialog,c.primary]))});
 };
 let firewoodFinished=M.firewoodDone(read());
 const nearNell=()=>Math.hypot(hero.x-426,hero.y-550)<=155;
 const firewoodArt=[
  ['wood-basket','An almost empty basket with one short log.'],
  ['wood-note','A paper note beside a single flower, separate from the flower by the bed.'],
  ['wood-bundle','A bundle of firewood tied with twine.']
 ];
 function firewoodPanel(heading,line,beat,choices){
  const sister=window.WillowmereSisterTalk;
  const questions=sister?.optionalEligible(read())?[[sister.label,()=>sister.ask({id:'nell',read,close:finishDialog,back:()=>talk.onclick()})]]:[];
  panel(heading,line,[...choices,...questions]);
  const [picture,alt]=firewoodArt[beat],scene=document.createElement('div');
  scene.className='wood-story';scene.setAttribute('data-beat',String(beat));
  const girl=document.createElement('img');
  girl.alt='';girl.src='./nell-sprite.svg?v=1';
  const prop=document.createElement('img');
  prop.className='wood-prop';prop.alt=alt;prop.src='./'+picture+'.svg?v=1';
  scene.replaceChildren(girl,prop);vision.replaceChildren(scene);vision.hidden=false;
 }
 function firewoodEnd(){
  firewoodPanel('Putting it right','Garrick brought wood. I’ll work at his stall to repay him.',2,[['Close',finishDialog,true]]);
 }
 function firewoodPromise(){
  const result=M.finishFirewood(read());
  if(result.status==='locked')return;
  if(result.status==='ok'&&!write(result.save)){
   firewoodPanel('Try again','The story couldn’t save.',1,[['Try again',firewoodPromise,true],['Come back later',finishDialog]]);
   return;
  }
  firewoodFinished=true;
  firewoodEnd();
 }
 function firewoodConfession(){
  firewoodPanel('Nell tells Garrick','I sold your market flower to buy wood. I should have asked.',1,
   [['Listen to Garrick',firewoodPromise,true],['Come back later',finishDialog]]);
 }
 talk.onclick=()=>{
  if(!ready||uiBlocked()||!nearNell())return;
  if(firewoodFinished){firewoodEnd();return;}
  firewoodPanel('Nell’s firewood','I need to tell Garrick what I did.',0,
   [['Go with Nell',firewoodConfession,true],['Come back later',finishDialog]]);
 };
 const uiBlocked=()=>ending||dialog.open||!!$('.wmi-veil:not([hidden]),.sister-talk[open],.wm-check-overlay');
 document.addEventListener('click',e=>{if(e.target?.closest('.wmi-open'))clear();});
 addEventListener('keydown',e=>{
  if(uiBlocked()||!boyKeys[e.key]||e.target?.closest?.('input,button,.wm-joystick'))return;
  keys.add(e.key);e.preventDefault();route=[];
 });
 addEventListener('keyup',e=>keys.delete(e.key));
 addEventListener('blur',clear);
 function zoom(){return innerWidth<600?.84:Math.max(.65,Math.min(1.05,innerHeight/1440));}
 canvas.addEventListener('pointerup',e=>{
  if(!ready||uiBlocked())return;
  const z=zoom(),r=canvas.getBoundingClientRect(); const target={x:camera.x+(e.clientX-r.left-r.width/2)/z,y:camera.y+(e.clientY-r.top-r.height/2)/z};
  route=M.findPath(hero,target)||[];
 });
 function shadow(ctx){
  if(objective>=3)return;
  ctx.save();ctx.fillStyle='#221b2db5';ctx.translate(317,276);ctx.rotate(-.96);ctx.fillRect(-1,-26,2,26);
  for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(Math.sin(i*1.53)*4,-25+Math.cos(i*1.53)*4,3.1,1.4,i,0,Math.PI*2);ctx.fill();}
  ctx.restore();
 }
 function gold(ctx,alpha){
  if(alpha<=0)return;
  ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation='screen';
  const light=ctx.createRadialGradient(502,186,13,502,186,118);light.addColorStop(0,'#ffc875e6');light.addColorStop(.53,'#e89143b3');light.addColorStop(1,'#bc662800');
  ctx.fillStyle=light;ctx.fillRect(384,68,236,236);ctx.restore();
  ctx.save();ctx.globalAlpha=alpha*.54;ctx.fillStyle='#ffc975';ctx.beginPath();ctx.moveTo(441,111);ctx.lineTo(559,119);ctx.lineTo(560,246);ctx.lineTo(444,248);ctx.closePath();ctx.clip();ctx.globalCompositeOperation='screen';ctx.fillRect(438,110,122,139);ctx.restore();
 }
 function standing(ctx){
  if(!nell.complete||!nell.naturalWidth)return;
  ctx.save();ctx.fillStyle='#17100c6b';ctx.beginPath();ctx.ellipse(426,548,33,10,0,0,Math.PI*2);ctx.fill();
  const nh=237,nw=nh*nell.naturalWidth/nell.naturalHeight;ctx.drawImage(nell,426-nw/2,555-nh,nw,nh);ctx.restore();
 }
 function bake(){
  const b=base.getContext('2d');b.clearRect(0,0,W,H);b.drawImage(map,0,0,W,H);
  if(mother.complete&&mother.naturalWidth)b.drawImage(mother,114,300,116,123);
  layers=M.layers(base);
 }
 function frame(now){
  const dt=Math.min(.065,Math.max(0,(now-prev)/1000));prev=now;
  if(!ready){requestAnimationFrame(frame);return;}
  let moving=false;
  if(!uiBlocked()){
   let speed=245*dt;let dx=stick.x,dy=stick.y;for(const k of keys){dx+=boyKeys[k][0];dy+=boyKeys[k][1];}
   if(dx||dy)route=[];else if(route.length){const p=route[0],vx=p.x-hero.x,vy=p.y-hero.y;if(Math.hypot(vx,vy)<8)route.shift();else {dx=vx;dy=vy;speed=Math.min(speed,Math.hypot(vx,vy));}}
   if(dx||dy){const scale=speed/Math.max(1,Math.hypot(dx,dy)),before={x:hero.x,y:hero.y};M.advance(hero,dx*scale,dy*scale);
    moving=Math.hypot(hero.x-before.x,hero.y-before.y)>.2;
    if(moving)hero.face=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';}
   if(hero.y>=1478&&hero.x>370&&hero.x<650){leave();return;}
  }
  const task=M.stages[objective],show=task&&Math.hypot(hero.x-task.x,hero.y-task.y)<=120;
  action.hidden=uiBlocked()||(!show&&objective!==4);
  serve.hidden=uiBlocked()||!nellCanReceive||!nearNell();
  talk.hidden=uiBlocked()||!nearNell();
  const label=objective===4?'See the sunrise again':task?.label;if(action.textContent!==label)action.textContent=label;
  const w=innerWidth,h=innerHeight,z=zoom(),dpr=Math.min(devicePixelRatio||1,1.6);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const clamp=(p,k,x)=>k>=x/2?x/2:Math.min(x-k,Math.max(k,p));
  camera.x+=(clamp(hero.x,w/(2*z),W)-camera.x)*Math.min(1,dt*9);
  camera.y+=(clamp(hero.y,h/(2*z),H)-camera.y)*Math.min(1,dt*9);
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#0a1014';g.fillRect(0,0,w,h);g.translate(w/2-camera.x*z,h/2-camera.y*z);g.scale(z,z);
  g.drawImage(base,0,0);shadow(g);
  const elapsed=now-dawnAt;gold(g,elapsed>=0&&elapsed<5200?(reduced()?.40:.82*Math.min(1,elapsed/680,(5200-elapsed)/1750)):0);
  if(hero.y>=548)standing(g);
  const row=hero.face==='up'?2:hero.face==='down'?0:1,phase=window.WillowmereAppearance.walkFrame(hero,height);
  window.WillowmereAppearance.draw(g,{...hero,row,frame:phase,height,fallback:atlas,grounded:true});
  if(hero.y<548)standing(g);
  M.foreground(g,layers,hero,height);
  requestAnimationFrame(frame);
 }
 objective=M.stage(read());
 map.onload=()=>{bake();ready=true;showObjective();};
 mother.onload=()=>{if(ready)bake();};
 map.onerror=()=>{tip.hidden=false;tip.textContent='The cottage painting could not load. Refresh to retry.';};
 window.WillowmereSceneRaster.load(map,'./scene-raster.json?v=1');
 requestAnimationFrame(frame);
})();
