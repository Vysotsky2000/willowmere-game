
/* skill-challenge.js */
/* Presentation for an already-resolved skill check. No game RNG or save access. */
const WillowmereDie = (() => {
  'use strict';
  const tableURL = '/assets/skill-oak-table.svg';
  const phi = (1 + Math.sqrt(5)) / 2;
  const vertices = [[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],
    [0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]];
  const faces = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const numbers = [20,2,16,8,14,12,6,4,10,18,13,5,19,1,7,11,3,9,15,17];
  const dot = (a,b) => a.reduce((sum,n,i) => sum+n*b[i],0);
  const minus = (a,b) => a.map((n,i) => n-b[i]);
  const unit = a => a.map(n => n/Math.hypot(...a));
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
  let table, materials, receipt;
  const width = 400, height = 183, duration = 700;

  function triangle(ctx, a, b, c) {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.closePath();
  }
  // Each carved face has permanent grain, corner wear and a single incised numeral.
  function carve(number) {
    const tile = document.createElement('canvas');
    tile.width = 160; tile.height = 140;
    const ctx = tile.getContext('2d');
    ctx.fillStyle = '#845331'; ctx.fillRect(0,0,160,140);
    if (table.naturalWidth) {
      ctx.drawImage(table, 195+(number*23)%370, 163+(number*13)%91, 123,77, 0,0,160,140);
      ctx.fillStyle = 'rgba(158,103,61,.31)'; ctx.fillRect(0,0,160,140);
    }
    // Continuous, uneven fibres, fissures and a darker bed cut into each face.
    let seed = (number*11939+173) >>> 0;
    const rnd = () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const finish = ctx.createLinearGradient(0,0,138,140);
    finish.addColorStop(0,'#dca27139'); finish.addColorStop(.44,'#ab6b2f11'); finish.addColorStop(1,'#29110a67');
    ctx.fillStyle=finish; ctx.fillRect(0,0,160,140);
    for(let i=0;i<110;i++){
      const y=rnd()*158-6, offset=(rnd()-.5)*14, x=rnd()*60-17, end=x+40+rnd()*104;
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+25,y-10+offset,x+53,y+6-offset,end,y-4);
      ctx.strokeStyle=i%5===0?'#e5b6854d':i%3===0?'#3b1e14a0':'#45271954';
      ctx.lineWidth=.18+rnd()*(i%8===0?1.9:.68); ctx.stroke();
    }
    for(let i=0;i<95;i++){
      const x=rnd()*160,y=rnd()*140;
      ctx.fillStyle=i%4?'#29170d67':'#e6b77d65';
      ctx.fillRect(x,y,.45+rnd()*2.3,.3+rnd()*.46);
    }
    ctx.lineJoin='round';
    triangle(ctx,[0,140],[160,140],[80,0]);
    ctx.strokeStyle='#442510'; ctx.lineWidth=9; ctx.stroke();
    ctx.strokeStyle='#b88659'; ctx.lineWidth=3.6; ctx.stroke();
    triangle(ctx,[5,136],[154,136],[80,7]);
    ctx.strokeStyle='#ebc49678'; ctx.lineWidth=1.3; ctx.stroke();
    for(const [x,y] of [[80,3],[4,137],[156,137]]){
      const direction=x===80?1:-1;
      triangle(ctx,[x-3,y],[x+4,y+direction*3],[x+1,y+direction*(6+number%5)]);
      ctx.fillStyle='#c69768'; ctx.fill();
    }
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='bold 73px Georgia, serif';
    const label=String(number);
    ctx.lineWidth=4.6; ctx.strokeStyle='#311a11'; ctx.strokeText(label,79.5,94.4);
    ctx.lineWidth=2.8; ctx.strokeStyle='#f0bd83'; ctx.strokeText(label,80.3,97.8);
    const groove=ctx.createLinearGradient(0,69,0,117);
    groove.addColorStop(0,'#22130d'); groove.addColorStop(.36,'#422618'); groove.addColorStop(1,'#714d2e');
    ctx.fillStyle=groove; ctx.fillText(label,80,96);
    if(number===6 || number===9){
      ctx.fillStyle='#30190e';ctx.fillRect(69,119,22,2);
      ctx.fillStyle='#e5b480';ctx.fillRect(69,121,22,1.1);
    }
    return tile;
  }
  let lastRelease;
  function guardRepeatTap(freshDialogSelector) {
    const point=lastRelease;
    if(!point || performance.now()-point.at>320)return;
    const guard=new AbortController();
    function filter(event){
      // A route-specific native modal can have a clearly distinct, new touch.
      if(freshDialogSelector && (event.type==='touchstart'||(event.type==='pointerdown'&&event.pointerType==='touch')) && event.target?.closest?.(freshDialogSelector)){guard.abort();return;}
      if(event.type==='click' && !event.detail)return;
      const finger=event.changedTouches?.[0] || event;
      if(Math.hypot(finger.clientX-point.x,finger.clientY-point.y)>22){
        guard.abort(); return;
      }
      if(event.cancelable)event.preventDefault();
      event.stopImmediatePropagation();
    }
    for(const type of ['pointerdown','pointerup','touchstart','touchend','click','dblclick']){
      window.addEventListener(type,filter,{capture:true,passive:false,signal:guard.signal});
    }
    setTimeout(()=>guard.abort(),Math.max(0,320-(performance.now()-point.at)));
  }
  function preload() {
    receipt?.remove(); receipt=null;
    if (table) return;
    window.addEventListener('pointerup',event=>{
      lastRelease={x:event.clientX,y:event.clientY,at:performance.now()};
    },{capture:true,passive:true});
    window.addEventListener('keydown',()=>{lastRelease=null;},{capture:true});
    table = new Image();
    table.src=tableURL;
    materials=numbers.map(carve);
    table.decode().then(() => { materials=numbers.map(carve); }).catch(() => {});
  }
  function posed(roll) {
    const [a,b,c]=faces[numbers.indexOf(roll)].map(i=>vertices[i]);
    const right=unit(minus(b,a)), normal=unit(cross(minus(b,a),minus(c,a))), up=cross(normal,right);
    return vertices.map(v=>[dot(v,right),dot(v,up),dot(v,normal)]);
  }
  function rotate([x,y,z],pitch,yaw,tilt) {
    let c=Math.cos(pitch),s=Math.sin(pitch); [y,z]=[y*c-z*s,y*s+z*c];
    c=Math.cos(yaw); s=Math.sin(yaw); [x,z]=[x*c+z*s,z*c-x*s];
    c=Math.cos(tilt); s=Math.sin(tilt); return [x*c-y*s,y*c+x*s,z];
  }
  function paint(ctx, pose, t) {
    ctx.clearRect(0,0,width,height);
    if(table.naturalWidth) ctx.drawImage(table,0,0,width,height);
    const remaining=1-t, spin=remaining*remaining;
    const pts=pose.map(v=>rotate(v,-.28+spin*5.8,-.13+spin*6.1,.055-spin*3.1));
    const cx=240-178*spin, lift=32*Math.max(0,1-t/.30)+40*remaining*Math.abs(Math.sin(t*Math.PI*3));
    const scale=33+3*t;
    const offsets=pts.map(([x,y,z])=>[x*scale/(1-z*.055),-y*scale/(1-z*.055)]);
    const floor=150+18*t, cy=floor-Math.max(...offsets.map(p=>p[1]))-lift;
    const shadow=ctx.createRadialGradient(0,0,1,0,0,1.01);
    shadow.addColorStop(0,'rgba(16,8,5,'+(.75-lift*.008)+')'); shadow.addColorStop(1,'#140c0800');
    ctx.save(); ctx.translate(cx+11,floor-2); ctx.scale(69+lift*.3,10+lift*.2);
    ctx.fillStyle=shadow; ctx.fillRect(-1,-1,2,2); ctx.restore();
    const xy=offsets.map(([x,y])=>[cx+x,cy+y]);
    const visible=faces.map((indices,id)=>{
      const [a,b,c]=indices.map(i=>pts[i]);
      const n=unit(cross(minus(b,a),minus(c,a)));
      return {indices,id,n,depth:(a[2]+b[2]+c[2])/3};
    }).filter(f=>f.n[2]>0).sort((a,b)=>a.depth-b.depth);
    for(const {indices,id,n} of visible) {
      const [a,b,c]=indices.map(i=>xy[i]);
      const dx=(b[0]-a[0])/160,dy=(b[1]-a[1])/160;
      ctx.save(); triangle(ctx,a,b,c); ctx.fillStyle='#b38359'; ctx.fill(); ctx.clip();
      ctx.transform(dx,dy,(a[0]+b[0]-2*c[0])/280,(a[1]+b[1]-2*c[1])/280,c[0]-80*dx,c[1]-80*dy);
      ctx.drawImage(materials[id],0,0);
      const lambert=Math.max(0,dot(n,[-.63,.51,.61]));
      ctx.fillStyle='rgba(22,11,10,'+(.57-lambert*.55)+')'; ctx.fillRect(0,0,160,140);
      ctx.restore();
    }
  }
  let tableAudio;
  function soundOn(){
    if(document.hidden)return false;
    try { return localStorage.getItem('willowmere-ambient-audio-v1')!=='0'; } catch { return true; }
  }
  function unlockTableAudio(){
    if(!soundOn() || window.WillowmereBattleMusic?.status().battle || !window.AudioContext)return;
    try {
      tableAudio ||= new AudioContext();
      if(tableAudio.state==='suspended')tableAudio.resume().catch(()=>{});
    } catch {}
  }
  function clack(){
    if(!soundOn())return;
    function strike(ctx,output){
      for(const [hz,level,decay] of [[530,.10,.049],[930,.046,.031],[1660,.027,.017]]) {
        const osc=ctx.createOscillator(), gain=ctx.createGain(), now=ctx.currentTime;
        osc.type='triangle'; osc.frequency.setValueAtTime(hz,now); osc.frequency.exponentialRampToValueAtTime(hz*.58,now+decay);
        gain.gain.setValueAtTime(.0001,now); gain.gain.exponentialRampToValueAtTime(level,now+.002);
        gain.gain.exponentialRampToValueAtTime(.0001,now+decay); osc.connect(gain); gain.connect(output);
        osc.onended=()=>{osc.disconnect();gain.disconnect();}; osc.start(now); osc.stop(now+decay);
      }
    }
    const bus=window.WillowmereBattleMusic;
    if(bus?.status().battle)bus.effect(strike);
    else if(tableAudio?.state==='running')strike(tableAudio,tableAudio.destination);
  }
  const labels = {
    'Open Lock':['Lock opens','Still locked'], Strength:['Boards give way','Boards hold'],
    Diplomacy:['They open up','They hold back'], Spot:['Clue found','Clue missed'], Charisma:['They answer','They hold back'],
    Hide:['You slip out of sight','A twig snaps'], Listen:['You hear it','Too quiet'],
    Climb:['You find a handhold','Your grip slips'], Ride:['You stay seated','You lose your balance'],
    Swim:['You reach the bank','The current wins']
  };
  function showReceipt(canvas,result,config) {
    receipt?.remove();
    const el=document.createElement('aside');
    const inset=config.resultTarget ? document.querySelector(config.resultTarget) : null;
    el.className='wm-die-receipt'+(inset?' wm-die-inset':'');
    if(!inset)el.setAttribute('popover','manual');
    const thumb=document.createElement('canvas'); thumb.width=200; thumb.height=154;
    thumb.getContext('2d').drawImage(canvas,169*2,39*2,142*2,129*2,0,0,200,154);
    thumb.setAttribute('role','img'); thumb.setAttribute('aria-label','Die showing '+result.roll);
    const text=document.createElement('div'), outcome=document.createElement('strong');
    outcome.className='wm-die-outcome'; outcome.setAttribute('role','status');
    outcome.textContent=config.outcome || (config.labels || labels[config.skillName] || ['Check passed','Check failed'])[result.success?0:1];
    const details=document.createElement('details'), summary=document.createElement('summary'), math=document.createElement('p');
    summary.textContent='Roll details';
    const skill=result.skillBonus || 0;
    math.textContent='Die '+result.roll+' · '+(config.skillName||'Skill')+' '+(skill>=0?'+':'')+skill+
      (result.mathBonus==null?'':' · Math +'+result.mathBonus)+' = '+result.total+' / DC '+config.dc+
      (result.accuracyBonus==null?'':' · Accuracy +'+result.accuracyBonus+' · Speed +'+result.speedBonus);
    details.append(summary,math); text.append(outcome,details); el.append(thumb,text);
    // A native modal makes body siblings inert, even those in the top layer.
    (inset||Array.from(document.querySelectorAll('dialog[open]')).at(-1)||document.body).append(el);
    if(!inset&&el.showPopover)el.showPopover();else el.removeAttribute('popover');
    receipt=el;
    if(inset)return;
    let timer;
    function expire(){clearTimeout(timer); if(!details.open) timer=setTimeout(()=>{el.remove();if(receipt===el)receipt=null;},6500);}
    details.addEventListener('toggle',expire); el.addEventListener('focusin',()=>clearTimeout(timer));
    el.addEventListener('focusout',expire); expire();
  }
  // The caller owns its roll. The clock releases input even with suspended RAF.
  function present(host,result,config,complete) {
    preload(); unlockTableAudio();
    const stage=document.createElement('div'); stage.className='wm-die-throw';
    const canvas=document.createElement('canvas'); canvas.width=width*2; canvas.height=height*2;
    canvas.setAttribute('aria-label','Wooden die tumbling'); stage.append(canvas);
    const previousChildren=Array.from(host.children).filter(child=>!child.inert);
    previousChildren.forEach(child=>{child.inert=true;});
    host.classList.add('wm-throw-host'); host.append(stage);
    const ctx=canvas.getContext('2d'), pose=posed(result.roll);
    ctx.scale(2,2);
    let settled=false,frame,deadline;
    const start=performance.now();
    function land(){
      if(settled)return;
      settled=true; clearTimeout(deadline); cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',background); window.removeEventListener('pagehide',land);
      guardRepeatTap(config.freshDialogSelector);
      try { paint(ctx,pose,1); clack(); }
      finally {
        previousChildren.forEach(child=>{child.inert=false;});
        stage.remove(); host.classList.remove('wm-throw-host');
        complete();
      }
      if(!config.witnessResult)showReceipt(canvas,result,config);
    }
    function background(){if(document.hidden)land();}
    function tumble(now){
      const progress=Math.min(1,Math.max(0,(now-start)/duration));
      paint(ctx,pose,progress);
      if(progress<1)frame=requestAnimationFrame(tumble);
    }
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){land();return;}
    deadline=setTimeout(land,duration);
    tumble(start);
    document.addEventListener('visibilitychange',background); window.addEventListener('pagehide',land);
  }
  return {preload,present};
})();

