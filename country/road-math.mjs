/* Small repeatable countryside encounters. This module owns only its screen and
   the first discovery's coin flag; neither the campaign nor movement is saved here. */
const kinds=Object.freeze({
  orchard:{
    title:'The orchard cart',picture:'▤',symbol:'🍎',
    line:(a,b)=>a+' baskets hold '+b+' apples each. How many apples?',
    labels:['baskets','apples per basket'],operation:'×',
    solved:'You count the load. The cart rattles on.'
  },
  meadow:{
    title:'The hay shelter',picture:'▥',symbol:'▰',
    line:(a,b)=>'The tarp is '+a+' m by '+b+' m. How many square metres?',
    labels:['length · m','width · m'],operation:'×',
    solved:'The tarp covers the hay before the rain.'
  },
  water:{
    title:'The flooded towpath',picture:'◈',symbol:'≋',
    line:(a,b)=>a+' stepping stones. '+b+' are underwater. How many are dry?',
    labels:['stones','underwater'],operation:'−',
    solved:'You mark the dry stones. The way is clear.'
  },
  wood:{
    title:'The tangled woodpile',picture:'✦',symbol:'▧',
    line:(a,b)=>a+' logs fell. '+b+' are rotten. How many are good?',
    labels:['fallen logs','rotten logs'],operation:'−',
    solved:'You find the good wood. The cart has a load.'
  }
});
export const FIRST_WALK=105,REPEAT_WALK=295;
export const regionJob=name=>/Orchard|Green/.test(name)?'orchard':/Meadow/.test(name)?'meadow':/Towpath|Marsh|East road junction/.test(name)?'water':'wood';
const all=[ [7,8],[9,8],[6,9],[8,8],[7,9],[8,6],[9,9],[7,7] ];
function shuffle(items,random){
 const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;
}
export function question(job,random=Math.random,previous=''){
 const spec=kinds[job]||kinds.wood, mult=spec.operation==='×';
 const options=mult?all:[[83,27],[72,38],[91,46],[67,29],[84,35],[96,47],[71,28],[62,17]];
 const [a,b]=shuffle(options.filter(([a,b])=>a+':'+b!==previous),random)[0];
 const answer=mult?a*b:a-b;
 const picks=shuffle(mult?[answer-b,answer,answer+b]:[answer-10,answer,answer+10],random);
 return {a,b,answer,picks,tag:a+':'+b};
}
export function award(save,job){
 if(!Object.hasOwn(kinds,job)||!save||typeof save!=='object')return null;
 const completed=save.countryRoadMath||{};
 if(completed[job]===true)return {save,silver:0};
 return {save:{...save,gold:Math.max(0,Number(save.gold)||0)+3,countryRoadMath:{...completed,[job]:true}},silver:3};
}
export function openRoadMath({job,area,q,commit,onClose,wrong=[],onWrong}){
 const spec=kinds[job]||kinds.wood;
 const dialog=document.createElement('dialog');dialog.id='country-math';dialog.dataset.job=job;
 dialog.setAttribute('aria-labelledby','country-math-title');
 dialog.innerHTML='<header><div><small></small><h2 id="country-math-title" tabindex="-1"></h2></div><button type="button" class="country-skip">Keep walking</button></header>'+
   '<div class="country-math-art" aria-hidden="true"><span></span><i></i><span></span></div>'+
   '<p class="country-math-line"></p><div class="country-equation" aria-hidden="true"></div>'+
   '<div class="country-answers"></div><p class="country-math-status" role="status"></p>';
 const $=s=>dialog.querySelector(s), title=$('h2'), answers=$('.country-answers'), status=$('.country-math-status');
 title.textContent=spec.title;dialog.querySelector('small').textContent=area;
 const measures=[q.a,q.b];
 dialog.querySelectorAll('.country-math-art span').forEach((span,i)=>{
   const icon=document.createElement('b'),n=document.createElement('strong'),label=document.createElement('em');
   icon.textContent=i?spec.symbol:spec.picture;n.textContent=measures[i];label.textContent=spec.labels[i];
   span.append(icon,n,label);
 });
 $('.country-math-art i').textContent=spec.operation;
 $('.country-math-line').textContent=spec.line(q.a,q.b);
 $('.country-equation').textContent=q.a+' '+spec.operation+' '+q.b+' = ?';
 let won=false;
 function close(){if(dialog.open)dialog.close();}
 function btn(text,fn,value){const p=document.createElement('button');p.type='button';p.textContent=text;if(value!==undefined)p.dataset.answer=value;p.onclick=fn;answers.append(p);return p;}
 function finish(){
   if(won)return;
   const result=commit();
   answers.replaceChildren();
   if(result==null){status.textContent='That didn’t save. No silver was added.';btn('Retry save',finish).focus();return;}
   won=true;dialog.classList.add('country-solved');
   status.textContent=spec.solved+(result?'  +'+result+' silver.':'');
   $('.country-equation').textContent=q.a+' '+spec.operation+' '+q.b+' = '+q.answer;
   btn('Continue',close).focus({preventScroll:true});
 }
 function markWrong(button){
    button.disabled=true;status.textContent='Not quite. Try another number.';
 }
 for(const n of q.picks){
    const button=btn(String(n),e=>{
      if(n===q.answer){finish();return;}
      markWrong(e.currentTarget);onWrong?.(n);
    },n);
    if(n!==q.answer&&wrong.includes(n))markWrong(button);
 }
 $('.country-skip').onclick=close;
 dialog.addEventListener('close',()=>{dialog.remove();onClose?.(won);},{once:true});
 document.body.append(dialog);dialog.showModal();title.focus({preventScroll:true});
 return dialog;
}
