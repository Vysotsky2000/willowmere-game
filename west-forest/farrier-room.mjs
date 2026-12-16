import {clearLine,distance} from './movement.mjs?v=return-apron1';
import {sizes,gauge,trackNote,nextLead} from './farrier-story.mjs?v=bracken-shoe1';
import {paintWorkshop,paintGauge,paintShoe,fitShoe,benchSound,
  framing,roomFloor,smith,mare,anvil} from './farrier-paint.mjs?v=shoe1';

const approach = {x:170,y:427};
const turns = [[102,314],[180,297],[180,367],[177,401],[368,394],[84,380],
  [367,311],[110,447],[39,453],[45,367],[208,466],[113,333]].map(([x,y])=>({x,y}));
const clamp = t=>Math.min(1,Math.max(0,t));
const smooth = t=>t*t*(3-2*t);

// A small visibility graph for the walkable flagstones. The barrel,
// hearth and anvil block feet independently of the transparent paint.
export function workshopPath(start,goal) {
  if(!roomFloor(goal.x,goal.y))return [];
  const seen=new Set([start]), queue=[[start]];
  for (const path of queue) {
    const here=path.at(-1);
    if(clearLine(here,goal,roomFloor))return [...path.slice(1),goal];
    for(const corner of turns) {
      if(seen.has(corner)||!clearLine(here,corner,roomFloor))continue;
      seen.add(corner);
      queue.push([...path,corner]);
    }
  }
  return [];
}