(()=>{'use strict';
const css=`
.wm-check-overlay{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:12px;background:#030910c9;color:#f0ddbd;font:14px/1.5 Georgia,serif;backdrop-filter:blur(6px);overscroll-behavior:contain}
.wm-check-overlay *{box-sizing:border-box}.wm-check-panel{width:min(550px,100%);max-height:96dvh;overflow-y:auto;border:1px solid #bd9764;border-radius:19px;background:radial-gradient(ellipse at 50% 0%,#30424b,#142630 54%,#08151f);box-shadow:0 20px 70px #000,0 0 0 3px #0d1920;padding:16px;position:relative}
.wm-check-panel h2{margin:0 34px 4px 0;color:#f3dbaa;font-size:23px}.wm-check-panel p{margin:5px 0 13px;color:#d2c5ad}.wm-check-meta{display:flex;gap:9px;justify-content:space-between;color:#dfc29c;font:600 12px system-ui,sans-serif;margin:8px 0 15px}.wm-check-close{position:absolute;right:14px;top:12px;width:44px;height:44px;padding:0;border:1px solid #947953;border-radius:50%;color:#e6d5b4;background:#182b34;cursor:pointer}
.wm-match-board{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:20%;row-gap:10px;padding:7px 0 14px;touch-action:none}.wm-match-col{display:grid;gap:12px;z-index:1}.wm-match-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}.wm-match-prompt,.wm-match-answer{display:grid;place-items:center;min-height:61px;border:1px solid #8b7252;border-radius:12px;background:linear-gradient(155deg,#37474a,#162930);color:#f4ddad;font:700 22px Georgia,serif;box-shadow:inset 0 1px #e4c98833,0 3px 10px #0007;touch-action:none;user-select:none;cursor:pointer;padding:7px}.wm-match-prompt.selected{outline:3px solid #f4c66c;border-color:#f4d991}.wm-match-prompt.matched,.wm-match-answer.matched{border-color:#85b8a2;background:linear-gradient(150deg,#2d5551,#17362e);color:#daecd8}.wm-match-answer.wrong{animation:wm-wrong .24s ease}@keyframes wm-wrong{50%{border-color:#fd837a;background:#643a38}}.wm-match-guidance{font:12px/1.5 system-ui,sans-serif;color:#b9c6c4;text-align:center;min-height:20px}.wm-match-bar{height:5px;border-radius:8px;background:#172c31;overflow:hidden;margin:8px 0 4px}.wm-match-bar span{height:100%;width:0;display:block;background:#bc995f;transition:width .28s}
.wm-match-prompt:focus-visible,.wm-match-answer:focus-visible{outline:3px solid #f4cd79;outline-offset:2px}.wm-check-overlay [hidden]{display:none!important}
.wm-quick-equation{text-align:center;font:700 32px Georgia,serif;margin:14px 0;color:#f2d19c}.wm-quick-answers{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}.wm-quick-answers button{min-height:61px;border-radius:11px;border:1px solid #ba986a;background:linear-gradient(150deg,#354951,#142630);font:700 22px Georgia,serif;color:#f6e1b9;cursor:pointer}.wm-quick-answers button:focus-visible{outline:3px solid #e5cb85}.wm-quick-hint{text-align:center;font:13px/1.5 system-ui,sans-serif;color:#d1c5b2;margin-top:10px}
.wm-quick-answers button.wrong{border-color:#e17870;color:#eac8c0;background:#4c2933}
/* Search keeps its location illustration beside the question. */
.wm-search-panel{padding:12px}.wm-search-panel h2{font-size:20px;margin-bottom:8px}.wm-search-panel .wm-check-close{width:44px;height:44px;top:8px;right:9px}
.wm-search-panel .wm-check-meta{display:none}
.wm-search-clue{position:relative;overflow:hidden;border:1px solid #a88962;border-radius:10px;margin:0 0 9px;background:#14262e;color:#f9e7c4}
.wm-search-clue img{display:block;width:100%;height:clamp(75px,15vh,130px);object-fit:cover;object-position:50% 55%}
.wm-search-clue figcaption{color:#f9e7c4;padding:6px 9px;font:650 13px/1.3 system-ui,sans-serif;background:#11242dec}
.wm-search-panel .wm-quick-equation{margin:8px 0}.wm-search-panel .wm-quick-answers button{min-height:50px}
.wm-check-table{width:min(100%,450px);margin:0 auto 8px;aspect-ratio:400/183;background:#432b1c url('/assets/skill-oak-table.svg') center/cover;border-radius:9px;overflow:hidden}
.wm-check-table.wm-throw-host{min-height:0}.wm-check-table .wm-die-throw{inset:0}
.wm-throw-host{position:relative;min-height:clamp(124px,32vw,200px)}
.wm-throw-host>:not(.wm-die-throw){visibility:hidden!important;pointer-events:none!important}
.wm-die-throw{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;isolation:isolate;touch-action:none;z-index:2}
.wm-die-throw canvas{display:block;width:100%;max-width:480px;height:auto;aspect-ratio:400/183;background:#432a1c url('/assets/skill-oak-table.svg') center/cover;border-radius:9px;box-shadow:0 2px 12px #070403a8}
.wm-die-receipt{position:fixed;inset:max(12px,env(safe-area-inset-top)) 0 auto;margin:0 auto;z-index:2147483646;box-sizing:border-box;width:max-content;max-width:calc(100vw - 20px);padding:0 13px 0 0;border:1px solid #ad8053;border-radius:10px;color:#f1debe;background:#211b17;box-shadow:0 4px 16px #08060499;pointer-events:none;text-align:left;overflow:hidden;font:14px/1.3 Georgia,serif}
.wm-die-receipt:not([popover]),.wm-die-receipt:popover-open{display:flex;align-items:center;gap:10px}
.wm-die-inset{position:static;inset:auto;width:100%;max-width:none;min-height:82px;box-shadow:none;margin:9px auto 12px}
.wm-die-inset strong{font-size:13px!important}
.wm-story-actions button{min-height:44px;width:100%;padding:8px 13px;border:1px solid #c1a46a;border-radius:9px;background:#735735;color:#f8e5c3;font:700 16px Georgia,serif;cursor:pointer}
.wm-die-receipt canvas{flex:none;width:106px;height:82px;object-fit:cover}.wm-die-receipt strong{display:block;color:#ffdfae;font:bold 18px/1.15 Georgia,serif;margin:8px 0 0}
.wm-die-receipt details{font:12px/1.4 system-ui,sans-serif;text-align:left}.wm-die-receipt summary{display:list-item;cursor:pointer;pointer-events:auto;min-height:40px;padding:10px 0 4px;color:#e2c8a1;width:fit-content}.wm-die-receipt details p{margin:0 0 8px;color:#e9d9c1;max-width:225px}
@media(max-width:370px){.wm-check-panel{padding:12px}.wm-check-panel h2{font-size:20px}.wm-match-board{column-gap:15%}.wm-match-prompt,.wm-match-answer{min-height:55px;font-size:19px}}
/* The Night Witness keeps its original large, illustrated result. */
.wm-witness-outcome{background:#030910ee}
.wm-witness-panel .wm-witness-speed{margin:-6px 0 12px;color:#d1b57d;text-align:center;font:12px/1.5 system-ui,sans-serif}
.wm-witness-dice{text-align:center}
.wm-witness-art{width:min(350px,100%);aspect-ratio:4/3;margin:4px auto 13px;border:1px solid #b08a59;border-radius:13px;overflow:hidden;background:#000;box-shadow:0 14px 30px #000b,inset 0 0 0 2px #130e0d}
.wm-witness-art img{display:block;width:100%;height:100%;object-fit:contain}
.wm-witness-rolled{font:600 15px/1.7 system-ui,sans-serif;color:#f2d19c}
.wm-witness-bonus{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:8px auto}
.wm-witness-bonus span{padding:5px 10px;color:#f9dda8;border:1px solid #a0824e;border-radius:999px;background:#18282bdc;font:600 12px system-ui,sans-serif}
.wm-witness-line{font:700 23px Georgia,serif;color:#cbe4cb}
.wm-witness-line.fail{color:#eec8ae}
.wm-witness-detail{margin-top:5px;color:#c2cfcd;font:12px/1.5 system-ui,sans-serif}
.wm-witness-dice button{display:block;margin:15px auto 3px;padding:12px 21px;min-height:49px;border-radius:11px;border:1px solid #ecd191;color:#fff0c9;background:linear-gradient(150deg,#877044,#3a4b47);font:bold 14px system-ui,sans-serif;cursor:pointer}
.wm-witness-dice button:focus-visible,.wm-witness-panel .wm-check-close:focus-visible{outline:3px solid #f4cd79;outline-offset:2px}
@media(max-height:730px){.wm-witness-art{height:min(29dvh,210px);aspect-ratio:auto}.wm-witness-panel .wm-witness-speed{margin-bottom:8px}}
@media(prefers-reduced-motion:reduce){.wm-match-answer.wrong{animation:none}}`;
const tabletop='<div class="wm-check-table" aria-hidden="true"></div>';
let active=null;
function styleOnce(){if(document.querySelector('#wm-check-style'))return;const el=document.createElement('style');el.id='wm-check-style';el.textContent=css;document.head.append(el);}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function questions(){
 const products=new Map();
 for(let a=4;a<=9;a++)for(let b=5;b<=9;b++){
   const value=a*b;
   if(!products.has(value))products.set(value,{text:a+' × '+b,value});
 }
 return shuffle([...products.values()]).slice(0,3);
}
function bonusFor(mistakes,seconds){const accuracy=Math.max(0,3-mistakes),speed=seconds<=12?2:seconds<=25?1:0;return {accuracy,speed,total:accuracy+speed};}
function prepare(){styleOnce(); WillowmereDie.preload();}
function present(host,result,config,complete){styleOnce(); WillowmereDie.present(host,result,config,complete);}
function open(config){if(active && !active.close())return;prepare();if(config.witnessResult){const art=new Image();art.src='/assets/carved-d20-still.webp';}const pairs=questions(),answers=shuffle(pairs.map(p=>p.value));const answerIdx=answers.map(v=>pairs.findIndex(p=>p.value===v));const mask=document.createElement('div');mask.className='wm-check-overlay';mask.setAttribute('role','presentation');
 mask.innerHTML='<section class="wm-check-panel" role="dialog" aria-modal="true" aria-label="'+esc(config.title||'Skill check')+'"><button class="wm-check-close" aria-label="Cancel check">×</button><h2>✦ '+esc(config.title||config.skillName+' check')+'</h2><p>'+esc(config.description||'Match the three problems.')+'</p><div class="wm-check-meta"><span>Skill '+(config.skillBonus>=0?'+':'')+(config.skillBonus||0)+' · DC '+config.dc+'</span><span class="wm-check-timer">Ready?</span></div>'+tabletop+'<div class="wm-match-step"><div class="wm-match-guidance">Connect each question to its answer. Drag or tap.</div><div class="wm-match-board"><svg class="wm-match-lines" aria-hidden="true"></svg><div class="wm-match-col wm-questions">'+pairs.map((p,i)=>'<button class="wm-match-prompt" data-q="'+i+'" aria-label="Question '+(i+1)+': '+esc(p.text)+'">'+esc(p.text)+'</button>').join('')+'</div><div class="wm-match-col wm-answers">'+answers.map((n,i)=>'<button class="wm-match-answer" data-a="'+i+'" aria-label="Answer '+n+'">'+n+'</button>').join('')+'</div></div><div class="wm-match-bar"><span></span></div><div class="wm-match-guidance wm-match-status" role="status">3 pairs remaining</div></div></section>';
 if(config.sceneArt){
   const host=mask.querySelector('.wm-check-table'), art=document.createElement('img');
   art.src=config.sceneArt.src;art.alt=config.sceneArt.alt||'';
   art.style.cssText='display:block;width:100%;height:100%;object-fit:cover';
   host.removeAttribute('aria-hidden');host.append(art);
 }
 document.body.append(mask);const qs=[...mask.querySelectorAll('[data-q]')],as=[...mask.querySelectorAll('[data-a]')],svg=mask.querySelector('svg'),board=mask.querySelector('.wm-match-board'),timer=mask.querySelector('.wm-check-timer'),status=mask.querySelector('.wm-match-status');let matched=new Set(),mistakes=0,selected=-1,dragging=null,started=performance.now(),done=false,closed=false;
 const cleanup=[];function on(node,event,fn){node.addEventListener(event,fn);cleanup.push(()=>node.removeEventListener(event,fn));}
 function close(){if(done||closed)return false;closed=true;clearInterval(tick);cleanup.forEach(f=>f());mask.remove();if(active?.close===close)active=null;return true;}
 active={close};on(mask.querySelector('.wm-check-close'),'click',()=>{if(close())config.onCancel?.();});
 on(document,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(close())config.onCancel?.();}else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)){e.stopPropagation();}});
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
 const tick=setInterval(()=>{if(!done&&!closed){const secs=(performance.now()-started)/1000;timer.textContent=secs.toFixed(1)+'s · speed +'+(config.quickRules?(secs<=8?2:secs<=16?1:0):bonusFor(0,secs).speed);}},150);
 function completeMatching(){
   done=true; clearInterval(tick);
   const seconds=(performance.now()-started)/1000, b=bonusFor(mistakes,seconds);
   const skill=Number(config.skillBonus)||0;
   const roll=config.quickRules?null:1+Math.floor(Math.random()*20);
   const total=roll+skill+b.total;
   const result=config.quickRules?quickRoll(mistakes,seconds,skill,config.dc):
     {roll,skillBonus:skill,mathBonus:b.total,accuracyBonus:b.accuracy,speedBonus:b.speed,
      mistakes,elapsedSeconds:seconds,total,success:total>=Number(config.dc)};
   mask.querySelector('.wm-check-close').disabled=true;
   config.onRolled?.(result);
   const host=mask.querySelector('.wm-check-table');
   if(config.sceneArt){host.replaceChildren();host.setAttribute('aria-hidden','true');}
   present(host,result,config,()=>{
     if(config.witnessResult){
       const panel=mask.firstElementChild;
       mask.classList.add('wm-witness-outcome');panel.classList.add('wm-witness-panel');
       const {roll,skillBonus,mathBonus,accuracyBonus,speedBonus,total,success}=result;
       panel.querySelector('h2+p').textContent='Count its distant footsteps, then take your chance with the dice. Keep perfectly still if your hiding place holds.';
       timer.textContent='Math bonus +'+mathBonus;
       const view=document.createElement('div');view.className='wm-witness-dice';
       view.innerHTML='<div class="wm-witness-speed">Finish in 8s: speed +2 · 16s: +1 · Accuracy up to +2</div>'+
        '<div class="wm-witness-art"><img src="/assets/carved-d20-still.webp" alt="Deeply carved bronze die with violet runes"></div>'+
        '<div class="wm-witness-rolled">D20 · '+roll+' rolled</div>'+
        '<div class="wm-witness-bonus"><span>Accuracy +'+accuracyBonus+'</span><span>Speed +'+speedBonus+'</span></div>'+
        '<div class="wm-witness-line'+(success?'':' fail')+'" role="status">'+
          (success?'You slip into hiding. Stay still.':'A twig snaps. It heard you!')+'</div>'+
        '<div class="wm-witness-detail">'+roll+' (die) '+(skillBonus<0?'− ':'+ ')+Math.abs(skillBonus)+' (Hide) + '+mathBonus+
          ' (math) = '+total+' vs DC '+Number(config.dc)+'</div><button type="button">Continue</button>';
       panel.querySelector('.wm-check-table').remove();panel.querySelector('.wm-match-step').replaceWith(view);
       const next=view.querySelector('button'),dismiss=panel.querySelector('.wm-check-close');
       function go(){if(closed)return;done=false;close();config.onComplete?.(result);}
       dismiss.disabled=false;dismiss.setAttribute('aria-label','Close result');
       on(next,'click',go);on(dismiss,'click',go);
       on(document,'keydown',e=>{if(e.key==='Escape')go();});
       next.focus({preventScroll:true});
       return;
     }
     if(config.storyResult){
       const message=config.storyResult(result);
       const panel=mask.firstElementChild;
       panel.setAttribute('aria-label',message.title);
       const title=document.createElement('h2');title.textContent=message.title;
       const note=document.createElement('p');note.textContent=message.text;
       const slot=document.createElement('div');slot.dataset.wmHideRoll='';
       const actions=document.createElement('div');actions.className='wm-story-actions';
       const next=document.createElement('button');next.type='button';next.textContent=message.action||'Continue';
       actions.append(next);panel.replaceChildren(title,note,slot,actions);
       function go(){if(closed)return;done=false;close();config.onComplete?.(result);}
       on(next,'click',go);
       on(document,'keydown',e=>{if(e.key==='Escape')go();});
       next.focus({preventScroll:true});
       return;
     }
     done=false; close(); config.onComplete?.(result);
   });
 }
 mask.querySelector('[data-q]')?.focus();return {close};}
 function quickRoll(misses,seconds,skillBonus,dc){
  const accuracy=misses===0?2:0,speed=seconds<=8?2:seconds<=16?1:0,mathBonus=accuracy+speed;
  const roll=1+Math.floor(Math.random()*20),skill=Number(skillBonus)||0,total=roll+skill+mathBonus;
  return {roll,skillBonus:skill,mathBonus,accuracyBonus:accuracy,speedBonus:speed,misses,elapsedSeconds:seconds,total,success:total>=Number(dc)};
 }
 function openQuick(config){if(active && !active.close())return;prepare();
  const search=config.searchVisual;
  const searchFacts=[[6,7],[6,8],[6,9],[7,7],[7,8],[7,9],[8,8],[8,9],[9,9]];
  const fact=search&&searchFacts[Math.floor(Math.random()*searchFacts.length)];
  const question=fact?{text:fact[0]+' × '+fact[1],value:fact[0]*fact[1]}:questions()[0],correct=question.value;
  const options=shuffle([correct,correct+3+Math.floor(Math.random()*8),Math.max(1,correct-3-Math.floor(Math.random()*8))]);
  const mask=document.createElement('div');mask.className='wm-check-overlay';
  mask.innerHTML='<section class="wm-check-panel" role="dialog" aria-modal="true" aria-label="'+esc(config.title||'Charisma check')+'"><button class="wm-check-close" aria-label="Cancel check">×</button><h2>✦ '+esc(config.title||'Charisma check')+'</h2><p>'+esc(config.description||'Answer correctly to strengthen your question.')+'</p><div class="wm-check-meta"><span>'+esc(config.skillName||'Charisma')+' '+(config.skillBonus>=0?'+':'')+(config.skillBonus||0)+' · DC '+config.dc+'</span><span class="wm-check-timer">0s</span></div>'+(search?'':tabletop)+'<div class="wm-quick-step"><div class="wm-quick-equation">'+esc(question.text)+' = ?</div><div class="wm-quick-answers">'+options.map(n=>'<button data-answer="'+n+'">'+n+'</button>').join('')+'</div><div class="wm-quick-hint" role="status"></div></div></section>';
  const panel=mask.firstElementChild;
  if(search){
   panel.classList.add('wm-search-panel');
   config={...config,labels:['You spot something','Nothing found']};
   const clue=document.createElement('figure');clue.className='wm-search-clue';
   if(search.art){const painted=document.createElement('img');painted.src=search.art;painted.alt=search.alt||'';clue.append(painted);}
   const text=document.createElement('figcaption');text.textContent=search.clue;clue.append(text);
   panel.querySelector('h2+p').replaceWith(clue);
  }
  document.body.append(mask);let misses=0,started=performance.now(),closed=false,rolling=false;const cleanup=[];
  function on(node,event,fn){node.addEventListener(event,fn);cleanup.push(()=>node.removeEventListener(event,fn));}
  function close(){if(rolling||closed)return false;closed=true;clearInterval(tick);cleanup.forEach(fn=>fn());mask.remove();if(active?.close===close)active=null;return true;}
  active={close};on(mask.querySelector('.wm-check-close'),'click',()=>{if(close())config.onCancel?.();});
  on(document,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(close())config.onCancel?.();}});
  const tick=setInterval(()=>{if(!rolling&&!closed){const seconds=(performance.now()-started)/1000;mask.querySelector('.wm-check-timer').textContent=seconds.toFixed(1)+'s · speed +'+(seconds<=8?2:seconds<=16?1:0);}},150);
  mask.querySelectorAll('[data-answer]').forEach(btn=>on(btn,'click',()=>{
   if(rolling||closed)return;
   if(Number(btn.dataset.answer)!==correct){misses++;mask.querySelector('.wm-quick-hint').textContent='Not quite. Try another answer.';btn.classList.add('wrong');return;}
   rolling=true;clearInterval(tick);const seconds=(performance.now()-started)/1000;
   const result=quickRoll(misses,seconds,config.skillBonus,config.dc);
   mask.querySelector('.wm-check-close').disabled=true;
   config.onRolled?.(result);
   present(mask.querySelector('.wm-check-table, .wm-quick-step'),result,config,()=>{
     rolling=false; close(); config.onComplete?.(result);
   });
  }));
  mask.querySelector('[data-answer]')?.focus();return {close};
 }
 window.WillowmereSkillChallenge={open,openQuick,bonusFor,quickRoll,preload:prepare,present};
})();

