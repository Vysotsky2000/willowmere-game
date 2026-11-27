/* Single lightweight room renderer used for the workshop rooms. */
(() => {
 'use strict';
 const S=window.WillowmereAlchemistSearch,C=window.WillowmereCampaign,P=window.WillowmereProfiles;
 const levels=window.WillowmereSearchRooms;
 const params=new URLSearchParams(location.search),room=params.get('room');
 const scene=Object.hasOwn(levels,room)?levels[room]:null;
 const annex=room==='glass';
 const glassNote={id:'glass-note',label:'Inspect the violet glass',title:'The night garden',text:'Beyond the violet panes, the river slips past. The seedlings turn toward your torch.'};
 const key=P.saveKey();
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){return {};}};
 function change(action){
  if(P.saveKey()!==key)return false;
  const s=read();if(!action(s))return false;
  try{localStorage.setItem(key,JSON.stringify(s));activeSave=s;return true;}catch(e){return false;}
 }
 let activeSave=read();
 addEventListener('storage',e=>{if(e.key===key)activeSave=read();});
 const entry=activeSave;
 if(!scene||!C.canEnter(entry,'alchemistWorkshop')||(!annex&&!S.roomOpen(entry,room))){location.replace('/alchemist-workshop/');return;}
 const $=id=>document.getElementById(id),canvas=$('scene'),g=canvas.getContext('2d',{alpha:false});
 const objective=$('objective'),dialog=$('puzzle'),go=$('go'),inspect=$('inspect'),down=$('next-level'),controls=$('mechanism');
 $('room-name').textContent=scene.name;
 $('return').textContent=room==='refuge'?'Back to cellar':'Back to workshop';
 const map=new Image(),atlas=new Image();
 atlas.src='/assets/hero-walk-painterly-v1.webp';
 const nav=window.WillowmereWorkshopMovement.create(scene.layout);
 const positionKey=key+':workshop:'+room;
 if(annex&&params.get('enter')==='1'){try{sessionStorage.removeItem(positionKey);}catch(e){} history.replaceState(null,'','?room=glass');}
 let saved=null;
 try{saved=JSON.parse(sessionStorage.getItem(positionKey)||'null');}catch(e){}
 const hero={...(saved&&[saved.x,saved.y].every(Number.isFinite)&&nav.walkable(saved.x,saved.y)?saved:scene.spawn),
  face:['north','south','east','west'].includes(saved?.face)?saved.face:'north'};
 const faceName=Object.freeze({north:'up',south:'down',east:'right',west:'left'});
 const K={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
 const keys=new Set(),camera={x:hero.x,y:hero.y};
 let roomReady=false,nowTask=null,target=null,nearest=null,picked=[],dials=[],fills=[],water=null;
 const foes=Object.fromEntries(S.roomTasks(room).filter(t=>t.kind==='battle').map(t=>{const im=new Image();im.src=t.art;return [t.id,im];}));
 let route=[],last=0,zoom=.78,pointer=null,backFocus=null;
 const pin=document.createElement('div');pin.className='search-pin';pin.hidden=true;$('pin-layer').append(pin);
 function clearMotion(){keys.clear();route=[];stick.reset();}
 const stick=window.WillowmereIndoorJoystick.attach($('joystick'),(x,y)=>{if(x||y)route=[];});
 function persist(){
  try{sessionStorage.setItem(positionKey,JSON.stringify({x:Math.round(hero.x),y:Math.round(hero.y),face:hero.face}));}catch(e){}
 }
 function leave(){
  persist();
  location.assign(room==='refuge'?'/alchemist-workshop/search.html?room=cellar':annex?'/alchemist-workshop/?return=glass':'/alchemist-workshop/');
 }
 $('return').onclick=leave;
 addEventListener('pagehide',persist);
 document.addEventListener('visibilitychange',()=>{clearMotion();if(document.hidden)persist();last=performance.now();});
 addEventListener('blur',clearMotion);
 function knock(){
  window.WillowmereBattleMusic?.effect?.((ctx,output)=>{
   const now=ctx.currentTime;
   for(const delay of [0,.16,.42]){
    const n=ctx.createOscillator(),v=ctx.createGain();n.type='triangle';n.frequency.setValueAtTime(112,now+delay);
    n.frequency.exponentialRampToValueAtTime(52,now+delay+.085);
    v.gain.setValueAtTime(.034,now+delay);v.gain.exponentialRampToValueAtTime(.0001,now+delay+.085);
    n.connect(v);v.connect(output);n.start(now+delay);n.stop(now+delay+.09);
   }
  });
 }
 function ringBell(){
  window.WillowmereBattleMusic?.effect?.((ctx,output)=>{
   const now=ctx.currentTime;
   [422,725,1036].forEach((hz,i)=>{
    const n=ctx.createOscillator(),v=ctx.createGain();n.type='sine';n.frequency.value=hz;
    v.gain.setValueAtTime(.0001,now);v.gain.linearRampToValueAtTime(.045/(i+1),now+.009);
    v.gain.exponentialRampToValueAtTime(.0001,now+.52-i*.07);
    n.connect(v);v.connect(output);n.start(now);n.stop(now+.55);
   });
  });
 }
 function locate(id){return scene.points.find(p=>p.id===id)||null;}
 function msg(text){if(objective.textContent!==text)objective.textContent=text;}
 function stateOfRoom(){
  if(annex)return {main:{...locate('glass-note'),data:glassNote},text:'A small garden under glass.'};
  const save=activeSave,q=S.status(save),cur=S.next(save,room);
  if(cur){
   const point=locate(cur.id);
   return {main:{...point,data:cur},text:cur.id==='rescued'?'Ring Ilya’s bell.':cur.id==='latch'?'Listen at the door.':cur.id==='lift'?'He ran. Follow him.':(cur.kind==='battle'?'Face the '+cur.label+'.':'Find the '+cur.label.toLowerCase()+'.')};
  }
  if(room==='cellar'&&S.roomOpen(save,'refuge')&&!q.rescued){
   return {main:{...locate('sluice'),data:{id:'down',label:'Enter hidden refuge'}},text:'Descend through the sluice door.'};
  }
  if(q.rescued)return {main:null,text:'The alchemist is safe.'};
  const other=room==='attic'?'cellar':'attic';
  return {main:{...scene.bottom,data:{id:'exit',label:'Return to workshop'}},text:'Clues found. Finish the '+other+' clues.'};
 }
 function ui(){
  const {main,text}=stateOfRoom();target=main;
  msg(text);
  const secondary=annex?{...scene.bottom,data:{id:'exit',label:'Return to workshop'}}:{...scene.rest,data:S.rest[room]};
  const available=[main,secondary].filter(Boolean);
  nearest=available.filter(t=>Math.hypot(t.x-hero.x,t.y-hero.y)<=112)
   .sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y))[0]||null;
  const nearGoal=nearest?.data===main?.data;
  go.hidden=!roomReady||!main||!!nearGoal;
  inspect.hidden=!roomReady||!nearest||nearest.data.id==='down';
  down.hidden=!roomReady||nearest?.data.id!=='down';
  if(!inspect.hidden&&inspect.textContent!==nearest.data.label)inspect.textContent=nearest.data.label;
  if(main){
   const x=(main.x-camera.x)*zoom+innerWidth/2,y=(main.y-camera.y)*zoom+innerHeight/2;
   pin.hidden=x<40||x>innerWidth-40||y<120||y>innerHeight-130||dialog.open;
   if(!pin.hidden){pin.style.left=x+'px';pin.style.top=y+'px';pin.textContent=main.data.label;}
  }else pin.hidden=true;
 }
 go.onclick=()=>{if(roomReady&&target&&!dialog.open)route=nav.findPath(hero,target,true)||[];};
 inspect.onclick=()=>interact(nearest);
 down.onclick=()=>{if(nearest?.data.id==='down'&&S.roomOpen(read(),'refuge')){persist();location.assign('/alchemist-workshop/search.html?room=refuge');}};
 function button(label,act,extra=''){
  const el=document.createElement('button');el.type='button';el.textContent=label;el.className=extra;
  if(act)el.addEventListener('click',act);
  return el;
 }
 function div(cls,content){
  const el=document.createElement('div');el.className=cls;if(content!==undefined)el.textContent=content;return el;
 }
 function feedback(s){$('feedback').textContent=s;}
 function setOpen(task){
  feedback('');nowTask=task;clearMotion();backFocus=document.activeElement;
  $('title').textContent=task.title;$('instruction').textContent=task.instruction||task.text||'';
  dialog.showModal();redraw();
 }
 function reset(){
  picked=[];water=null;
  dials=nowTask.kind==='drums'?nowTask.options.map(()=>0):[0];
  fills=nowTask.kind==='pour'?nowTask.answer.map(()=>null):[];
 }
 function choose(i,max,order){
  if(picked.includes(i)){
   const where=picked.indexOf(i);
   picked.splice(where,order?picked.length-where:1);
  }else if(picked.length<max)picked.push(i);
  feedback('');redraw('o'+i);
 }
 function palette(options,onTap,pressed,opts={}){
  const els=div('board');
  options.forEach((v,i)=>{
   const b=button(v+(opts.unit||''),()=>onTap(i));
   b.dataset.slot='o'+i;
   b.setAttribute('aria-pressed',String(pressed.includes(i)));
   if(opts.ordered&&pressed.includes(i))b.dataset.pick=String(pressed.indexOf(i)+1);
   els.append(b);
  });
  return els;
 }
 function dial(values,n){
  const row=div('dial-row'),turn=delta=>{
   dials[n]=(dials[n]+delta+values.length)%values.length;
   feedback('');redraw('d'+n+delta);
  };
  const left=button('‹',()=>turn(-1)),right=button('›',()=>turn(1));
  left.setAttribute('aria-label','Previous value for dial '+(n+1));left.dataset.slot='d'+n+'-1';
  right.setAttribute('aria-label','Next value for dial '+(n+1));right.dataset.slot='d'+n+'1';
  row.append(left,div('dial-face',String(values[dials[n]])),right);
  const direct=palette(values,i=>{dials[n]=i;feedback('');redraw('v'+n+'-'+i);},[dials[n]]);
  Array.from(direct.children).forEach((el,i)=>{el.dataset.slot='v'+n+'-'+i;el.setAttribute('aria-label','Dial '+(n+1)+': '+values[i]);});
  return [row,direct];
 }
 function redraw(focus){
  const t=nowTask;
  controls.replaceChildren();
  if(t.id==='lift'){
   const chain=div('chain-attack');chain.setAttribute('aria-hidden','true');
   for(let i=0;i<8;i++){const link=div('chain-link');link.style.setProperty('--i',i);chain.append(link);}
   controls.append(chain);
  }
  const submit=$('submit'),clear=$('reset');
  submit.textContent='Set';clear.hidden=false;submit.hidden=false;
  if(t.id==='rescued'||t.text||t.success){
   const rescued=t.id==='rescued';
   if(rescued){
    const img=new Image();img.src='/assets/portrait-alchemist-quest-v1.webp';img.alt='The alchemist';img.className='pose';controls.append(img);
   }
   controls.hidden=!rescued;clear.hidden=true;submit.textContent=rescued?'Help him out':'Continue exploring';return;
  }
  controls.hidden=false;
  if(t.kind==='battle'){
   const [line,values]=t.rounds[picked.length],img=foes[t.id].cloneNode();img.alt='';img.className=t.alchemist?'foe disguised':'foe';
   if(t.alchemist){
    const stage=div('vial-attack'),vial=div('thrown-vial');vial.setAttribute('aria-hidden','true');
    stage.append(img,vial);controls.append(stage);
   }else controls.append(img);
   controls.append(div('sub',(t.alchemist?'Vial ':'Ward ')+(picked.length+1)+' / '+t.rounds.length),div('readout',line));
   controls.append(palette(values,i=>{
    if(i!==t.answer[picked.length]){
     feedback((t.alchemist?'Another vial comes flying. ':'The '+t.title+' pushes back. ')+t.hint);
     const vial=controls.querySelector('.thrown-vial');
     if(vial){const replacement=vial.cloneNode();vial.replaceWith(replacement);}
     return;
    }
    picked.push(i);
    if(picked.length===t.rounds.length){finish(t,picked);return;}
    feedback('Good hit!');redraw();
   },[]));
   clear.hidden=true;submit.hidden=true;
  }else if(t.kind==='pick'||t.kind==='order'||t.kind==='echo'||t.kind==='signed'){
   const count=t.answer.length;
   const pads=Array.from({length:count},(_,i)=>picked[i]===undefined?'□':t.options[picked[i]]);
   let line=pads.join(t.kind==='pick'?' + ':' → ');
   if(t.kind==='signed')line=t.stash+' + '+pads[0]+' − '+pads[1]+' − '+pads[2]+' = '+t.target;
   if(t.kind==='pick')line+=' = '+t.target;
   if(t.kind==='echo')line=t.start.join(' · ')+' · '+pads.join(' · ');
   controls.append(div('readout',line),palette(t.options,i=>choose(i,count,t.kind!=='pick'),picked,{ordered:t.kind!=='pick'}));
  }else if(t.kind==='dial'){
   controls.append(div('readout',t.formula),...dial(t.options,0));
  }else if(t.kind==='drums'){
   t.formulas.forEach((f,i)=>controls.append(div('readout pair',f),...dial(t.options[i],i)));
  }else if(t.kind==='pour'){
   controls.append(div('readout',t.total+' L'));
   controls.append(palette(t.options,i=>{water=i;feedback('Tap a pipe to pour.');redraw('o'+i);},water===null?[]:[water],{unit:' L'}));
   const pipes=div('pipe-row');
   fills.forEach((f,i)=>{
    const b=button(f===null?'Pipe '+(i+1):t.options[f]+' L',()=>{
     if(water===null){feedback('Pick an amount first.');return;}
     fills[i]=water;feedback('');redraw('p'+i);
    });
    b.setAttribute('aria-label','Pipe '+(i+1)+(f===null?' empty':': '+t.options[f]+' litres'));
    b.setAttribute('aria-pressed',String(f!==null));b.dataset.slot='p'+i;pipes.append(b);
   });
   controls.append(pipes);
  }
  if(focus)Array.from(controls.querySelectorAll('[data-slot]')).find(b=>b.dataset.slot===focus)?.focus({preventScroll:true});
 }
 function interact(point){
  if(!roomReady||!point||dialog.open)return;
  const t=point.data;
  if(t.id==='exit'){leave();return;}
  if(t.id==='down'){down.click();return;}
  if(t.id==='rescued'){
   ringBell();setOpen({...t,title:'The alchemist',text:'Ilya’s bell rings. “You’re here to help. I thought the roots sent you.”'});return;
  }
  if(t.text){setOpen(t);return;}
  if(t.id==='latch')knock();
  nowTask=t;reset();feedback('');setOpen(t);
 }
 $('reset').onclick=()=>{reset();feedback('');redraw();};
 function finish(t,values){
  if(!change(s=>S.solve(s,room,t.id,values))){if(t.kind==='battle'){picked.pop();redraw();}feedback('Progress could not be saved. Try again.');return;}
  nowTask={title:t.alchemist?(t.id==='latch'?'He runs':'He runs again'):t.kind==='battle'?'The '+t.title+' flees':'Clue found',success:true,
   text:t.id==='latch'?'He runs behind his workbench. Follow him.':t.id==='lift'?'He slips away. Try Ilya’s bell.':S.next(read(),room)?'Follow the next marker.':room==='attic'?'He marked a room behind the basement wall.':room==='cellar'?'The cellar search is complete.':'Open the refuge ahead.'};
  $('title').textContent=nowTask.title;$('instruction').textContent=nowTask.text;
  feedback('');redraw();$('submit').focus({preventScroll:true});
 }
 $('submit').onclick=()=>{
  if(!nowTask)return;
  if(nowTask.id==='rescued'){
   const success=change(S.rescue);
   if(success){nowTask={title:'The alchemist is safe',success:true,text:'“Thank you. I can get back to the workshop now.”'};$('title').textContent=nowTask.title;$('instruction').textContent=nowTask.text;feedback('Search completed.');redraw();}
   else feedback('Progress could not be saved. Try again.');
   return;
  }
  if(nowTask.text||nowTask.success){dialog.close();return;}
  const t=nowTask, values=t.kind==='pour'?fills:['dial','drums'].includes(t.kind)?dials:picked;
  if(values.length!==t.answer.length||values.some(x=>x===null)){feedback('Finish setting each piece first.');return;}
  if(!S.isCorrect(t,values)){feedback(t.hint);return;}
  finish(t,values);
 };
 $('close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{nowTask=null;feedback('');backFocus?.focus?.({preventScroll:true});ui();});
 addEventListener('keydown',e=>{
  if(dialog.open)return;
  if(K[e.key]){e.preventDefault();route=[];keys.add(e.key);}
  if(e.key==='Enter'&&document.activeElement===canvas&&nearest){e.preventDefault();interact(nearest);}
 });
 addEventListener('keyup',e=>keys.delete(e.key));
 canvas.addEventListener('pointerdown',e=>{if(!dialog.open&&roomReady)pointer={x:e.clientX,y:e.clientY,id:e.pointerId};});
 canvas.addEventListener('pointerup',e=>{
  if(!pointer||pointer.id!==e.pointerId)return;const start=pointer;pointer=null;
  if(dialog.open||Math.hypot(start.x-e.clientX,start.y-e.clientY)>14)return;
  const x=camera.x+(e.clientX-innerWidth/2)/zoom,y=camera.y+(e.clientY-innerHeight/2)/zoom;
  route=nav.findPath(hero,{x,y})||[];
 });
 canvas.addEventListener('pointercancel',()=>{pointer=null;});
 function frame(time){
  requestAnimationFrame(frame);
  if(P.saveKey()!==key){location.replace('/alchemist-workshop/');return;}
  if(!roomReady||document.hidden)return;
  const dt=Math.min(.055,(time-(last||time))/1000);last=time;
  if(!dialog.open){
   let dx=stick.x,dy=stick.y;for(const k of keys){dx+=K[k][0];dy+=K[k][1];}
   let length=Math.hypot(dx,dy),stride=0;
   if(length)stride=224*dt*Math.min(length,1);
   else if(route.length){
    dx=route[0].x-hero.x;dy=route[0].y-hero.y;length=Math.hypot(dx,dy);
    if(length<.2)route.shift();else stride=Math.min(length,238*dt);
   }
   if(stride){
    if(!nav.move(hero,dx/length*stride,dy/length*stride))route=[];
    hero.face=Math.abs(dx)>Math.abs(dy)?(dx<0?'west':'east'):(dy<0?'north':'south');
   }
  }
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,1.5);
  zoom=w<600?Math.max(.42,Math.min(.70,w/650,h/1400)):Math.max(.63,Math.min(1.02,h/1390));
  if(annex)zoom=w<600?Math.max(.38,Math.min(.59,w/840)):zoom;
  const hx=Math.min(nav.W/2,w/(2*zoom)),hy=Math.min(nav.H/2,h/(2*zoom));
  camera.x=Math.max(hx,Math.min(nav.W-hx,camera.x+(hero.x-camera.x)*Math.min(1,dt*9)));
  camera.y=Math.max(hy,Math.min(nav.H-hy,camera.y+(hero.y-camera.y)*Math.min(1,dt*9)));
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=annex?'#050506':'#101618';g.fillRect(0,0,w,h);
  g.translate(w/2,h/2);g.scale(zoom,zoom);g.translate(-camera.x,-camera.y);
  g.drawImage(map,0,0,nav.W,nav.H);
  function creature(behind){
   const task=S.next(activeSave,room),im=foes[task?.id],point=task?locate(task.id):null;
   if(task?.alchemist||!point||!im?.complete||!im.naturalWidth||!im.naturalHeight||(point.y<=hero.y)!==behind)return;
   const tall=task.id==='moth'?166:211,wide=im.naturalWidth/im.naturalHeight*tall;
   const airborne=task.id==='moth';
   const lift=airborne?Math.sin(time*.0026)*9:tall*.021;
   if(!airborne)window.WillowmereAppearance?.floorContact?.(g,point.x,point.y,wide*.28,.19,.26);
   g.drawImage(im,point.x-wide/2,point.y-tall+lift,wide,tall);
  }
  creature(true);
  const face=faceName[hero.face],appearance=window.WillowmereAppearance;
  const phase=appearance?.walkFrame?.(hero,236)??(route.length||keys.size||stick.x||stick.y?[1,0,1,2][Math.floor(time/160)%4]:1);
  const row=face==='up'?2:face==='down'?0:1;
  appearance?.draw(g,{x:hero.x,y:hero.y,face,row,frame:phase,height:236,fallback:atlas,grounded:true});
  creature(false);
  window.WillowmereWorkshopTorch?.draw(g,hero,{width:nav.W,roomHeight:nav.H,height:236,row,frame:phase,face,now:time});
  canvas.dataset.hero=Math.round(hero.x)+','+Math.round(hero.y);
  // The player position changes continuously, but progress only when a puzzle
  // succeeds. Keep the objective in sync without reflowing DOM every frame.
  if(!dialog.open)ui();
 }
 map.onload=()=>{roomReady=true;requestAnimationFrame(frame);};
 map.onerror=()=>{msg('This room did not load. Go back and try again.');};
 msg('Lighting the room…');
 if(annex)window.WillowmereSceneRaster.load(map,scene.art,{cacheArtwork:true});
 else map.src=scene.art;
 const music=window.WillowmereBattleMusic;
 if(music?.scene)music.scene('alchemist-workshop');
})();
