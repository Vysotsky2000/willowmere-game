import { beginWatch, playWatch, totals, rack, wave } from './west-watch-rules.mjs?v=root-arithmetic1';
import { westBattle, westSoundSettings, refreshWestSound } from './west-music.mjs';

const foes = {
  tackling:{name:'Tackling',cue:'west-tackling',opening:'Leather reins wind around two pegs.',call:'Loosen its buckles',win:'The last buckle opens. The Tackling lets go of the reins.',quiet:'The reins hang loose.'},
  ringward:{name:'Ringward',cue:'west-ringward',opening:'A bark shield stirs. Roots tap across eight stones.',call:'Face the root wave',win:'The last root folds back. The Ringward opens a way past.',quiet:'The roots are still.'}
};
const memory=new Set();
function quietKey(key,enemy){return key+'-west-watch-'+enemy+'-v1';}
function hasWon(key) {
  try {return memory.has(key)||localStorage.getItem(key)==='quiet';} catch {return memory.has(key);}
}
function button(action,label,cls='',extra='') {
  return '<button type="button" data-watch="'+action+'" class="'+cls+'" '+extra+'>'+label+'</button>';
}
function tackBoard(state) {
  const row=rack(state),sums=totals(state),spent=state.pegs.length,live=state.phase==='play';
  const queue=row.bundles.map((n,i)=>'<span class="bundle '+(i<spent?'hung':i===spent?'next':'')+'" aria-label="'+n+' loops"><span class="rein-loops" aria-hidden="true"><i></i><i></i></span><b>'+n+'</b></span>').join('');
  return '<div class="rein-rack" aria-label="Rein bundles in order">'+queue+'</div>'+
    '<div class="tack-pegs">'+sums.map((n,i)=>{
      const terms=[row.pegs[i], ...row.bundles.slice(0,spent).filter((_,j)=>state.pegs[j]===i)];
      const sum=terms.join(' + ')+(live?'':' = '+n);
      return button('peg','<span>'+(i?'Right peg':'Left peg')+'</span><b>'+sum+'</b>',
        'wood-peg','data-side="'+i+'" '+(live?'':'disabled'));
    }).join('')+'</div>'+
    (live?button('lift','Lift last rein','light-action',spent?'':'disabled'):'');
}
function rootBoard(state) {
  const {stones,track,steps,landing}=wave(state),live=state.phase==='play';
  const start=stones[track.at(-1)-1],answer=stones[landing-1];
  const equation=String(start)+steps.map(n=>n<0?' − '+(-n):' + '+n).join('')+' =';
  return '<div class="root-trace"><b>'+equation+'</b> <b>'+(live?'?':answer)+'</b></div>'+
    '<div class="root-stones">'+Array.from({length:8},(_,i)=>{
      const n=i+1,step=track.indexOf(n),chosen=state.ward===n,hit=!live&&n===landing;
      const tag=hit?'Root':chosen?'Ward':step>=0?'Strike '+(step+1):'';
      const mark=stones[i];
      return button('ward','<b>'+mark+'</b><small>'+tag+'</small>','root-stone'+(step>=0?' struck':'')+(chosen?' warded':'')+(hit?' landed':''),
        'data-stone="'+n+'" style="--order:'+Math.max(0,step)+'" aria-label="Stone '+mark+(tag?', '+tag:'')+'" aria-pressed="'+chosen+'" '+(live&&step<0?'':'disabled'));
    }).join('')+'</div>'+
    (live?'<div class="watch-row">'+button('trace','Trace again','light-action')+button('catch','Set the ward','primary',state.ward===null?'disabled':'')+'</div>':'');
}
function instructions(state) {
  if(state.enemy==='ringward')return state.ward===null?'Solve it. Tap the matching stone.':'Set the ward, or change stone.';
  const next=rack(state).bundles[state.pegs.length];
  return 'Make both sides equal. Place '+next+'.';
}
export function inspectWatch(site,{show,close,panel,paint,slotKey,sameSlot,onFirstWin}) {
  const enemy=site.enemy,foe=foes[enemy],key=quietKey(slotKey,enemy);
  const resumeKey=key+'-resume';
  let state=beginWatch(enemy),page='intro',warn='',streak=null;
  try {
    const saved=JSON.parse(localStorage.getItem(resumeKey));
    if(!hasWon(key) && [1,2].includes(saved?.round) && [1,2].includes(saved?.footing))
      state={...state,round:saved.round,footing:saved.footing};
  } catch {}
  function checkpoint(state) {
    try {
      const round=state.round+Number(state.phase==='broken');
      if(round>0&&['broken','miss'].includes(state.phase)&&!hasWon(key))
        localStorage.setItem(resumeKey,JSON.stringify({round,footing:state.footing}));
      else if(state.phase==='won'||state.phase==='driven')localStorage.removeItem(resumeKey);
    } catch {}
  }
  const style=site.map==='inside'?'43% 30%':site.map==='stable'?'77% 33%':'57% 45%';
  function draw(focus='') {
    const live=page==='battle',sums=enemy==='tackling'?totals(state):[0,0];
    const phase=state.phase;
    let hint='',controls='',readout='';
    if(page==='intro'){
      const resumed=state.round>0;
      const task=enemy==='tackling'?'buckle':'root wave';
      hint=hasWon(key)?foe.quiet+' You can face it again.':resumed?'You already cleared '+state.round+' of 3.':foe.opening;
      controls=button('start',hasWon(key)?'Face it again':resumed?'Continue at '+task+' '+(state.round+1):foe.call,'primary')+button('leave','Leave it be','light-action');
    } else if(phase==='won'){
      hint=foe.win;controls=button('leave','Return to '+(site.map==='forest'?'forest':site.map==='inside'?'stalls':'yard'),'primary');
    } else if(phase==='driven'){
      hint=enemy==='tackling'?'The reins pull tight. You step back to safety.':'The root passes your ward. You step back to safety.';
      controls=button('again','Try again','primary')+button('leave','Walk away','light-action');
    } else {
      readout='<div class="watch-count"><span>'+(enemy==='tackling'?'Buckle ':'Root wave ')+(state.round+1)+' of 3</span><span>Footing '+state.footing+' of 2</span></div>';
      const board=enemy==='tackling'?tackBoard(state):rootBoard(state);
      if(phase==='play')hint=instructions(state);
      else if(phase==='broken')hint=enemy==='tackling'?'Both pegs balance. A buckle falls open.':'Your ward catches the root. A bark ring falls.';
      else hint=enemy==='tackling'?'The '+(sums[0]>sums[1]?'left':'right')+' peg pulls you off balance.':'The root hits the marked stone.';
      controls=board+(phase==='play'?'':button('next',phase==='miss'?'Try this attack again':enemy==='tackling'?'Next buckle':'Next root wave','primary'));
    }
    const lean=enemy==='tackling'&&phase!=='play'?Math.max(-9,Math.min(9,(sums[0]-sums[1])*1.3)):0;
    const completed=phase==='won'?3:state.round+Number(phase==='broken');
    const base='<div class="west-watch '+enemy+' '+phase+'" data-watch-state="'+(live?phase:'intro')+'" style="--lean:'+lean+'deg;--watch-position:'+style+'">'+
      '<h2 tabindex="-1">'+foe.name+'</h2><div class="watch-arena"><div class="watch-foe"><img src="watch-art/'+enemy+'.svg" alt="'+(enemy==='tackling'?'Straw creature with a saddle hood and looped reins':'Hollow stump spirit with a raised bark shield')+'"></div>'+
      (live?'<div class="watch-guard" aria-label="'+completed+' of 3 '+(enemy==='tackling'?'buckles loosened':'rings opened')+'">'+[0,1,2].map(i=>'<i class="'+(i<completed?'open':'')+'"></i>').join('')+'</div>':'')+'</div>'+readout+
      '<p class="watch-hint" aria-live="polite">'+hint+(warn?' '+warn:'')+'</p>'+(window.WillowmereSixWin?.panel(streak)||'')+'<div class="watch-controls">'+controls+'</div>'+
      (live&&phase!=='won'&&phase!=='driven'?button('leave','Retreat safely','watch-retreat'):'')+
      '<details class="watch-sound"><summary>Music</summary>'+westSoundSettings()+'</details></div>';
    if(!panel.closest('dialog').open)show(base);
    else panel.innerHTML=base;
    panel.style.setProperty('--watch-paint','url("'+paint+'")');
    refreshWestSound();
    if(focus)panel.querySelector(focus)?.focus({preventScroll:true});
    if(live&&phase==='play'&&enemy==='ringward'&&state.ward===null)traceRoots();
  }
  function traceRoots() {
    const arena=panel.querySelector('.west-watch');
    arena.classList.remove('tracing');
    void arena.offsetWidth;
    arena.classList.add('tracing');
  }
  draw('h2');
  panel.onclick=event=>{
    const b=event.target.closest('[data-watch]');
    if(!b||b.disabled)return;
    if(!sameSlot()){westBattle();close();return;}
    const action=b.dataset.watch;
    if(action==='leave'){westBattle();close();return;}
    if(action==='start'){page='battle';westBattle(foe.cue);draw(enemy==='tackling'?'[data-side]':'[data-watch="ward"]:not(:disabled)');return;}
    if(action==='trace'){
      traceRoots();return;
    }
    const value=b.dataset.side??b.dataset.stone;
    const next=playWatch(state,action,value===undefined?undefined:Number(value));
    if(next===state)return;
    state=next;
    checkpoint(state);
    if(action==='again')westBattle(foe.cue);
    if(state.phase==='won'){
      westBattle();
      if(!hasWon(key))try{streak=onFirstWin?.('watch-'+enemy);}catch{warn='Streak could not be saved.';}
      memory.add(key);
      try{localStorage.setItem(key,'quiet');}catch{warn='Quiet for this visit.';}
    } else if(state.phase==='driven')westBattle();
    const target=state.phase==='won'?'[data-watch="leave"]':state.phase==='driven'?'[data-watch="again"]':state.phase!=='play'?'[data-watch="next"]':
      action==='ward'?'[data-watch="catch"]':enemy==='tackling'?'[data-side="'+(b.dataset.side??0)+'"]':'[data-watch="ward"]:not(:disabled)';
    draw(target);
  };
}