;

/* sister-conversations.js */
/* The first question after the road encounter. Math and dice use the existing
   skill-check UI. Only the original quest handlers can record evidence. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereSisterTalk=api;
})(globalThis,function(root){
  'use strict';
  const label='Have you seen my sister?';
  const picture='/shop/compass-girl-memory-v1.svg';
  const speakers=Object.freeze({
    alden:['Alden','Which girl? I’ve seen a lot of faces at this door.','Tell him about the compass','Try Torren at the Worn Shield. He’d notice sturdy brasswork.','Ask about the healer’s notes','I keep names, not sketches. A compass is the clue you have.'],
    torren:['Torren','Tell me something she carried. I remember things better than faces.','Show him the brass compass','Try Alden at the Healer’s Cottage. Someone may have asked him for help.','Ask what he remembers','Travel clothes and tools tell me more than a face in the dark.'],
    mara:['Mara','A lot of girls sat at these tables before the dark. What was she carrying?','Describe the compass','I don’t know that compass. Alden kept track of people who needed help.','Ask about her guests','I remember the people who stayed. Most travelers never gave me their names.'],
    ilya:['Ilya','A face can slip away. I know how that feels. What do you still remember?','Tell him what the Shade took','I don’t know her. Try Alden. He remembers people even when they can’t help themselves.','Ask how he remembered','I kept going back to one thing I knew. Hold on to that compass.'],
    garrick:['Garrick','I watch roots, not faces. Was she carrying anything I’d notice?','Show him the compass','No, I’d remember that. Ask Torren. Brass catches his eye even in this dark.','Ask about the river path','I see travelers by the river. I can’t swear who they are from here.'],
    nell:['Nell','Who do you mean? I’ve seen plenty of girls pass that window.','Tell her what you remember','I’d ask Mara. People talk more freely once there’s a warm bowl in front of them.','Ask about the window','From up here I only see coats and lanterns. A face is too far away.'],
    librarian:['The Librarian','Do you have a name, or only a story about her?','Describe the memory','I can’t find her in my books without a name. Alden may remember the person, rather than the entry.','Ask about the old register','Water blurred the travelers’ register. I won’t guess at what it said.'],
    alchemist:['The Alchemist','Who do you mean? Many people used to come here for remedies.','Ask about a girl with a compass','I’m not ready to talk about her. Try another question, or come back a little later.','Look at his reaction','He looks toward the herb book, then quickly away.'],
    brina:['Brina','I see a lot of faces at the bread counter. What should I look for?','Tell her about the compass','An object might ring a bell. Start with the Alchemist; he used to see everyone.','Ask about her bakery','Help me set things right here, and I’ll have time to think about who came by.'],
    oren:['Oren','Your sister? Tell me what you remember. Don’t make me guess.','Hold up the compass','Try the Alchemist. He used to know who needed help on this side of the bridge.','Ask him about the well lane','People cut through here for water. All these tracks cross one another.'],
    edra:['Edra','I saw people coming and going. Which one do you mean?','Describe the girl’s compass','The Alchemist may know who crossed over. Ask him before you go looking down dark lanes.','Ask about the gate','When the lamps failed, I could only see as far as the first post.'],
    sella:['Sella','I saw cloaks and boots through my shutter. Can you tell me something more?','Describe what she carried','I don’t know her. Brina saw more travelers from the bakery than I did.','Ask what she could see','Only the road in front of my workshop. I won’t pretend I saw a face.'],
    nera:['Nera','I’m not the one you’re looking for. What did your sister carry?','Show her the compass','I don’t recognize it. Don’t let anyone tell you a stranger is your sister just because they look alike.','Ask what to trust','Trust what someone actually saw, not what the frightened neighbors guessed.'],
    wellNeighbors:['Neighbors at the well','Most people came for water. Which person are you looking for?','Show them the compass','I don’t recognize it. Oren spends more time here than any of us.','Ask who walks past','Travelers fill their bottles here before heading toward the gate.'],
    rowan:['Rowan','I was hiding in the hay. How would I know which girl you mean?','Ask if he saw a compass','I haven’t seen her. Ask Alden. He let people in even when everyone else barred their doors.','Ask about the hayloft','I can see the path between the boards. I can’t see people’s faces.']
  });
  const eligible=s=>!!(!s?.testKit&&s?.story?.compassMemoryTaken===true&&!s.story.memoryThief);
  // An armed replay keeps the story flags so required leads can remain usable.
  function optionalEligible(s,storage=root.localStorage,key=root.WillowmereProfiles?.saveKey()){
    return eligible(s)&&!(key&&root.WillowmereMemorySurprise?.read(storage,key));
  }
  const bonus=s=>Math.floor(((Number(s?.stats?.CHA)||10)-10)/2)+(Number(s?.skills?.Diplomacy)||0);
  const heading=id=>'Charisma · Ask '+speakers[id][0];
  function render(name,line,choices){
    const doc=root.document;
    if(!doc.getElementById('sister-talk-style')){
      const css=doc.createElement('style');css.id='sister-talk-style';
      css.textContent='.sister-talk{box-sizing:border-box;width:min(92vw,400px);max-height:88dvh;overflow:auto;padding:16px;border:1px solid #968056;border-radius:12px;background:#1a231e;color:#ffe9bb;font:16px/1.35 Georgia,serif}.sister-talk::backdrop{background:#090f0dc9}.sister-talk h2{margin:0 0 8px;font-size:23px}.sister-talk p{margin:10px 0}.sister-talk img{display:block;width:min(100%,240px);height:min(24dvh,180px);object-fit:contain;margin:auto}.sister-talk button{display:block;width:100%;margin-top:7px;min-height:44px;padding:7px;border:1px solid #a48d62;border-radius:6px;background:#30382c;color:#fff0c9;font:600 14px/1.2 system-ui;text-align:center}.sister-talk button:first-of-type{background:#665135}.sister-talk button:focus-visible{outline:2px solid #ffe4a0}';
      doc.head.append(css);
    }
    const dialog=doc.createElement('dialog');dialog.className='sister-talk';dialog.setAttribute('aria-label',name);
    const title=doc.createElement('h2');title.textContent=name;dialog.append(title);
    const art=doc.createElement('img');art.src=picture;art.alt='A girl in a green cloak holding a brass compass.';dialog.append(art);
    const text=doc.createElement('p');text.textContent=line;dialog.append(text);
    function exit(callback){
      if(!dialog.isConnected)return;
      dialog.close();dialog.remove();callback?.();
    }
    for(const [text,act] of choices){
      const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>exit(act);dialog.append(b);
    }
    dialog.addEventListener('keydown',e=>{if(/^Arrow|^[wasd]$/.test(e.key))e.stopPropagation();});
    dialog.addEventListener('cancel',e=>{e.preventDefault();exit(choices.at(-1)?.[1]);});
    doc.body.append(dialog);dialog.showModal();
  }
  function ask({id,read,close,back,lead}){
    const person=speakers[id];
    const available=lead?eligible:optionalEligible;
    if(!person||!available(read())||!root.WillowmereSkillChallenge)return false;
    const profileKey=root.WillowmereProfiles?.saveKey();
    const current=()=>root.WillowmereProfiles?.saveKey()===profileKey&&available(read());
    const [name,first,approach,fallback,question,detail]=person;
    function help(){if(current())render(name,detail,[['Back',back]]);}
    function inquire(){
      if(!current())return;
      root.WillowmereSkillChallenge.openQuick({
        title:heading(id),description:'Solve one math question, then roll.',skillName:'Charisma',
        skillBonus:bonus(read()),freshDialogSelector:'.sister-talk button',dc:10,labels:['They answer','They hesitate'],
        onComplete:result=>{
          if(!current())return;
          if(result.success&&lead){lead();return;}
          if(result.success){render(name,fallback,[[question,help],['Back',back]]);return;}
          render(name,first,[['Try Charisma again',inquire],['Talk about something else',back]]);
        },
        onCancel:()=>{if(current())prompt();}
      });
    }
    function prompt(){if(current())render(name,first,[[approach+' · Charisma',inquire],['Back',back]]);}
    close?.();prompt();return true;
  }
  return Object.freeze({label,eligible,optionalEligible,speakers,heading,bonus,ask});
});

;

/* sluice-warden/model.js */
/* Two-column match combat is independent of the normal battle engine. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereSluice=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const HITS=4,PHASES=2,authentic=new WeakSet();
 const deck=[
  [[3,4],[3,5],[4,4],[3,7],[4,6],[5,5],[3,9],[4,7],[5,6],[6,6],[4,8],[5,9]],
  [[5,7],[6,7],[6,8],[7,7],[6,9],[7,8],[7,9],[8,8],[8,9],[9,9],[6,11],[7,11]]
 ];
 function canEnter(s){
  return !!(s?.story?.sluiceWardenDefeated||(s?.story?.gardenRootsComplete&&s?.inventory?.millRootToken));
 }
 function mix(a,rng){
  for(let j=a.length-1;j>0;j--){const k=Math.min(j,Math.floor(rng()*(j+1)));[a[j],a[k]]=[a[k],a[j]];}
  return a;
 }
 function create(rng=Math.random){
  let s={phase:1,hits:0,matched:0,done:false,ready:false,selected:null,equations:[],products:[]},queue=[];
  function deal(){
   s.equations=queue.splice(0,3);s.products=mix(s.equations.map(x=>x.value),rng);
  }
  function begin(){
   if(s.ready||s.done)return false;
   queue=mix(deck[s.phase-1].map(([a,b])=>({a,b,value:a*b})),rng);
   deal();s.ready=true;return true;
  }
  function snapshot(){return {...s,selected:s.selected?{...s.selected}:null,equations:s.equations.map(x=>({...x})),products:[...s.products]};}
  function pick(side,value){
   if(!s.ready||s.done||!['equation','product'].includes(side)||
     !(side==='equation'?s.equations.some(e=>e.value===value):s.products.includes(value)))return {kind:'ignore'};
   if(!s.selected||s.selected.side===side){
    s.selected=s.selected?.value===value?null:{side,value};
    return {kind:'select'};
   }
   const previous=s.selected;s.selected=null;
   if(previous.value!==value)return {kind:'wrong',attempt:[previous,{side,value}]};
   s.hits++;s.matched++;
   if(s.hits===HITS){
    s.equations=[];s.products=[];s.ready=false;
    if(s.phase===PHASES){s.done=true;return {kind:'victory'};}
    s.phase++;s.hits=0;
    return {kind:'phase'};
   }
   // New equations and answers arrive together. Adding just one of each
   // gave their match away without requiring a calculation.
   deal();
   return {kind:'strike'};
  }
  function clear(){s.selected=null;}
  const controller=Object.freeze({begin,snapshot,pick,clear});
  authentic.add(controller);return controller;
 }
 function claim(save,battle){
  if(!canEnter(save)||save?.testKit||!authentic.has(battle)||!battle.snapshot().done||battle.snapshot().matched!==HITS*PHASES)return 'ineligible';
  if(save.story?.sluiceWardenDefeated)return 'already';
  save.story=save.story||{};save.inventory=save.inventory||{};
  save.story.sluiceWardenDefeated=true;save.inventory.sluiceSeal=true;
  return 'earned';
 }
 return Object.freeze({HITS,PHASES,canEnter,create,claim});
});

;

/* badges/progress.js */
/* Monotonic, profile-local badge progress. Callers choose the current slot. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereBadgeProgress=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const tables=[3,4,5,6,7,8,9];
 const sluiceId='mill-gatekeeper',riderId='west-trail-rider';
 // The seal and win already persist in older builds. Keep new UI state outside
 // badgeBook, whose older writers drop badge IDs they do not recognize.
 const hasSluice=save=>save.story?.sluiceWardenDefeated===true&&save.inventory?.sluiceSeal===true;
 const horses=['bracken','ripple','ember'];
 function riderCount(save){
  const herd=save.story?.westHerd;
  if(herd?.started!==true||!Array.isArray(herd.home))return 0;
  const safe=horses.filter(id=>herd.home.includes(id)).length;
  return safe+Number(safe===3&&herd.trained===true);
 }
 const milestones=new Map([
  [sluiceId,{key:'millGatekeeperBadge',count:s=>Number(hasSluice(s)),goal:1}],
  [riderId,{key:'westTrailRiderBadge',count:riderCount,goal:4}]
 ]);
 const won=(s,m)=>m.count(s)>=m.goal;
 function clearMilestonePins(s,except){
  let changed=false;
  for(const [id,m] of milestones)if(id!==except&&s[m.key]?.pinned===true){
   s[m.key]={...s[m.key],pinned:false};
   changed=true;
  }
  return changed;
 }
 const catalog=Object.freeze([
  {id:'riddlekeeper',name:'Riddlekeeper',kind:'Story',goal:3,description:'Solve three different Moth riddles.'},
  {id:'friend-of-moth',name:'Friend of Moth',kind:'Story',goal:1,description:'Free Moth in the Healer’s Cottage.'},
  {id:'thread-hunter',name:'Thread Hunter',kind:'Story',goal:1,description:'Follow all three ribbon trails with cured Moth.'},
  {id:'garden-cartographer',name:'Garden Cartographer',kind:'Story',goal:1,description:'Recover the survey sketch from the Alchemist’s Workshop.'},
  {id:'sevens-scout',name:'Sevens Scout',kind:'Math',goal:5,description:'Answer five different facts in the sevens table.'},
  {id:'table-explorer',name:'Table Explorer',kind:'Math',goal:7,description:'Answer a fact from each table, 3 through 9.'},
  {id:'roadwarden',name:'Roadwarden',kind:'Battle',goal:3,description:'Defeat three different kinds of roaming creatures.'},
  {id:'bellbreaker',name:'Bellbreaker',kind:'Battle',goal:3,description:'Block three heavy strikes from the Bellwraith or its echo. Timed or untimed.'},
  {id:sluiceId,name:'Mill Gatekeeper',kind:'Battle',goal:1,description:'Open the water gate beneath the Old Mill.'},
  {id:riderId,name:'West Trail Rider',kind:'Story',goal:4,description:'Bring all three horses home. Finish the riding lesson.',picture:'/badges/west-trail-rider.svg'},
  {id:'village-regular',name:'Village Regular',kind:'Streak',goal:5,localOnly:true,picture:'/badges/village-regular.svg',
    description:'Light five lanterns in one Monday–Sunday week.'},
  ...[[3,'Candle Keeper'],[7,'Lantern Bearer'],[14,'Dawn Warden']].map(([goal,name])=>({
    id:'six-win-'+goal,name,kind:'Streak',goal,picture:'/badges/six-win-'+goal+'.svg',
    description:'Defeat six enemies a day for '+goal+' days in a row.'
  }))
 ].map(Object.freeze));
 const ids=new Set(catalog.map(x=>x.id).filter(id=>!milestones.has(id))),storyIds=new Set(['friend-of-moth','garden-cartographer','thread-hunter']);
 const riddleIds=new Set(['bell','whiskers','candle','comb','footprints']);
 const foes=new Set(['slime','rat','beetle','crow','hound','veilmoth','briar-revenant']);
 const list=value=>Array.isArray(value)?value:[];
 const solvedRiddles=save=>[...new Set(list(save.story?.mothRiddlesSolved).filter(x=>riddleIds.has(x)))];
 function clean(save){
  const old=save.badgeBook||{};
  const valid=list(old.facts).filter(x=>typeof x==='string'&&/^[3-9]x[3-9]$/.test(x));
  return {facts:[...new Set(valid.map(x=>x.split('x').sort().join('x')))],foes:[...new Set(list(old.foes).filter(x=>foes.has(x)))],
    blocks:Math.max(0,Math.min(3,Math.floor(Number(old.blocks)||0))),
    earned:[...new Set(list(old.earned).filter(x=>ids.has(x)))],seen:[...new Set(list(old.seen).filter(x=>ids.has(x)))],
    testStory:[...new Set(list(old.testStory).filter(x=>storyIds.has(x)))],
    pinned:ids.has(old.pinned)?old.pinned:null};
 }
 const factPairs=state=>state.facts.map(x=>x.split('x').map(Number));
 const foundSevens=state=>new Set(factPairs(state).filter(pair=>pair.includes(7)).map(([a,b])=>a===7?b:a));
 const foundTables=state=>new Set(factPairs(state).flat());
 function count(state,id,save){
  if(id==='village-regular'){
   if(state.earned.includes(id)||save.sixWinStreak?.regularEarned)return 5;
   const week=globalThis.WillowmereSixWin?.status(save);
   return week?.regularEarned?5:week?.weeklyDays||0;
  }
  if(id.startsWith('six-win-'))return save.sixWinStreak?.best || 0;
  if(id==='riddlekeeper')return solvedRiddles(save).length;
  if(storyIds.has(id))return Number(state.earned.includes(id));
  if(id==='sevens-scout')return foundSevens(state).size;
  if(id==='table-explorer')return foundTables(state).size;
  if(id==='roadwarden')return state.foes.length;
  if(id==='bellbreaker')return state.blocks;
  return 0;
 }
 function earned(state,save){
  for(const item of catalog)if(!milestones.has(item.id)&&!state.earned.includes(item.id)&&count(state,item.id,save)>=item.goal)state.earned.push(item.id);
 }
 function migrate(s,state){
  if(s.testKit)return;
  const facts={'thread-hunter':!!s.story?.mothThreadHuntWon,'friend-of-moth':!!s.story?.healerCatFreed,'garden-cartographer':!!s.story?.alchemistWorkshopComplete&&!!s.inventory?.gardenSurveySketch};
  for(const [id,yes] of Object.entries(facts))if(yes&&!state.testStory.includes(id)&&!state.earned.includes(id))state.earned.push(id);
 }
 function update(save,change){
  const state=clean(save);migrate(save,state);
  change(state);earned(state,save);
  if(JSON.stringify(save.badgeBook)===JSON.stringify(state))return false;
  save.badgeBook=state;return true;
 }
 function sync(save){
  const changed=update(save,()=>{});
  return (save.badgeBook.pinned?clearMilestonePins(save):false)||changed;
 }
 function story(save,id){
  if(!storyIds.has(id))return false;
  return update(save,state=>{
   if(save.testKit){if(!state.earned.includes(id)&&!state.testStory.includes(id))state.testStory.push(id);return;}
   state.testStory=state.testStory.filter(x=>x!==id);
   if(!state.earned.includes(id))state.earned.push(id);
  });
 }
 function riddle(save,id){
  if(save.testKit||!riddleIds.has(id))return false;
  const solved=solvedRiddles(save);
  if(solved.includes(id))return false;
  (save.story||(save.story={})).mothRiddlesSolved=[...solved,id];
  sync(save);return true;
 }
 function math(save,a,b){
  if(save.testKit||!tables.includes(a)||!tables.includes(b))return false;
  return update(save,state=>{const key=[a,b].sort().join('x');if(!state.facts.includes(key))state.facts.push(key);});
 }
 function roamWin(save,foe,eligible){
  if(save.testKit||!eligible||!foes.has(foe))return false;
  return update(save,state=>{if(!state.foes.includes(foe))state.foes.push(foe);});
 }
 function shield(save){
  return !save.testKit&&update(save,state=>{state.blocks=Math.min(3,state.blocks+1);});
 }
 function pin(save,id){
  const milestone=milestones.get(id);
  if(milestone){
   if(!won(save,milestone)||(id===riderId&&save.testKit&&!save[milestone.key]?.seen&&!save[milestone.key]?.pinned))return false;
   const changed=update(save,st=>{st.pinned=null;});
   const cleared=clearMilestonePins(save,id);
   if(save[milestone.key]?.pinned===true)return changed||cleared;
   save[milestone.key]={...save[milestone.key],pinned:true};
   return true;
  }
  const state=clean(save);migrate(save,state);
  if(id!==null&&!state.earned.includes(id))return false;
  const changed=update(save,st=>{st.pinned=id;});
  return clearMilestonePins(save)||changed;
 }
 function reveal(save,id){
  if(save.testKit)return false;
  const milestone=milestones.get(id);
  if(milestone){
   if(!won(save,milestone)||save[milestone.key]?.seen===true)return false;
   save[milestone.key]={...save[milestone.key],seen:true};
   return true;
  }
  return update(save,state=>{if(state.earned.includes(id)&&!state.seen.includes(id))state.seen.push(id);});
 }
 // The existing roster consumes the shared view. Local collections opt into local-only medals.
 function describe(save,includeLocal=false){
  const state=clean(save);migrate(save,state);earned(state,save);
  const earnedMilestones=[...milestones.keys()].filter(id=>{
   const m=milestones.get(id);
   return won(save,m)&&(id!==riderId||!save.testKit||save[m.key]?.seen||save[m.key]?.pinned);
  });
  const ids=[...state.earned,...earnedMilestones];
  const pending=save.testKit?[]:ids.filter(id=>{
   const m=milestones.get(id);
   return m?save[m.key]?.seen!==true:!state.seen.includes(id);
  });
  return {nextReveal:pending[0]||null,pending,
    pinned:state.earned.includes(state.pinned)?state.pinned:earnedMilestones.find(id=>save[milestones.get(id).key]?.pinned===true)||null,
    items:catalog.filter(item=>includeLocal||!item.localOnly).map(item=>{
     const m=milestones.get(item.id);
     return m?{...item,count:Math.min(item.goal,m.count(save)),earned:earnedMilestones.includes(item.id)}:
      {...item,count:Math.min(item.goal,count(state,item.id,save)),earned:state.earned.includes(item.id)};
    })};
 }
 function missing(save,id){
  const state=clean(save);
  if(id==='sevens-scout')return tables.filter(n=>!foundSevens(state).has(n)).map(n=>[7,n]);
  if(id==='table-explorer')return tables.filter(n=>!foundTables(state).has(n)).map(n=>[n,n===3?4:3]);
  return [];
 }
 return Object.freeze({catalog,sync,story,riddle,math,roamWin,shield,pin,reveal,describe,missing});
});

;
