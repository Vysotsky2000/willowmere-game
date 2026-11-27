/* Willowmere skill checks: three math matches, then a physical-looking d20. */
(()=>{'use strict';
const css=`
.wm-check-overlay{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:12px;background:#030910ee;color:#f0ddbd;font:14px/1.5 Georgia,serif;backdrop-filter:blur(6px);overscroll-behavior:contain}
.wm-check-overlay *{box-sizing:border-box}.wm-check-panel{width:min(550px,100%);max-height:96dvh;overflow-y:auto;border:1px solid #bd9764;border-radius:19px;background:radial-gradient(ellipse at 50% 0%,#30424b,#142630 54%,#08151f);box-shadow:0 20px 70px #000,0 0 0 3px #0d1920;padding:16px;position:relative}
.wm-check-panel h2{margin:0 34px 4px 0;color:#f3dbaa;font-size:23px}.wm-check-panel p{margin:5px 0 13px;color:#d2c5ad}.wm-check-meta{display:flex;gap:9px;justify-content:space-between;color:#dfc29c;font:600 12px system-ui,sans-serif;margin:8px 0 15px}.wm-check-close{position:absolute;right:14px;top:12px;width:36px;height:36px;padding:0;border:1px solid #947953;border-radius:50%;color:#e6d5b4;background:#182b34;cursor:pointer}
.wm-match-board{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:20%;row-gap:10px;padding:7px 0 14px;touch-action:none}.wm-match-col{display:grid;gap:12px;z-index:1}.wm-match-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}.wm-match-prompt,.wm-match-answer{display:grid;place-items:center;min-height:61px;border:1px solid #8b7252;border-radius:12px;background:linear-gradient(155deg,#37474a,#162930);color:#f4ddad;font:700 22px Georgia,serif;box-shadow:inset 0 1px #e4c98833,0 3px 10px #0007;touch-action:none;user-select:none;cursor:pointer;padding:7px}.wm-match-prompt.selected{outline:3px solid #f4c66c;border-color:#f4d991}.wm-match-prompt.matched,.wm-match-answer.matched{border-color:#85b8a2;background:linear-gradient(150deg,#2d5551,#17362e);color:#daecd8}.wm-match-answer.wrong{animation:wm-wrong .24s ease}@keyframes wm-wrong{50%{border-color:#fd837a;background:#643a38}}.wm-match-guidance{font:12px/1.5 system-ui,sans-serif;color:#b9c6c4;text-align:center;min-height:20px}.wm-match-bar{height:5px;border-radius:8px;background:#172c31;overflow:hidden;margin:8px 0 4px}.wm-match-bar span{height:100%;width:0;display:block;background:#bc995f;transition:width .28s}
.wm-check-btn{display:block;margin:15px auto 3px;padding:12px 21px;min-height:49px;border-radius:11px;border:1px solid #ecd191;color:#fff0c9;background:linear-gradient(150deg,#877044,#3a4b47);font:bold 14px system-ui,sans-serif;cursor:pointer}.wm-check-btn:focus-visible,.wm-match-prompt:focus-visible,.wm-match-answer:focus-visible{outline:3px solid #f4cd79;outline-offset:2px}.wm-check-btn:disabled{opacity:.6}.wm-check-overlay [hidden]{display:none!important}
.wm-check-dice{text-align:center}.wm-dice-stage{position:relative;width:min(350px,100%);aspect-ratio:4/3;margin:4px auto 13px;border:1px solid #b08a59;border-radius:13px;overflow:hidden;background:#221917 url('/assets/dice-tray-painted-v1.webp') center/cover;box-shadow:0 14px 30px #000b,inset 0 0 0 2px #130e0d}.wm-dice-stage:after{content:'';position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 35px 17px #060b16a8;border-radius:12px}.wm-check-dice canvas{position:relative;z-index:1;display:block;width:100%;height:100%;filter:drop-shadow(0 7px 7px #0009)}.wm-check-result{font:600 15px/1.7 system-ui,sans-serif;color:#f2d19c}.wm-check-result strong{color:#fff3c6;font-size:21px}.wm-check-outcome{font:700 23px Georgia,serif;color:#cbe4cb}.wm-check-outcome.fail{color:#eec8ae}.wm-check-small{color:#c2cfcd;font:12px/1.5 system-ui,sans-serif}.wm-dice-detail{margin-top:5px}.wm-bonus-line{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:8px auto}.wm-bonus-line span{padding:5px 10px;color:#f9dda8;border:1px solid #a0824e;border-radius:999px;background:#18282bdc;font:600 12px system-ui,sans-serif}.wm-speed-hint{margin:-6px 0 12px;color:#d1b57d;text-align:center;font:12px/1.5 system-ui,sans-serif}
.wm-quick-equation{text-align:center;font:700 32px Georgia,serif;margin:14px 0;color:#f2d19c}.wm-quick-answers{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}.wm-quick-answers button{min-height:61px;border-radius:11px;border:1px solid #ba986a;background:linear-gradient(150deg,#354951,#142630);font:700 22px Georgia,serif;color:#f6e1b9;cursor:pointer}.wm-quick-answers button:focus-visible{outline:3px solid #e5cb85}.wm-quick-hint{text-align:center;font:13px/1.5 system-ui,sans-serif;color:#d1c5b2;margin-top:10px}
.wm-quick-answers button.wrong{border-color:#e17870;color:#eac8c0;background:#4c2933}
/* Search opts into a short illustrated context; other check layouts stay untouched. */
.wm-search-panel{padding:12px}.wm-search-panel h2{font-size:20px;margin-bottom:8px}.wm-search-panel .wm-check-close{width:44px;height:44px;top:8px;right:9px}
.wm-search-panel .wm-check-meta,.wm-search-panel .wm-speed-hint,.wm-search-panel .wm-bonus-line{display:none}
.wm-search-clue{position:relative;overflow:hidden;border:1px solid #a88962;border-radius:10px;margin:0 0 9px;background:#14262e;color:#f9e7c4}
.wm-search-clue img{display:block;width:100%;height:clamp(75px,15vh,130px);object-fit:cover;object-position:50% 55%}
.wm-search-clue figcaption{color:#f9e7c4;padding:6px 9px;font:650 13px/1.3 system-ui,sans-serif;background:#11242dec}
.wm-search-phases{display:flex;justify-content:center;align-items:center;gap:7px;margin:5px 0;color:#e2ca9e;font:650 12px system-ui,sans-serif}
.wm-search-phases span{border:1px solid #7b6b56;border-radius:999px;padding:4px 8px}.wm-search-phases [aria-current=step]{border-color:#e3c28c;background:#57452d;color:#fff0cb}
.wm-search-panel .wm-quick-equation{margin:8px 0}.wm-search-panel .wm-quick-answers button{min-height:50px}
.wm-search-panel .wm-dice-stage{margin:5px auto 7px;height:clamp(92px,20vh,164px);aspect-ratio:auto;width:min(100%,300px)}
.wm-search-panel .wm-check-outcome{font-size:21px}.wm-search-panel .wm-check-btn{margin:9px auto 2px;min-height:47px}
.wm-search-panel .wm-dice-detail{margin-top:5px}.wm-search-panel .wm-dice-detail summary{cursor:pointer;min-height:44px;display:inline-flex;align-items:center;padding:0 8px;color:#d8c4a2}
.wm-search-panel .wm-dice-detail p{margin:0 0 4px}
@media(max-width:370px){.wm-check-panel{padding:12px}.wm-check-panel h2{font-size:20px}.wm-match-board{column-gap:15%}.wm-match-prompt,.wm-match-answer{min-height:55px;font-size:19px}}
@media(prefers-reduced-motion:reduce){.wm-match-answer.wrong{animation:none}}`;
let active=null;
function styleOnce(){if(document.querySelector('#wm-check-style'))return;const el=document.createElement('style');el.id='wm-check-style';el.textContent=css;document.head.append(el);}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function questions(){let pairs=[],used=new Set();while(pairs.length<3){const a=3+Math.floor(Math.random()*7),b=3+Math.floor(Math.random()*7),v=a*b;if(used.has(v))continue;used.add(v);pairs.push({text:a+' × '+b,value:v});}return pairs;}
function bonusFor(mistakes,seconds){const accuracy=Math.max(0,3-mistakes),speed=seconds<=12?2:seconds<=25?1:0;return {accuracy,speed,total:accuracy+speed};}
const phi=(1+Math.sqrt(5))/2;
const vertices=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]];
const faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
function spin(v,ax,ay,az){let [x,y,z]=v;let c=Math.cos(ax),s=Math.sin(ax);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(ay);s=Math.sin(ay);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(az);s=Math.sin(az);return [x*c-y*s,x*s+y*c,z];}
function diceFrame(ctx,angle,roll,progress=1){
 const painted=ctx.canvas.parentElement?.querySelector('.wm-painted-die');if(painted){const done=progress>=1;if(painted.dataset.done!==String(done)){painted.dataset.done=String(done);painted.src=done?'/assets/carved-d20-still.webp':'/assets/carved-d20-roll.gif';}ctx.clearRect(0,0,360,270);return;}
 const w=360,h=270;ctx.clearRect(0,0,w,h);
 const settling=Math.max(0,1-progress),lift=settling*36*Math.abs(Math.sin(progress*Math.PI*4.1)),cy=120-lift;
 const shadow=ctx.createRadialGradient(180,216,8,180,216,92-settling*18);
 shadow.addColorStop(0,'#05060dbb');shadow.addColorStop(.56,'#05060d55');shadow.addColorStop(1,'#05060d00');
 ctx.save();ctx.fillStyle=shadow;ctx.beginPath();ctx.ellipse(180,216,95-settling*20,24-settling*6,0,0,Math.PI*2);ctx.fill();ctx.restore();
 const pts=vertices.map(v=>spin(v,angle[0],angle[1],angle[2]));const scale=70;
 const projected=pts.map(([x,y,z])=>[180+x*scale/(1-z*.08),cy+y*scale/(1-z*.08),z]);
 const visible=faces.map((f,i)=>{const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];return {f,i,normal,depth:(a[2]+b[2]+c[2])/3};})
  .filter(face=>face.normal[2]>.001).sort((a,b)=>a.depth-b.depth);
 const front=visible.reduce((best,face)=>!best||face.depth>best.depth?face:best,null);
 for(const face of visible){
  const [a,b,c]=face.f.map(i=>projected[i]),cx=(a[0]+b[0]+c[0])/3,fy=(a[1]+b[1]+c[1])/3;
  const light=Math.max(.2,Math.min(1,.46+face.depth*.23-face.normal[0]*.045-face.normal[1]*.032));
  const bronze=Math.round(53+light*88),red=Math.round(bronze*.99),green=Math.round(bronze*.76),blue=Math.round(bronze*.59);
  ctx.save();ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
  const pigment=ctx.createLinearGradient(a[0],a[1],c[0],c[1]);
  pigment.addColorStop(0,'rgb('+Math.min(255,red+25)+','+Math.min(255,green+21)+','+Math.min(255,blue+13)+')');
  pigment.addColorStop(.44,'rgb('+red+','+green+','+blue+')');
  pigment.addColorStop(1,'rgb('+Math.round(red*.55)+','+Math.round(green*.57)+','+Math.round(blue*.60)+')');
  ctx.fillStyle=pigment;ctx.fill();ctx.clip();
  // Broad translucent pigment strokes, darker pores and worn gilt flecks
  // follow the rotating triangular faces instead of remaining screen-fixed.
  for(let k=0;k<22;k++){
   const u=((face.i*31+k*13)%89+2)/113,v=((face.i*19+k*29)%83+3)/113;
   if(u+v>.86)continue;
   const px=a[0]*(1-u-v)+b[0]*u+c[0]*v,py=a[1]*(1-u-v)+b[1]*u+c[1]*v;
   ctx.strokeStyle=k%4===0?'#ffdc8f30':k%3===0?'#070b112e':'#ede1b012';ctx.lineWidth=(k%3)+.7;
   ctx.beginPath();ctx.moveTo(px-3,py+2);ctx.lineTo(px+3+(k%4),py-2);ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle=face.i===front?.i?'#f6d59c':'#a78250';ctx.lineWidth=face.i===front?.i?2.8:2.1;
  ctx.shadowBlur=2;ctx.shadowColor='#100d0c';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.stroke();ctx.shadowBlur=0;
  // The foreground-facing numeral is always the actual random d20 roll.
  const number=face.i===front?.i?roll:(face.i*7+roll+4)%20+1;
  if(face.depth>0){ctx.font=(face.i===front?.i?'bold 23px':'bold 15px')+' Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.5;ctx.strokeStyle='#251b17bb';ctx.strokeText(String(number),cx,fy);ctx.fillStyle='#fce3af';ctx.shadowColor='#120d09';ctx.shadowBlur=2;ctx.fillText(String(number),cx,fy);ctx.shadowBlur=0;}
 }
 if(progress>.88){const glow=(progress-.88)/.12;ctx.save();ctx.globalAlpha=.22*glow;const shine=ctx.createRadialGradient(162,74,0,180,116,110);shine.addColorStop(0,'#f8cf82');shine.addColorStop(1,'#f8cf8200');ctx.fillStyle=shine;ctx.beginPath();ctx.ellipse(180,125,100,95,0,0,Math.PI*2);ctx.fill();ctx.restore();}
}
function decorateDice(mask,quick=false){
 const canvas=mask.querySelector('.wm-check-dice canvas'),stage=document.createElement('div');
 stage.className='wm-dice-stage';canvas.width=360;canvas.height=270;canvas.before(stage);stage.append(canvas);canvas.style.display='none';const painted=document.createElement('img');painted.className='wm-painted-die';painted.alt='Deeply carved bronze die with violet runes';painted.src='/assets/carved-d20-still.webp';painted.style.cssText='display:block;width:100%;height:100%;object-fit:contain;background:#000';stage.append(painted);
 const hint=document.createElement('div');hint.className='wm-speed-hint';
 hint.textContent=quick?'Finish in 8s: speed +2 · 16s: +1 · Accuracy up to +2':'Finish in 12s: speed +2 · 25s: +1 · Accuracy up to +3';
 mask.querySelector('.wm-check-meta').after(hint);
 const chips=document.createElement('div');chips.className='wm-bonus-line';mask.querySelector('.wm-dice-number').after(chips);
}
function displayBonus(mask,accuracy,speed){
 const box=mask.querySelector('.wm-bonus-line');box.replaceChildren();
 for(const label of ['Accuracy +'+accuracy,'Speed +'+speed]){const chip=document.createElement('span');chip.textContent=label;box.append(chip);}
}
function open(config){if(active)active.close();styleOnce();const pairs=questions(),answers=shuffle(pairs.map(p=>p.value));const answerIdx=answers.map(v=>pairs.findIndex(p=>p.value===v));const mask=document.createElement('div');mask.className='wm-check-overlay';mask.setAttribute('role','presentation');
 mask.innerHTML='<section class="wm-check-panel" role="dialog" aria-modal="true" aria-label="'+esc(config.title||'Skill check')+'"><button class="wm-check-close" aria-label="Cancel check">×</button><h2>✦ '+esc(config.title||config.skillName+' check')+'</h2><p>'+esc(config.description||'Match the three problems before rolling the die.')+'</p><div class="wm-check-meta"><span>Skill '+(config.skillBonus>=0?'+':'')+(config.skillBonus||0)+' · DC '+config.dc+'</span><span class="wm-check-timer">Ready?</span></div><div class="wm-match-step"><div class="wm-match-guidance">Connect each question to its answer. Drag or tap.</div><div class="wm-match-board"><svg class="wm-match-lines" aria-hidden="true"></svg><div class="wm-match-col wm-questions">'+pairs.map((p,i)=>'<button class="wm-match-prompt" data-q="'+i+'" aria-label="Question '+(i+1)+': '+esc(p.text)+'">'+esc(p.text)+'</button>').join('')+'</div><div class="wm-match-col wm-answers">'+answers.map((n,i)=>'<button class="wm-match-answer" data-a="'+i+'" aria-label="Answer '+n+'">'+n+'</button>').join('')+'</div></div><div class="wm-match-bar"><span></span></div><div class="wm-match-guidance wm-match-status" role="status">3 pairs remaining</div></div><div class="wm-skill-ready" hidden><p class="wm-check-result">Three pairs matched! <strong class="wm-ready-bonus"></strong></p><p class="wm-check-small">The dice roll will include your accuracy and speed bonus.</p><button class="wm-check-btn wm-roll-btn">Roll the d20 🎲</button></div><div class="wm-check-dice" hidden><canvas width="260" height="240" aria-label="An illustrated twenty-sided die rolling in three dimensions"></canvas><div class="wm-check-result wm-dice-number" role="status">The die tumbles…</div><div class="wm-check-outcome" hidden></div><div class="wm-check-small wm-dice-detail"></div><button class="wm-check-btn wm-continue" hidden>Continue</button></div></section>';
 document.body.append(mask);decorateDice(mask);const qs=[...mask.querySelectorAll('[data-q]')],as=[...mask.querySelectorAll('[data-a]')],svg=mask.querySelector('svg'),board=mask.querySelector('.wm-match-board'),timer=mask.querySelector('.wm-check-timer'),status=mask.querySelector('.wm-match-status');let matched=new Set(),mistakes=0,selected=-1,dragging=null,started=performance.now(),done=false,closed=false,frame=0;
 const cleanup=[];function on(node,event,fn){node.addEventListener(event,fn);cleanup.push(()=>node.removeEventListener(event,fn));}
 function close(){if(closed)return;closed=true;cancelAnimationFrame(frame);clearInterval(tick);cleanup.forEach(f=>f());mask.remove();if(active?.close===close)active=null;}
 active={close};on(mask.querySelector('.wm-check-close'),'click',()=>{close();config.onCancel?.();});
 on(document,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();config.onCancel?.();}else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)){e.stopPropagation();}});
 function centers(){const root=board.getBoundingClientRect();const point=el=>{const b=el.getBoundingClientRect();return {x:b.left+b.width/2-root.left,y:b.top+b.height/2-root.top};};return {q:qs.map(point),a:as.map(point)};}
 function line(a,b,temporary=false){const dx=(b.x-a.x)*.55;return '<path d="M '+a.x+' '+a.y+' C '+(a.x+dx)+' '+a.y+' '+(b.x-dx)+' '+b.y+' '+b.x+' '+b.y+'" stroke="'+(temporary?'#f1c46d':'#a4d7ba')+'" stroke-width="'+(temporary?'3':'4')+'" stroke-linecap="round" fill="none" opacity=".94"/>';}
 function drawLines(cursor=null){if(closed||done)return;const c=centers();let data='';for(const i of matched){const j=answerIdx.indexOf(i);data+=line(c.q[i],c.a[j]);}if(selected>=0){data+=line(c.q[selected],cursor||{x:c.q[selected].x+52,y:c.q[selected].y});}svg.setAttribute('viewBox','0 0 '+Math.max(1,board.clientWidth)+' '+Math.max(1,board.clientHeight));svg.innerHTML=data;}
 function select(i){if(done||matched.has(i))return;selected=i;qs.forEach((b,k)=>b.classList.toggle('selected',k===i));drawLines();}
 function connect(j){if(selected<0||done||as[j].classList.contains('matched'))return;const i=selected;selected=-1;qs.forEach(b=>b.classList.remove('selected'));
 if(answerIdx[j]!==i){mistakes++;as[j].classList.add('wrong');setTimeout(()=>as[j]?.classList.remove('wrong'),270);status.textContent='Not quite — try another connection';drawLines();return;}
 matched.add(i);qs[i].classList.add('matched');as[j].classList.add('matched');mask.querySelector('.wm-match-bar span').style.width=matched.size/3*100+'%';status.textContent=(3-matched.size)+' pairs remaining';drawLines();if(matched.size===3)completeMatching();}
 qs.forEach((btn,i)=>{on(btn,'click',()=>select(i));on(btn,'pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;select(i);dragging={id:e.pointerId,i};});});
 as.forEach((btn,j)=>on(btn,'click',()=>{if(!dragging)connect(j);}));
 on(document,'pointermove',e=>{if(!dragging||e.pointerId!==dragging.id)return;const b=board.getBoundingClientRect();drawLines({x:e.clientX-b.left,y:e.clientY-b.top});});
 on(document,'pointerup',e=>{if(!dragging||e.pointerId!==dragging.id)return;dragging=null;const element=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-a]');if(element&&mask.contains(element))connect(Number(element.dataset.a));else drawLines();});
 on(document,'pointercancel',()=>{dragging=null;drawLines();});on(window,'resize',()=>drawLines());
 const tick=setInterval(()=>{if(!done&&!closed){const secs=(performance.now()-started)/1000;timer.textContent=secs.toFixed(1)+'s · speed +'+bonusFor(0,secs).speed;}},150);
 function completeMatching(){done=true;clearInterval(tick);const seconds=(performance.now()-started)/1000,b=bonusFor(mistakes,seconds);mask.querySelector('.wm-match-step').hidden=true;mask.querySelector('.wm-skill-ready').hidden=false;timer.textContent=seconds.toFixed(1)+'s · '+mistakes+' misses';mask.querySelector('.wm-ready-bonus').textContent='+'+b.total+' math bonus';mask.querySelector('.wm-check-small').textContent='Accuracy +'+b.accuracy+' · speed +'+b.speed+' · '+seconds.toFixed(1)+' seconds';displayBonus(mask,b.accuracy,b.speed);on(mask.querySelector('.wm-roll-btn'),'click',()=>rollDie(b,seconds));}
 let rolling=false;
 function rollDie(b,seconds){if(rolling||closed)return;rolling=true;mask.querySelector('.wm-skill-ready').hidden=true;mask.querySelector('.wm-check-dice').hidden=false;const roll=1+Math.floor(Math.random()*20),skill=Number(config.skillBonus)||0,total=roll+skill+b.total,success=total>=Number(config.dc);const result={roll,skillBonus:skill,mathBonus:b.total,accuracyBonus:b.accuracy,speedBonus:b.speed,mistakes,elapsedSeconds:seconds,total,success};config.onRolled?.(result);const canvas=mask.querySelector('canvas'),ctx=canvas.getContext('2d');const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;const duration=reduced?0:1900,start=performance.now();
 function paint(now){if(closed)return;const t=duration?Math.min(1,(now-start)/duration):1,ease=1-Math.pow(1-t,3);const angle=[.5+(1-ease)*Math.PI*7.4,.5+(1-ease)*Math.PI*8.2,(1-ease)*Math.PI*5.8];diceFrame(ctx,angle,roll,t);if(t<1){frame=requestAnimationFrame(paint);return;}mask.querySelector('.wm-dice-number').textContent='D20 · '+roll+' rolled';const outcome=mask.querySelector('.wm-check-outcome');outcome.hidden=false;outcome.classList.toggle('fail',!success);outcome.textContent=success?'Skill check passed!':'The check failed';mask.querySelector('.wm-dice-detail').textContent=roll+' (die) '+(skill>=0?'+ ':'− ')+Math.abs(skill)+' (skill) + '+b.total+' (math) = '+total+' vs DC '+config.dc;const cont=mask.querySelector('.wm-continue');cont.hidden=false;cont.textContent=success?'Continue ✓':'Continue';on(cont,'click',()=>{close();config.onComplete?.(result);});}frame=requestAnimationFrame(paint);}
 mask.querySelector('[data-q]')?.focus();return {close};}
 function quickRoll(misses,seconds,skillBonus,dc){
  const accuracy=misses===0?2:0,speed=seconds<=8?2:seconds<=16?1:0,mathBonus=accuracy+speed;
  const roll=1+Math.floor(Math.random()*20),skill=Number(skillBonus)||0,total=roll+skill+mathBonus;
  return {roll,skillBonus:skill,mathBonus,accuracyBonus:accuracy,speedBonus:speed,misses,elapsedSeconds:seconds,total,success:total>=Number(dc)};
 }
 function openQuick(config){if(active)active.close();styleOnce();
  const search=config.searchVisual;
  const searchFacts=[[6,7],[6,8],[6,9],[7,7],[7,8],[7,9],[8,8],[8,9],[9,9]];
  const fact=search&&searchFacts[Math.floor(Math.random()*searchFacts.length)];
  const question=fact?{text:fact[0]+' × '+fact[1],value:fact[0]*fact[1]}:questions()[0],correct=question.value;
  const options=shuffle([correct,correct+3+Math.floor(Math.random()*8),Math.max(1,correct-3-Math.floor(Math.random()*8))]);
  const mask=document.createElement('div');mask.className='wm-check-overlay';
  mask.innerHTML='<section class="wm-check-panel" role="dialog" aria-modal="true" aria-label="'+esc(config.title||'Charisma check')+'"><button class="wm-check-close" aria-label="Cancel check">×</button><h2>✦ '+esc(config.title||'Charisma check')+'</h2><p>'+esc(config.description||'Answer correctly to strengthen your question.')+'</p><div class="wm-check-meta"><span>'+esc(config.skillName||'Charisma')+' '+(config.skillBonus>=0?'+':'')+(config.skillBonus||0)+' · DC '+config.dc+'</span><span class="wm-check-timer">0s</span></div><div class="wm-quick-step"><div class="wm-quick-equation">'+esc(question.text)+' = ?</div><div class="wm-quick-answers">'+options.map(n=>'<button data-answer="'+n+'">'+n+'</button>').join('')+'</div><div class="wm-quick-hint" role="status">One question before your d20 roll.</div></div><div class="wm-check-dice" hidden><canvas width="260" height="240" aria-label="An illustrated twenty-sided die rolling in three dimensions"></canvas><div class="wm-check-result wm-dice-number" role="status">The die tumbles…</div><div class="wm-check-outcome" hidden></div><div class="wm-check-small wm-dice-detail"></div><button class="wm-check-btn wm-continue" hidden>Continue</button></div></section>';
  const panel=mask.firstElementChild;
  if(search){
   panel.classList.add('wm-search-panel');
   const clue=document.createElement('figure');clue.className='wm-search-clue';
   if(search.art){const painted=document.createElement('img');painted.src=search.art;painted.alt=search.alt||'';clue.append(painted);}
   const text=document.createElement('figcaption');text.textContent=search.clue;clue.append(text);
   panel.querySelector('h2+p').replaceWith(clue);
   const phases=document.createElement('div');phases.className='wm-search-phases';phases.innerHTML='<span aria-current="step">1 · Solve</span><b aria-hidden="true">›</b><span>2 · Roll</span>';
   clue.after(phases);
   mask.querySelector('.wm-quick-hint').textContent='';
   const detail=document.createElement('details');detail.className='wm-check-small wm-dice-detail';detail.hidden=true;
   detail.innerHTML='<summary>Roll details</summary><p></p>';mask.querySelector('.wm-dice-detail').replaceWith(detail);
  }
  document.body.append(mask);decorateDice(mask,true);let misses=0,started=performance.now(),closed=false,rolling=false,frame=0;const cleanup=[];
  function on(node,event,fn){node.addEventListener(event,fn);cleanup.push(()=>node.removeEventListener(event,fn));}
  function close(){if(closed)return;closed=true;cancelAnimationFrame(frame);clearInterval(tick);cleanup.forEach(fn=>fn());mask.remove();if(active?.close===close)active=null;}
  active={close};on(mask.querySelector('.wm-check-close'),'click',()=>{close();config.onCancel?.();});
  on(document,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();config.onCancel?.();}});
  const tick=setInterval(()=>{if(!rolling&&!closed){const seconds=(performance.now()-started)/1000;mask.querySelector('.wm-check-timer').textContent=seconds.toFixed(1)+'s · speed +'+(seconds<=8?2:seconds<=16?1:0);}},150);
  mask.querySelectorAll('[data-answer]').forEach(btn=>on(btn,'click',()=>{
   if(rolling)return;
   if(Number(btn.dataset.answer)!==correct){misses++;mask.querySelector('.wm-quick-hint').textContent='Not quite. Try another answer.';btn.classList.add('wrong');return;}
   rolling=true;clearInterval(tick);const seconds=(performance.now()-started)/1000;
   const result=quickRoll(misses,seconds,config.skillBonus,config.dc);
   const {roll,skillBonus:skill,total,success,mathBonus,accuracyBonus:accuracy,speedBonus:speed}=result;displayBonus(mask,accuracy,speed);
   mask.querySelector('.wm-quick-step').hidden=true;mask.querySelector('.wm-check-dice').hidden=false;
   mask.querySelector('.wm-check-timer').textContent='Math bonus +'+mathBonus;
   if(search){const steps=mask.querySelectorAll('.wm-search-phases span');steps[0].removeAttribute('aria-current');steps[1].setAttribute('aria-current','step');}
   const ctx=mask.querySelector('canvas').getContext('2d'),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,duration=reduced?0:1250,begin=performance.now();
   function paint(now){if(closed)return;const t=duration?Math.min(1,(now-begin)/duration):1,ease=1-Math.pow(1-t,3);
    diceFrame(ctx,[.4+(1-ease)*Math.PI*5.1,.6+(1-ease)*Math.PI*6.4,(1-ease)*Math.PI*3.5],roll,t);
    if(t<1){frame=requestAnimationFrame(paint);return;}
    mask.querySelector('.wm-dice-number').textContent='D20 · '+roll+' rolled';const outcome=mask.querySelector('.wm-check-outcome');outcome.hidden=false;outcome.classList.toggle('fail',!success);outcome.textContent=success?(config.skillName==='Hide'?'You slip into hiding. Stay still.':'Skill check passed!'):(config.skillName==='Hide'?'A twig snaps. It heard you!':'The check failed');
    const detail=mask.querySelector('.wm-dice-detail');
    const math=roll+' (die) '+(skill>=0?'+ ':'− ')+Math.abs(skill)+' ('+(config.skillName||'Charisma')+') + '+mathBonus+' (math) = '+total+' vs DC '+config.dc;
    const continueBtn=mask.querySelector('.wm-continue');
    if(search){
     outcome.textContent=success?'You spot something.':'Nothing found this time.';
     detail.querySelector('p').textContent=math+' · Accuracy +'+accuracy+' · Speed +'+speed;
     detail.hidden=false;continueBtn.textContent=success?'Check the hiding spot':'Back to the trail';
    }else detail.textContent=math;
    continueBtn.hidden=false;on(continueBtn,'click',()=>{close();config.onComplete?.(result);});
   }frame=requestAnimationFrame(paint);
  }));
  mask.querySelector('[data-answer]')?.focus();return {close};
 }
 window.WillowmereSkillChallenge={open,openQuick,bonusFor,quickRoll};
})();
