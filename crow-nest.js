/* Feed the Nest: a bird-themed multiplication mechanic for the Dusk Crow only.
   Loaded explicitly on /combat/ pages and installed after engine initialization. The crow asks a x ? = P; the player
   fills its nest with bundles of a feathers (drag or tap) until it holds exactly P.
   An exact fill is answered through the normal M.answerCombat, so damage, XP, combos,
   guard timing and saves behave exactly as before. Other creatures are untouched. */
(function(){
'use strict';
// Install after the existing combat engine is fully defined. No global interception.
window.WillowmereCrowNest={install:function(M){
 if(!M||typeof M.combatQuestion!=='function'||M._crowNestInstalled)return false;
 var orig=M.combatQuestion;
 M.combatQuestion=function(){
  var b=M.battle;
  if(b&&b.id==='crow'&&!M.battleDone){try{if(nest(M))return;}catch(e){console.error(e);}}
  return orig.apply(this,arguments);
 };
 M._crowNestInstalled=true;
 return true;
}};
function css(){
 if(document.getElementById('cn-style'))return;
 var s=document.createElement('style');s.id='cn-style';
 s.textContent='.cn-nest{position:relative;margin:4px auto 9px;max-width:520px;padding:9px 12px 8px;border:2px solid #c7ac79e5;border-radius:12px;background:linear-gradient(to top,#7a542cbb var(--fill,0%),#08162270 var(--fill,0%));min-height:78px;transition:border-color .15s,box-shadow .15s}'+
 '.cn-nest.cn-hot{border-color:#ffe3ac;box-shadow:0 0 18px #ffd88a99}'+
 '.cn-twigs{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;min-height:34px}'+
 '.cn-bundle{padding:3px 11px;border-radius:999px;background:#2a1d12d9;border:1px solid #c7ac79;color:#fae5b8;font:700 18px Cinzel,Georgia,serif;animation:cn-drop .18s ease-out}'+
 '.cn-total{margin-top:6px;color:#f2deba;font:700 13px "Nunito Sans",sans-serif;letter-spacing:.8px;text-shadow:0 2px 6px #000}'+
 '.cn-row{display:flex;gap:8px;max-width:520px;margin:0 auto}'+
 '.cn-src,.cn-undo{border:2px solid #c7ac79e5;border-radius:11px;background:#08162299;color:#fae5b8;font:700 20px Cinzel,Georgia,serif;text-shadow:0 2px 6px #000;cursor:grab}'+
 '.cn-src{flex:1;min-height:64px;touch-action:none;user-select:none;-webkit-user-select:none}'+
 '.cn-src small{display:block;margin-top:2px;font:600 11px "Nunito Sans",sans-serif;letter-spacing:.4px;opacity:.85}'+
 '.cn-undo{min-width:84px;font-size:15px;cursor:pointer}'+
 '.cn-ghost{position:fixed;z-index:60;pointer-events:none;transform:translate(-50%,-50%);padding:6px 14px;border-radius:999px;background:#5b3d20;border:2px solid #ffe3ac;color:#fff2d2;font:700 22px Cinzel,Georgia,serif;box-shadow:0 6px 16px #000a}'+
 '@keyframes cn-drop{from{transform:translateY(-14px);opacity:0}to{transform:none;opacity:1}}'+
 '@media(prefers-reduced-motion:reduce){.cn-bundle{animation:none}}';
 document.head.appendChild(s);
}
function nest(M){
 var b=M.battle,host=M.$('combat-question'),ex=M.creatureQuestion('crow'),
  m=/^(\d+) × \? = (\d+)$/.exec(ex.question);
 if(!m||!host)return false;
 css();
 var size=+m[1],target=+m[2],count=0,resolved=false,hidden=(Number(M.s.level)||1)>=3,
  feats=M.s.feats||[],
  combo=(feats.includes('combo')||feats.includes('combo2'))?' · '+(b.streak?'NEXT CORRECT: COMBINATION':'COMBINATION 0 / 2'):'';
 b.answer=ex.answer;b.busy=false;M.animateBattle('idle');
 host.innerHTML='<div class="question-label">'+M.esc(M.s.testKit?'Tester’s One-Hit Sword':M.equippedWeaponName(M.s))+combo+'</div>'+
  '<div class="question">'+M.esc(ex.question)+'</div>'+
  '<div class="cn-nest" id="cn-nest" aria-live="polite"><div class="cn-twigs" id="cn-twigs"></div><div class="cn-total" id="cn-total"></div></div>'+
  '<div class="cn-row"><button type="button" class="cn-src" id="cn-src">🪶 Bundle of '+size+'<small>drag into the nest, or tap</small></button><button type="button" class="cn-undo" id="cn-undo">Undo</button></div>';
 var nestEl=M.$('cn-nest'),twigs=M.$('cn-twigs'),total=M.$('cn-total'),src=M.$('cn-src'),undo=M.$('cn-undo');
 function paint(){
  twigs.innerHTML='';
  for(var i=0;i<count;i++){var s=document.createElement('span');s.className='cn-bundle';s.textContent=size;twigs.appendChild(s);}
  total.textContent=hidden?'Fill the nest to '+target+' · '+count+(count===1?' bundle':' bundles'):'Nest: '+count*size+' of '+target;
  nestEl.style.setProperty('--fill',Math.min(100,100*count*size/target)+'%');
 }
 function live(){return M.battle===b&&!M.battleDone&&!b.busy&&!resolved;}
 function add(){
  if(!live())return;
  count++;paint();
  if(count*size>=target){
   resolved=true;
   var exact=count*size===target;
   setTimeout(function(){if(M.battle!==b||M.battleDone)return;M.answerCombat(String(exact?b.answer:-1));},380);
  }
 }
 function inside(e){var r=nestEl.getBoundingClientRect(),p=24;return e.clientX>=r.left-p&&e.clientX<=r.right+p&&e.clientY>=r.top-p&&e.clientY<=r.bottom+p;}
 var sx,sy,moved=false,ghost=null;
 function finish(e,cancel){
  if(sx===undefined)return;
  var dragged=moved;
  if(ghost){ghost.remove();ghost=null;}
  nestEl.classList.remove('cn-hot');
  sx=undefined;moved=false;
  if(!cancel&&(!dragged||inside(e)))add();
 }
 src.addEventListener('pointerdown',function(e){if(!live())return;sx=e.clientX;sy=e.clientY;moved=false;try{src.setPointerCapture(e.pointerId);}catch(x){}});
 src.addEventListener('pointermove',function(e){
  if(sx===undefined)return;
  if(!moved&&Math.hypot(e.clientX-sx,e.clientY-sy)>10){moved=true;ghost=document.createElement('div');ghost.className='cn-ghost';ghost.textContent=size;document.body.appendChild(ghost);}
  if(ghost){ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';nestEl.classList.toggle('cn-hot',inside(e));}
 });
 src.addEventListener('pointerup',function(e){finish(e,false);});
 src.addEventListener('pointercancel',function(e){finish(e,true);});
 // Keyboard activation (Enter/Space) has no pointer events; detail===0 marks it.
 src.addEventListener('click',function(e){if(e.detail===0)add();});
 undo.addEventListener('click',function(){if(live()&&count>0){count--;paint();}});
 paint();
 // Start the clock only once the new question is visible, as the original does.
 b.questionAt=performance.now();
 return true;
}
})();
