export const rowanHay = {map:'inside',x:618,y:254,name:'Rustling hay'};
export const rowanFeet = {x:658,y:245,rx:14,ry:6};
const hideoutBale = {x:631,y:240,rx:23,ry:7};
const baleWidth = 58, baleHeight = 39;
export function rowanBase(phase) {
  return phase === 'hidden' ? hideoutBale : rowanFeet;
}
export function hitsHideoutBale(point) {
  return Math.abs(point.x - hideoutBale.x) <= baleWidth / 2 &&
    point.y >= hideoutBale.y - baleHeight && point.y <= hideoutBale.y;
}
export const rowanArt = 'stable-boy.svg?v=1';
export const rowanXP = 8;
const stages = ['hidden','found','trusted'];
export function rowanStage(save) {
  const phase=save?.story?.stableBoy;
  return stages.includes(phase)?phase:'hidden';
}
export function advanceRowan(save, previous, next) {
  if(!save || rowanStage(save)!==previous || stages.indexOf(next)!==stages.indexOf(previous)+1)return false;
  save.story??={};
  save.story.stableBoy=next;
  if(next==='trusted') save.xp=(Number(save.xp)||0)+rowanXP;
  return true;
}
export function drawRowan(ctx,art,phase,now,hayArt) {
  const {x,y}=rowanBase(phase);
  ctx.save();
  ctx.translate(x,y);
  if (phase === 'hidden' && hayArt) {
    ctx.save();
    ctx.scale(-1, 1);
    ctx.filter = 'brightness(.82) saturate(.85)';
    ctx.drawImage(hayArt, -baleWidth / 2, -baleHeight, baleWidth, baleHeight);
    ctx.restore();
  }
  const gleam=phase==='trusted'?.50:phase==='found'?.26:.15;
  const glowX=phase==='hidden'?-15:13;
  const glow=ctx.createRadialGradient(glowX,-6,0,glowX,-6,phase==='trusted'?44:22);
  glow.addColorStop(0,'rgba(250,173,79,'+(gleam+Math.sin(now/635)*.025)+')');
  glow.addColorStop(1,'rgba(250,173,79,0)');
  ctx.fillStyle=glow;
  ctx.fillRect(-52,-52,114,91);
  if(phase!=='hidden'&&art){
    const h=55,w=h*art.naturalWidth/art.naturalHeight;
    ctx.fillStyle='rgba(16,12,8,.35)';
    ctx.beginPath();ctx.ellipse(0,-2,16,5,0,0,Math.PI*2);ctx.fill();
    ctx.filter='brightness(.79) saturate(.89)';
    ctx.drawImage(art,-w*.49,-h,w,h);
  }
  ctx.restore();
}

export const guardRounds=Object.freeze([
  {a:74,b:28,options:[54,46,52]},
  {a:83,b:46,options:[37,47,43]},
  {a:91,b:57,options:[44,36,34]}
]);

export function rowanDuel({show,panel,stage,saveTrust,art,askSister}) {
  let round=0,misses=0;
  const picture=art?'<div class="rowan-picture"><img src="'+rowanArt+'" alt="Rowan holding his pitchfork beside a lantern"></div>':'';
  const display=(title,line,body='')=>show('<section class="rowan-card" aria-label="'+title+'"><h2 tabindex="-1">'+title+'</h2>'+picture+
    '<p class="rowan-speech">'+line+'</p>'+body+'</section>');
  function focus(selector){panel.querySelector(selector)?.focus({preventScroll:true});}
  function trusted(earned) {
    display('Rowan','“You only blocked. A monster wouldn’t do that.”',
      '<button class="rowan-wide" type="button" data-rowan-lantern>Ask about the lantern</button>'+
      (askSister?'<button class="rowan-wide" type="button" data-rowan-sister>'+askSister.label+'</button>':'')+
      (earned?'<p class="rowan-xp" role="status">Rowan trusts you · +'+rowanXP+' XP</p>':''));
    panel.querySelector('[data-rowan-lantern]').onclick=()=>{
      display('The ward lantern','“The rats won’t cross this light.”',
        '<p>I sleep in the hay, with the lantern close.</p>');
      focus('h2');
    };
    if(askSister)panel.querySelector('[data-rowan-sister]').onclick=askSister.act;
    focus('h2');
  }
  function finish() {
    const saved=saveTrust();
    if(saved){trusted(saved==='new');return;}
    const feedback=panel.querySelector('.rowan-feedback');
    feedback.textContent='Could not save his trust. Try again.';
    const buttons=panel.querySelector('.rowan-answers');
    buttons.innerHTML='<button class="rowan-wide" type="button" data-rowan-retry>Try saving again</button>';
    buttons.firstElementChild.onclick=finish;
    focus('[data-rowan-retry]');
  }
  function guard(line='“Stay back!”',missed=false) {
    const {a,b,options}=guardRounds[round];
    display('Block the pitchfork',line,
      '<p class="rowan-guard" role="status">Blocked '+round+' of '+guardRounds.length+'</p>'+
      '<strong class="rowan-equation">'+a+' − '+b+'</strong>'+
      '<div class="rowan-answers">'+options.map(n=>'<button type="button" data-rowan-answer="'+n+'">'+n+'</button>').join('')+'</div>'+
      '<p class="rowan-feedback" role="status">'+(missed?'Your guard slipped. Try again.':'')+'</p>');
    if(missed)panel.querySelector('.rowan-card').classList.add('rowan-recoil');
    panel.onclick=event=>{
      const answer=event.target.closest('[data-rowan-answer]');
      if(!answer)return;
      if(Number(answer.dataset.rowanAnswer)!==a-b){
        if(++misses>=2){
          display('Back away','Rowan pulls the pitchfork close. He’s still afraid.',
            '<button class="rowan-wide" type="button" data-rowan-rematch>Try again</button>');
          panel.querySelector('[data-rowan-rematch]').onclick=()=>rowanDuel({show,panel,stage:'found',saveTrust,art});
          focus('h2');
        }else guard('“I said stay back!”',true);
        return;
      }
      if(round+1===guardRounds.length){panel.onclick=null;finish();return;}
      round++;
      guard('Clang! Rowan tries again.');
    };
    focus('h2');
  }
  if(stage==='trusted'){trusted(false);return;}
  display('A boy in the hay','“Get back, monster!”','<button class="rowan-wide" type="button" data-rowan-guard>Raise your guard</button>');
  panel.querySelector('[data-rowan-guard]').onclick=()=>guard();
  focus('h2');
}
