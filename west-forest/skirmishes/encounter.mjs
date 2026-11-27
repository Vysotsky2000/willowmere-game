import { newQuestion, checkQuestion } from './rules.mjs';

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
  rootlurker:{name:'Rootlurker',art:'rootlurker.svg',description:'A moss-backed beast pushes through the roots.',prompt:'Seal the clearing with its area.',miss:'Roots break the seal. Try again.',won:'The seal holds. The roots let go.'},
  'lantern-thief':{name:'Lantern Thief',art:'lantern-thief.svg',description:'A moth with vast leaf wings steals fireflies.',prompt:'Light the jar with the sparks left.',miss:'The thief snuffs your jar. Try again.',won:'The jar flares. The thief takes flight.'}
};
let serial=0,active=null;
function styles(){
  let l=document.querySelector('link[data-forest-skirmish-css]');
  if(!l){
    l=document.createElement('link');l.rel='stylesheet';l.href=url('encounter.css?v=art-ready1');l.dataset.forestSkirmishCss='';document.head.append(l);
  }
}
/**
 * No save, reward, terrain, music or routing writes. The host owns all of them.
 * The returned handle remains usable until close; one modal at a time.
 * onFinish fires exactly once after the result or safe retreat.
 * A supplied aborted signal or an existing active session returns null.
 */
export function openForestSkirmish({kind,onFinish=()=>{},signal,rng=Math.random,mount=document.body}={}){
  if(!Object.hasOwn(info,kind))throw new TypeError('Unknown forest skirmish');
  if(active||signal?.aborted)return null;
  styles();
  const q=newQuestion(kind,rng),f=info[kind],d=document.createElement('dialog'),id='fsk-'+(++serial);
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
  d.innerHTML='<div class="fsk-card"><header><span>WEST FOREST</span><h2 id="'+id+'-title">'+f.name+'</h2>'+btn('retreat','Retreat','fsk-away')+'</header>'+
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
  function strike(value){
    if(settled||phase!=='play')return;
    ++tries;
    if(checkQuestion(q,value)){
      phase='won';d.dataset.phase='won';hint.textContent=f.won;one('.fsk-away').hidden=true;
      board.innerHTML=btn('finish','Back to the trail','fsk-primary');one('[data-act=finish]').focus({preventScroll:true});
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