export function openWorkshop({images,shoe,quest,lessonReady,save,exit}) {
  const root=document.createElement('section');
  root.className='farrier';
  root.setAttribute('aria-label','Farrier’s cottage');
  root.innerHTML='<button type="button" class="farrier-out" data-do="exit">Back outside</button>'+
    '<p class="farrier-voice" role="status" hidden></p>'+
    '<div class="farrier-hud"></div>'+
    '<canvas class="moving-shoe" width="240" height="240" hidden aria-hidden="true"></canvas>';
  document.querySelector('main').append(root);
  document.body.classList.add('in-workshop');
  const hud=root.querySelector('.farrier-hud'),voice=root.querySelector('.farrier-voice');
  const moving=root.querySelector('.moving-shoe');
  const width=shoe?.width || sizes[Math.floor(Math.random()*sizes.length)];
  const brackenWaiting=quest.started && quest.home.length===3 && !quest.trained && !lessonReady;
  const memory=quest.home.includes('ripple')||quest.following.includes('ripple');
  const player={x:197,y:522,face:'up',frame:1};
  // Once the shoe is secure Ripple can rejoin her established pool route.
  // On a later visit the bed stays empty, even when she is still missing.
  const state={player,pose:0,handling:false,relaxed:false,sheltered:!shoe?.fitted};
  let path=workshopPath(player,approach),phase='',elapsed=0;
  let answer,tool,feedback,pending,measured=!!shoe,finished=!!shoe?.fitted;
  const misses = new Set();
  const button=(action,text)=>'<button type="button" class="primary" data-do="'+action+'">'+text+'</button>';
  const focus=()=>hud.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  function stage(id) {
    phase=id;
    elapsed=0;
    root.dataset.stage=id;
  }
  function speak(text) {
    voice.hidden=!text;
    voice.textContent=text;
    if(text)voice.setAttribute('aria-label','Farrier. '+text);
  }
  function welcome() {
    stage('welcome');
    speak(memory?'I took Ripple in that night.':'Ripple was scared. I took her in.');
    hud.innerHTML='<p class="smith-title">The retired farrier</p><p>'+
      (memory?'The farrier remembers the night the horses fled.':'Ripple has a loose shoe.')+
      '</p>'+button('bench','Look at the loose shoe');
    focus();
  }
  function bench() {
    stage(measured?'choose':'measure');
    state.pose=1;
    state.handling=true;
    speak(measured?'Which shoe fits?':'Measure her hoof.');
    hud.innerHTML='<button type="button" class="farrier-gauge" data-do="measure" aria-label="Close the gauge">'+
      '<canvas width="640" height="320" aria-hidden="true"></canvas></button>'+
      '<p class="shoe-hint" role="status">Tap the brass gauge.</p><div class="shoe-rack"></div>';
    tool=hud.querySelector('.farrier-gauge');
    feedback=hud.querySelector('.shoe-hint');
    paintGauge(tool.firstChild,images.kit,width,measured?1:0,measured);
    rack();
    if(measured)choices();
    else focus();
  }
  function choices() {
    stage('choose');
    const {left,right}=gauge(width);
    tool.disabled=true;
    tool.setAttribute('aria-label',left+' plus '+right+' centimetres');
    speak('Which shoe fits?');
    feedback.textContent='Add the two readings.';
    for (const item of hud.querySelectorAll('[data-size]')) item.disabled=false;
    focus();
  }
  // Set all three shoes on the bench from the start. Closing the jaws
  // must not move the gauge out from under the player's finger.
  function rack() {
    const row=hud.querySelector('.shoe-rack');
    row.innerHTML=sizes.map(n=>'<button type="button" disabled data-size="'+n+'" aria-label="'+n+' cm shoe">'+
      '<canvas width="192" height="152" aria-hidden="true"></canvas>'+n+' cm</button>').join('');
    for (const el of row.children)paintShoe(el.firstChild,images.kit,Number(el.dataset.size));
  }
  function fit(value) {
    if(phase!=='choose'||!sizes.includes(value)||misses.has(value))return;
    stage('trying');
    answer=value;
    fitShoe(moving,images.kit,answer);
    for(const el of hud.querySelectorAll('[data-size]')) {
      el.disabled=true;
      el.classList.toggle('lifted',Number(el.dataset.size)===answer);
    }
    feedback.textContent='Checking the fit…';
  }
  function compare() {
    if(answer===width) {
      // Commit at contact so exiting during the final chime cannot lose the fit.
      if (!persist('fit')) return;
      stage('seat');
      feedback.textContent='A perfect fit!';
      speak('Easy, Ripple. All done.');
      benchSound('fit');
      return;
    }
    stage('miss');
    feedback.textContent=answer>width?'Too wide. Try a smaller shoe.':'Too narrow. Try a wider shoe.';
    benchSound('miss');
    misses.add(answer);
  }
  function resetRack() {
    moving.hidden=true;
    stage('choose');
    for (const el of hud.querySelectorAll('[data-size]')) {
      el.classList.remove('lifted');
      el.disabled=misses.has(Number(el.dataset.size));
      el.classList.toggle('missed',el.disabled);
    }
    focus();
  }
  function persist(action) {
    if(!save(action,width)) {
      moving.hidden=true;
      pending=action;
      stage('error');
      speak('Shall we try again?');
      hud.innerHTML='<p role="alert">Couldn’t save your work.</p>'+button('retry','Try saving again');
      focus();
      return;
    }
    if(action==='measure') {
      measured=true;
      if(phase==='error')bench();
      else choices();
      return;
    }
    finished=true;
    if(action==='bracken')brackenDone();
    else if(phase==='error')rest();
    return true;
  }
  function offerBracken() {
    stage('bracken');
    speak('Bracken needs new shoes before you ride.');
    hud.innerHTML='<p class="smith-title">The retired farrier</p><p>The farrier leads Bracken to the hitching post.</p>'+
      button('bracken','Shoe Bracken');
    focus();
  }
  function brackenDone() {
    stage('bracken-done');
    speak('There. Now Bracken’s ready for your first ride.');
    hud.innerHTML='<p class="smith-title">Bracken’s shoes are fitted.</p><p>Start your lesson at West Stable.</p>'+
      button('exit','Back outside');
    benchSound('fit');
    focus();
  }
  function rest() {
    moving.hidden=true;
    state.relaxed=true;
    state.pose=0;
    state.handling=false;
    stage('settled');
    speak(memory?'She rested at last.':'She’ll head for the slate pool.');
    hud.innerHTML='<p class="smith-title">Ripple lowers her head.</p>'+(brackenWaiting ? button('next-horse','Ask about Bracken') : button('tracks','Look out back'));
    benchSound('rest');
    focus();
  }
  function showTracks() {
    stage('tracks');
    state.pose=2;
    state.relaxed=true;
    speak(memory?'That night, no tracks led back.':
      state.sheltered?'They went deeper. None came back.':'Ripple went to the slate pool.');
    const lead=nextLead(quest);
    hud.innerHTML='<p class="smith-title">Horse journal</p><p>'+trackNote+'</p>'+
      '<p class="shoe-next">'+lead.hint+'</p>'+button('follow','Walk to the hoofprints');
    focus();
  }
  function requestBench() {
    if(phase!=='welcome')return;
    path=workshopPath(player,approach);
    stage('approach');
    hud.innerHTML='';
    speak('');
  }
  function leave(follow=false) {
    if(!root.isConnected)return;
    document.removeEventListener('keydown',key);
    document.body.classList.remove('in-workshop');
    root.remove();
    exit(follow&&finished);
  }
  function key(event) {
    if(event.key==='Escape'){event.preventDefault();leave();}
    if(!event.repeat&&phase==='choose'&&/^[123]$/.test(event.key))fit(sizes[Number(event.key)-1]);
  }
  document.addEventListener('keydown',key);
  root.onclick=e=>{
    const el=e.target.closest('button');
    if(!el || el.disabled)return;
    const action=el.dataset.do;
    if(action==='exit')leave();
    else if(action==='bench')requestBench();
    else if(action==='measure'&&phase==='measure'){
      stage('slide');
      tool.disabled=true;
      benchSound('slide');
    }
    else if(el.dataset.size)fit(Number(el.dataset.size));
    else if(action==='retry'&&phase==='error')persist(pending);
    else if(action==='next-horse'&&phase==='settled')offerBracken();
    else if(action==='bracken'&&phase==='bracken')persist('bracken');
    else if(action==='tracks'&&phase==='settled')showTracks();
    else if(action==='follow'&&phase==='tracks')leave(true);
  };
  function tap(x,y) {
    if(!['welcome','settled','tracks','bracken','bracken-done'].includes(phase))return;
    const view=framing(innerWidth,innerHeight);
    const at={x:(x-view.left)/view.scale,y:(y-view.top)/view.scale};
    if(at.x>250&&at.x<341&&at.y>61&&at.y<204&&finished && !(brackenWaiting && phase!=='tracks')) {
      if(phase==='settled')showTracks();
      else leave(true);
      return;
    }
    // Leave the floor immediately behind each pair of feet tappable,
    // so the hero can walk around the room between conversations.
    const overProp=[smith,mare,anvil].some(o=>(o!==mare||state.sheltered)&&Math.abs(at.x-o.x)<o.rx &&
      at.y<=o.y-o.ry-(o===anvil?54:28) && at.y>o.y-(o===anvil?104:154));
    if(overProp) {
      if(finished && brackenWaiting && phase==='settled')offerBracken();
      else if(finished && !['bracken','bracken-done'].includes(phase))showTracks();
      else requestBench();
      return;
    }
    const next=workshopPath(player,at);
    if(next.length)path=next;
  }
  function step(dt) {
    const target=path[0];
    if(!target) {
      player.frame=1;
      if(phase==='approach')bench();
      return;
    }
    const d=distance(player,target),delta=Math.min(d,158*dt);
    if(d>0) {
      const dx=(target.x-player.x)/d,dy=(target.y-player.y)/d;
      player.x+=dx*delta;
      player.y+=dy*delta;
      player.face=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';
      player.frame=window.WillowmereAppearance.walkFrame(player,158);
    }
    if(delta===d) {
      path.shift();
      if(!path.length){player.frame=1;player.face=player.x<155?'right':'left';}
    }
  }
  function animateFit(reduced) {
    const dest=tool.firstChild.getBoundingClientRect();
    const source=hud.querySelector('[data-size="'+answer+'"] canvas').getBoundingClientRect();
    const p=phase==='trying'?smooth(clamp(elapsed/.55)):
      phase==='miss'?1-smooth(clamp((elapsed-.44)/.42)):1;
    const t=reduced?Number(p>=.5):p;
    const cx=source.x+source.width/2, cy=source.y+source.height/2;
    const x=cx+(dest.x+dest.width/2-cx)*t;
    const y=cy+(dest.y+dest.height*59/160-cy)*t-(reduced?0:Math.sin(Math.PI*t)*28);
    moving.hidden=false;
    const size=source.height*1.17*(1-t)+dest.width*120/320*t;
    moving.style.width=size+'px';
    moving.style.transform='translate('+(x-size/2)+'px,'+(y-size/2)+'px)';
    if(phase==='trying'&&elapsed>=.55)compare();
    else if(phase==='miss'&&elapsed>=.86)resetRack();
    else if(phase==='seat'&&elapsed>=.82)rest();
  }
  function draw(c,dt,w,h,now,reduced) {
    elapsed+=dt;
    step(dt);
    if(phase==='slide') {
      const p=clamp(elapsed/.72);
      paintGauge(tool.firstChild,images.kit,width,reduced?Math.round(p*2)/2:smooth(p),p===1);
      if(p===1)persist('measure');
    }
    if(['trying','miss','seat'].includes(phase))animateFit(reduced);
    if(!voice.hidden) {
      const {left,top,scale}=framing(w,h);
      const mouth=left+[114,128,96][state.pose]*scale;
      const px=Math.max(8,Math.min(left+176*scale-voice.offsetWidth,mouth-voice.offsetWidth*.56));
      voice.style.left=px+'px';
      voice.style.top=Math.max(58+voice.offsetHeight,top+(state.pose===1?182:171)*scale-4)+'px';
      voice.style.setProperty('--mouth',(mouth-px)+'px');
    }
    paintWorkshop(c,images,state,w,h,now,reduced);
  }
  if(finished && brackenWaiting)offerBracken();
  else if(finished && lessonReady)brackenDone();
  else if(finished)showTracks();
  else if(measured) {
    Object.assign(player,approach,{face:'left'});
    path=[];
    bench();
  } else welcome();
  return {draw,tap,leave};
}
