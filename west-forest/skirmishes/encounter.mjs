import '/assets/hero-training.js';
import '/combat/victory-rewards.js';
import { newQuestion, checkQuestion } from './rules.mjs?v=two-seals1';

// Visual number model: each little constellation contains exactly ten sparks.
function swarm(tens,ones){
  let html='';
  for(let i=0;i<tens*10+ones;i++){
    const k=Math.floor(i/10),j=i%10,theta=j*2.39996+k*.28,rad=1.2*Math.sqrt(j);
    const x=12+k%5*18+Math.cos(theta)*rad, y=72+Math.floor(k/5)*12+Math.sin(theta)*rad*1.35;
    html+='<i style="left:'+x.toFixed(2)+'%;top:'+y.toFixed(2)+'%;--t:'+((i*67)%1700)+'ms"></i>';
  }
  return html;
}
const url=file=>new URL(file,import.meta.url).href;
const info={
  rootlurker:{name:'Rootlurker',art:'rootlurker.svg',description:'A moss-backed beast pushes through the roots.',prompt:'Choose the seal for the clearing’s area.',miss:'Roots break the seal. Multiply the two sides.',won:'The seal holds. The roots let go.'},
  'lantern-thief':{name:'Lantern Thief',art:'lantern-thief.svg',description:'A moth with vast leaf wings steals fireflies.',prompt:'Light the jar with the sparks left.',miss:'The thief snuffs your jar. Try again.',won:'The jar flares. The thief takes flight.'}
};
// Lazy encounter styles ship with this module. The old standalone sheet stays
// available for tabs on a cached release, but loading it no longer delays paint.
const encounterStyle=String.raw`
.fsk-dialog{--ink:#f3e8ca;--sub:#cebf9d;--rim:#675b43;--leaf:#9daa7d;box-sizing:border-box;color:var(--ink);color-scheme:dark;background:#10130f;border:1px solid var(--rim);width:min(100vw - 12px,460px);max-width:calc(100vw - 8px);max-height:calc(100dvh - 12px);padding:0;overflow:auto;overscroll-behavior:contain;border-radius:6px;box-shadow:0 8px 64px #050805;font:500 16px/1.25 system-ui,sans-serif;isolation:isolate}
.fsk-dialog:not([open]){display:none}
.fsk-dialog::backdrop{background:#050706dc}
.fsk-dialog *{box-sizing:border-box}
.fsk-dialog header{position:relative;display:block;text-align:left;min-height:62px;padding:9px 86px 10px 15px;background:linear-gradient(100deg,#232b22,#111710 78%);border-bottom:1px solid #494736}
.fsk-dialog header span{color:#b7bb94;font:700 10px/1 system-ui,sans-serif;letter-spacing:.19em}
.fsk-dialog h2{margin:3px 0 0;color:#f2e7c9;font:600 clamp(22px,6vw,30px)/1.02 Georgia,serif;letter-spacing:.02em}
.fsk-dialog button{touch-action:manipulation;cursor:pointer;min-width:44px;min-height:44px;padding:4px 10px;margin:0;border:1px solid #857653;border-radius:4px;color:#f2e9ce;background:linear-gradient(#34392b,#24281f);font:600 15px/1.15 system-ui,sans-serif;box-shadow:inset 0 1px #f9e8a919}
.fsk-dialog button:disabled{opacity:.38;cursor:default}
.fsk-dialog :focus-visible{outline:2px solid #f1d796;outline-offset:2px}
.fsk-dialog .fsk-away{position:absolute;right:7px;top:8px;color:#d9cdb4;border:0;background:none;box-shadow:none;font-size:14px}
.fsk-dialog [hidden]{display:none!important}
.fsk-dialog .fsk-art{position:relative;isolation:isolate;overflow:hidden;margin:0;width:100%;height:clamp(128px,29svh,260px);background:#151a14}
.fsk-dialog .fsk-art img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 40%;transform-origin:50% 60%}
.fsk-dialog .fsk-art:not([data-paint=ready]){background:radial-gradient(ellipse at 57% 17%,#67583e55,transparent 62%),radial-gradient(ellipse at 26% 100%,#222c20,#10150f 76%)}
.fsk-dialog .fsk-art:not([data-paint=ready]) img{opacity:0}
.fsk-dialog .fsk-art figcaption{position:absolute;z-index:2;left:12px;right:12px;top:50%;transform:translateY(-50%);text-align:center;color:#dacbaa;font:italic 16px/1.3 Georgia,serif;pointer-events:none}
.fsk-dialog .fsk-art[data-paint=ready] figcaption{display:none}
.fsk-dialog .fsk-art:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(0deg,#10130f 0,transparent 18%,transparent 90%,#09100850)}
.fsk-dialog section{padding:6px 15px 15px;position:relative}
.fsk-dialog .fsk-prompt{margin:0 0 10px;text-align:center;font:600 clamp(16px,4.6vw,21px)/1.22 Georgia,serif;color:var(--ink);text-wrap:balance;min-height:1.22em}
.fsk-dialog .fsk-board{display:grid;gap:10px}
.fsk-dialog .fsk-clearing{display:grid;place-items:center;padding:23px 38px 10px;background:linear-gradient(125deg,#20271d,#12170f);border:1px solid #494c39;border-radius:4px}
.fsk-dialog .fsk-grid{position:relative;width:min(100%,calc(var(--w) * 17px));aspect-ratio:var(--w)/var(--h);max-height:140px;outline:2px solid #bcb390;outline-offset:1px;background-color:#343f2d;background-size:calc(100%/var(--w)) 100%,100% calc(100%/var(--h));box-shadow:0 0 11px #c7d3a215}
.fsk-dialog[data-phase=miss] .fsk-grid{background-image:linear-gradient(90deg,#c7c59d70 1px,transparent 1px),linear-gradient(#c7c59d70 1px,transparent 1px)}
.fsk-dialog .fsk-grid i{pointer-events:none;position:absolute;inset:0;background:radial-gradient(ellipse at 0 0,#ccd8a51c,transparent 64%)}
.fsk-dialog .fsk-grid b{position:absolute;font:bold 22px/1 Georgia,serif;color:#f7eac1}
.fsk-dialog .fsk-grid .fsk-w{left:50%;bottom:calc(100% + 2px);transform:translateX(-50%)}
.fsk-dialog .fsk-grid .fsk-h{right:calc(100% + 8px);top:50%;transform:translateY(-50%)}
.fsk-dialog .fsk-stones{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.fsk-dialog .fsk-stone{position:relative;touch-action:none;font:bold 26px/1 Georgia,serif;background:linear-gradient(150deg,#43483d,#262a26);border-color:#817d67;border-radius:12px 4px 11px 5px;text-shadow:0 2px 2px #060a07}
.fsk-dialog .fsk-stone.fsk-withered{border-color:#8f4d35;color:#d1a688}
.fsk-dialog.fsk-aim .fsk-grid{outline-color:#f5dc83;box-shadow:0 0 13px #e7bf673f}
.fsk-dialog .fsk-history{display:flex;align-items:center;justify-content:space-around;gap:5px;padding:6px;background:#221d17;border:1px solid #62523d;border-radius:4px}
.fsk-dialog .fsk-history>div{min-width:47px;text-align:center}
.fsk-dialog .fsk-history small{display:block;color:#dcc6a6;font:600 12px/1.2 system-ui,sans-serif}
.fsk-dialog .fsk-history b{font:600 27px/1 Georgia,serif;color:#f3d79f}
.fsk-dialog .fsk-history>span{color:#b69f7a;font:20px Georgia}
.fsk-dialog .fsk-groups{display:grid;gap:5px}
.fsk-dialog .fsk-group{margin:0;padding:2px 6px 5px;border:1px solid #554c3a;min-width:0;border-radius:4px}
.fsk-dialog .fsk-group legend{padding:0 5px;color:#d8c5a1;font:600 13px/1.1 system-ui,sans-serif}
.fsk-dialog .fsk-count{display:flex;align-items:center;gap:7px}
.fsk-dialog .fsk-step{width:44px;padding:0;color:#e5cfaa;background:#302b23;font:24px/1 Georgia,serif}
.fsk-dialog .fsk-lights{position:relative;flex:1;min-width:0}
.fsk-dialog .fsk-lights label{display:flex;align-items:center;gap:6px}
.fsk-dialog output{min-width:16px;color:#f1d49c;font:600 20px Georgia}
.fsk-dialog input[type="range"]{margin:0;display:block;min-width:0;width:100%;height:31px;touch-action:pan-y;accent-color:#dab67c}
.fsk-dialog .fsk-beads{display:grid;grid-template-columns:repeat(9,1fr);align-items:center;gap:4px;margin-left:22px}
.fsk-dialog .fsk-beads i{display:block;height:5px;background:#4c473b;border-radius:3px}
.fsk-dialog .fsk-beads i.lit{background:#efc974;box-shadow:0 0 5px #f1b54572}
.fsk-dialog .fsk-primary{width:100%;background:linear-gradient(#4f4632,#332e23)}
.fsk-dialog .fsk-fx{position:absolute;pointer-events:none;inset:0;opacity:0}
.fsk-dialog .fsk-fx:before{content:"";position:absolute;left:50%;top:60%;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;border:2px solid #ced5a4;box-shadow:0 0 18px #a6b59188}
.fsk-dialog.lantern-thief .fsk-fx:before{width:5px;height:5px;border:none;background:#ffe3ad;box-shadow:0 0 14px 4px #ffc874bd,-22px 14px 4px #edbc6c,34px 4px 3px #ffdf98,-17px -25px 3px #d89e51,12px -18px 5px #ffcf7c,19px 18px 5px #deb26b}
.fsk-dialog.rootlurker[data-phase=miss] .fsk-art img{animation:fsk-lunge .47s ease-out}
.fsk-dialog.lantern-thief[data-phase=miss] .fsk-art img{animation:fsk-wings .8s ease-out}
.fsk-dialog[data-phase=won] .fsk-art img{animation:fsk-recoil .7s ease-out forwards}
.fsk-dialog[data-phase=advance] .fsk-fx,.fsk-dialog[data-phase=won] .fsk-fx{animation:fsk-seal .8s ease-out}
.fsk-dialog.lantern-thief[data-phase=advance] .fsk-fx,.fsk-dialog.lantern-thief[data-phase=won] .fsk-fx{animation:fsk-flight 1s ease-out}
.fsk-dialog[data-phase=won] .fsk-prompt{color:#ead6a2}
@keyframes fsk-lunge{15%{transform:scale(1.11) translateY(3%)}48%{transform:scale(1.03) translateX(-1.7%)}}
@keyframes fsk-wings{20%{transform:scale(1.07) rotate(-1.4deg);filter:brightness(.65)}48%{transform:scale(1.035) rotate(1deg)}}
@keyframes fsk-recoil{30%{transform:scale(1.05);filter:brightness(1.12)}100%{filter:brightness(.65)}}
@keyframes fsk-seal{10%{opacity:.9;transform:scale(.55)}90%{opacity:.2;transform:scale(5.5)}}
@keyframes fsk-flight{5%{opacity:1;transform:translateY(28%) scale(.8)}70%{opacity:.8;transform:translate(-5%,-20%) scale(2.2)}100%{opacity:0;transform:translate(5%,-44%) scale(2.6)}}
@media(max-height:700px){.fsk-dialog .fsk-art{height:clamp(106px,23svh,161px)}.fsk-dialog section{padding:5px 10px 9px}.fsk-dialog .fsk-board{gap:7px}.fsk-dialog .fsk-grid{width:min(100%,calc(var(--w) * 13px))}}
@media(prefers-reduced-motion:reduce){.fsk-dialog *{animation:none!important;scroll-behavior:auto!important}}
.fsk-dialog .fsk-swarm{position:absolute;inset:0;z-index:1;pointer-events:none}
.fsk-dialog .fsk-swarm i{position:absolute;width:2px;height:2px;background:#fff2c2;border-radius:50%;box-shadow:0 0 4px 1px #ffc475,0 0 11px #d9a326;animation:fsk-glimmer 2s ease-in-out infinite alternate;animation-delay:calc(0ms - var(--t))}
@keyframes fsk-glimmer{0%{opacity:.62;transform:translate(-1px,1px)}100%{opacity:1;transform:translate(1px,-2px)}}
.fsk-dialog .fsk-lights input[type="range"]{appearance:none;-webkit-appearance:none;background:transparent;padding:0;border:0;cursor:pointer;min-height:36px}
.fsk-dialog .fsk-lights input::-webkit-slider-runnable-track{height:5px;border-radius:3px;background:linear-gradient(#aa9062,#51402f 58%,#302419);box-shadow:0 1px 2px #050504}
.fsk-dialog .fsk-lights input::-moz-range-track{height:5px;border-radius:3px;background:linear-gradient(#aa9062,#51402f 58%,#302419)}
.fsk-dialog .fsk-lights input::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:17px;height:22px;margin-top:-9px;border-radius:6px;border:1px solid #af9566;background:linear-gradient(115deg,#6a5034,#b39a65 28%,#74603c 55%,#58432c);box-shadow:1px 2px 3px #080907}
.fsk-dialog .fsk-lights input::-moz-range-thumb{width:17px;height:22px;border-radius:6px;border:1px solid #af9566;background:linear-gradient(115deg,#6a5034,#b39a65 28%,#74603c 55%,#58432c)}
.fsk-dialog .fsk-clearing{background:linear-gradient(120deg,#171b10d9,#121610d4),url("${url(info.rootlurker.art)}") center 85% / 110% auto no-repeat}
@media(prefers-reduced-motion:reduce){.fsk-dialog .fsk-swarm i{animation:none}}
`;
let serial=0,active=null;
function styles(){
  if(document.querySelector('style[data-forest-skirmish-css]'))return;
  const style=document.createElement('style');
  style.dataset.forestSkirmishCss='';
  style.textContent=encounterStyle;
  document.head.append(style);
}
/**
 * No save, reward, terrain, music or routing writes. The host owns all of them.
 * The returned handle remains usable until close; one modal at a time.
 * onFinish fires exactly once after the result or safe retreat.
 * A supplied aborted signal or an existing active session returns null.
 */
export function openForestSkirmish({kind,onWin=()=>null,onFinish=()=>{},signal,rng=Math.random,mount=document.body}={}){
  if(!Object.hasOwn(info,kind))throw new TypeError('Unknown forest skirmish');
  if(active||signal?.aborted)return null;
  styles();
  let q=newQuestion(kind,rng),round=1;
  const f=info[kind],d=document.createElement('dialog'),id='fsk-'+(++serial);
  d.className='fsk-dialog '+kind;d.setAttribute('aria-labelledby',id+'-title');d.setAttribute('aria-describedby',id+'-prompt');
  let settled=false,phase='play',tries=0,tens=0,ones=0,aim=null,drag=null;
  const prev=document.activeElement;
  const btn=(action,label,cls='',extra='')=>'<button type="button" class="'+cls+'" data-act="'+action+'" '+extra+'>'+label+'</button>';
  const longButton=(v)=>btn('seal',''+v,'fsk-stone','data-value="'+v+'" aria-label="Seal '+v+' square paces"');
  function area(){
    return '<div class="fsk-clearing" role="img" aria-label="Clearing: '+q.across+' paces across and '+q.deep+' paces deep"><div style="--w:'+q.across+';--h:'+q.deep+'" class="fsk-grid"><b class="fsk-w">'+q.across+'</b><b class="fsk-h">'+q.deep+'</b><i></i></div></div>'+
      '<div class="fsk-stones" aria-label="Choose a seal">'+q.choices.map(longButton).join('')+'</div>';
  }
  function lantern(label,key){
    return '<fieldset class="fsk-group"><legend>'+label+'</legend><div class="fsk-count">'+btn('minus','−','fsk-step','data-key="'+key+'" aria-label="Remove one '+(key==='tens'?'bundle':'spark')+'"')+
      '<div class="fsk-lights"><label><output data-out="'+key+'">0</output><input type="range" data-key="'+key+'" min="0" max="9" value="0" aria-label="'+label+'"></label><div class="fsk-beads" aria-hidden="true">'+Array.from({length:9},()=>'<i></i>').join('')+'</div></div>'+
      btn('plus','+','fsk-step','data-key="'+key+'" aria-label="Add one '+(key==='tens'?'bundle':'spark')+'"')+'</div></fieldset>';
  }
  function subtraction(){
    return '<div class="fsk-history"><div><small>Swarm</small><b>'+q.total+'</b></div><span aria-hidden="true">−</span><div><small>Stolen</small><b>'+q.stolen+'</b></div><span aria-hidden="true">→</span><div class="fsk-jar"><small>In jar</small><b data-total>0</b></div></div>'+
    '<div class="fsk-groups">'+lantern('Bundles of 10','tens')+lantern('Loose sparks','ones')+'</div>'+btn('flash','Raise the lantern','fsk-primary');
  }
  function controls(){return kind==='rootlurker'?area():subtraction();}
  d.innerHTML='<div class="fsk-card"><header><span data-fsk-round>1 OF 2</span><h2 id="'+id+'-title">'+f.name+'</h2>'+btn('retreat','Retreat','fsk-away')+'</header>'+
    '<figure class="fsk-art" data-paint="pending"><figcaption aria-hidden="true">Something moves in the dark.</figcaption><img decoding="async" src="'+url(f.art)+'" alt="'+f.description+'"><div class="fsk-swarm" aria-hidden="true"></div><div class="fsk-fx" aria-hidden="true"></div></figure>'+
    '<section><p role="status" aria-live="polite" id="'+id+'-prompt" class="fsk-prompt">'+f.prompt+'</p><div class="fsk-board">'+controls()+'</div></section></div>';
  const one=s=>d.querySelector(s),board=one('.fsk-board'),hint=one('.fsk-prompt');
  const art=one('.fsk-art'), picture=art.querySelector('img');
  const updatePaint=()=>{
    if(!picture.complete)return;
    art.dataset.paint=picture.naturalWidth?'ready':'missing';
    if(!picture.naturalWidth)art.querySelector('figcaption').textContent='The creature stays in shadow.';
  };
  picture.addEventListener('load',updatePaint,{once:true});
  picture.addEventListener('error',updatePaint,{once:true});
  updatePaint();
  function updateJar(){
    for(const [key,n] of [['tens',tens],['ones',ones]]){
      const slider=one('input[data-key="'+key+'"]');
      slider.value=String(n);one('[data-out="'+key+'"]').textContent=String(n);
      slider.setAttribute('aria-valuetext',key==='tens'?n+' bundles of ten':n+' loose sparks');
      slider.closest('.fsk-lights').querySelectorAll('.fsk-beads i').forEach((v,i)=>v.classList.toggle('lit',i<n));
      ['minus','plus'].forEach(action=>{const b=one('[data-act="'+action+'"][data-key="'+key+'"]');b.disabled=action==='minus'?!n:n===9;});
    }
    one('[data-total]').textContent=String(10*tens+ones);one('.fsk-swarm').innerHTML=swarm(tens,ones);
  }
  function finish(){
    if(settled)return;
    settled=true;const result={kind,outcome:phase==='won'?'won':'retreated',attempts:tries};
    signal?.removeEventListener('abort',finish);active=null;
    if(d.open)d.close();
    d.remove();if(prev?.isConnected)prev.focus({preventScroll:true});
    onFinish(result);
  }
  function saveVictory(){
    phase='saving';one('.fsk-away').hidden=true;
    const receipt=onWin();
    if(!receipt){
      phase='save-retry';d.dataset.phase=phase;
      hint.textContent='XP wasn’t saved. Try again.';
      board.innerHTML=btn('retry-save','Retry saving XP','fsk-primary')+
        btn('finish','Leave without XP','fsk-primary');
      one('[data-act=retry-save]').focus({preventScroll:true});
      return;
    }
    phase='won';d.dataset.phase=phase;hint.textContent=f.won;
    board.innerHTML=WillowmereVictoryRewards.panel(receipt.before,receipt.after)+
      (window.WillowmereSixWin?.panel(receipt.streak)||'')+
      btn('finish','Back to the trail','fsk-primary');
    WillowmereVictoryRewards.animate(board);
    one('[data-act=finish]').focus({preventScroll:true});
  }
  function strike(value){
    if(settled||phase!=='play')return;
    ++tries;
    if(checkQuestion(q,value)){
      if(round===1){
        round=2;q=newQuestion(kind,rng,q);tens=0;ones=0;
        d.dataset.phase='';void d.offsetWidth;d.dataset.phase='advance';
        hint.textContent=kind==='rootlurker'?'Seal holds. Find the next area.':'First flash lands. Count sparks left.';
        one('[data-fsk-round]').textContent='2 OF 2';
        board.innerHTML=controls();
        if(kind==='lantern-thief')updateJar();
        (kind==='rootlurker'?one('.fsk-stone'):one('input'))?.focus({preventScroll:true});
        return;
      }
      saveVictory();
    }else{
      d.dataset.phase='';void d.offsetWidth;d.dataset.phase='miss';hint.textContent=f.miss;
      if(kind==='rootlurker'){
        const b=one('[data-value="'+value+'"]');if(b)b.classList.add('fsk-withered');
      }
    }
  }
  function set(key,n){n=Math.max(0,Math.min(9,n));if(key==='tens')tens=n;else ones=n;updateJar();if(d.dataset.phase==='miss'){d.dataset.phase='';hint.textContent=f.prompt;}}
  d.addEventListener('click',e=>{
    const b=e.target.closest('[data-act]');if(!b||b.disabled||settled)return;
    if(b.dataset.act==='retreat'||b.dataset.act==='finish')return finish();
    if(phase==='save-retry'&&b.dataset.act==='retry-save')return saveVictory();
    if(phase!=='play')return;
    if(b.dataset.act==='seal')return strike(Number(b.dataset.value));
    if(b.dataset.act==='flash')return strike(10*tens+ones);
    if(b.dataset.act==='minus'||b.dataset.act==='plus'){const k=b.dataset.key;set(k,(k==='tens'?tens:ones)+(b.dataset.act==='plus'?1:-1));}
  });
  d.addEventListener('input',e=>{if(e.target.matches('input[type=range]')&&!settled&&phase==='play')set(e.target.dataset.key,Number(e.target.value));});
  // The numbered stone is already a keyboard/single-tap action. A drag instead
  // only casts if actually dropped onto the grid, not simply released anywhere.
  d.addEventListener('pointerdown',e=>{aim=null;const b=e.target.closest('.fsk-stone');if(!b||phase!=='play')return;drag={id:e.pointerId,b,x:e.clientX,y:e.clientY,moved:false};});
  d.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const {b,x,y}=drag;
    if(!drag.moved&&Math.hypot(e.clientX-x,e.clientY-y)>8){drag.moved=true;b.setPointerCapture(e.pointerId);d.classList.add('fsk-aim');}
    if(drag.moved){b.style.transform='translate('+Math.round(e.clientX-x)+'px,'+Math.round(e.clientY-y)+'px)';b.style.zIndex='2';}
  });
  function drop(e,cancel){
    if(!drag||drag.id!==e.pointerId)return;
    const {b,moved}=drag;drag=null;
    d.classList.remove('fsk-aim');b.style.transform='';b.style.zIndex='';
    if(!moved)return;
    aim=b;
    if(cancel)return;
    const grid=one('.fsk-clearing')?.getBoundingClientRect();if(grid&&e.clientX>=grid.left&&e.clientX<=grid.right&&e.clientY>=grid.top&&e.clientY<=grid.bottom)strike(Number(b.dataset.value));
  }
  d.addEventListener('pointerup',e=>drop(e,false));d.addEventListener('pointercancel',e=>drop(e,true));
  d.addEventListener('click',e=>{if(e.detail!==0&&aim&&aim.contains(e.target)){aim=null;e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
  d.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d'].includes(e.key))e.stopPropagation();});
  d.addEventListener('cancel',e=>{e.preventDefault();finish();});d.addEventListener('close',finish,{once:true});
  if(kind==='lantern-thief')updateJar();
  mount.append(d);
  try{d.showModal();}catch(e){d.remove();throw e;}
  const handle={element:d,close:finish};active=handle;signal?.addEventListener('abort',finish,{once:true});
  const target=kind==='rootlurker'?one('.fsk-stone'):one('input');target?.focus({preventScroll:true});
  return handle;
}
