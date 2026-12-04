/* Optional small fights on the Bellkeeper's approach. No shared combat or hero HP. */
((root)=>{
 'use strict';
 const foes=[
  {id:'spark',name:'Floor Spark',x:472,y:1166,operation:'+',art:'/healer/floorboard-wisp-painterly-v2.svg'},
  {id:'knot',name:'Ash Knot',x:405,y:710,operation:'−',art:'/healer/cursed-hairball-painterly-v2.svg'}
 ];
 function task(foe,rng=Math.random){
  const roll=(a,b)=>a+Math.floor(rng()*(b-a+1));
  const add=foe.operation==='+',ones=roll(add?5:0,add?9:4);
  const x=roll(4,8)*10+ones,y=roll(1,3)*10+roll(add?10-ones:ones+1,9);
  const answer=add?x+y:x-y,choices=[answer,answer+10,answer-1];
  for(let i=choices.length-1;i>0;i--){const p=roll(0,i);[choices[i],choices[p]]=[choices[p],choices[i]];}
  return {line:x+' '+foe.operation+' '+y+' = ?',answer,choices};
 }
 function attach({button,onStart,onWin}){
  const cutouts=foes.map(f=>Object.assign(f,{image:new Image}));cutouts.forEach(f=>f.image.src=f.art);
  let current=null,active=null;
  const available=(story)=>story.cottageShadeDefeated?[]:cutouts.filter(f=>!story.cottageMinorEchoes?.[f.id]);
  const resting=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function position(f,now){
   const t=resting?0:now/535;
   return {x:f.x+Math.sin(t)*16,y:f.y+Math.cos(t)*5};
  }
  function draw(ctx,hero,story,now,behind){
   for(const f of available(story)){
    const p=position(f,now);
    if((p.y<=hero.y)!==behind||!f.image.naturalWidth)continue;
    const height=f.id==='spark'?86:74,width=height*f.image.naturalWidth/f.image.naturalHeight;
    ctx.save();
    ctx.globalAlpha=.93;ctx.drawImage(f.image,p.x-width/2,p.y-height,width,height);
    ctx.restore();
   }
  }
  function update(hero,story,busy){
   const next=busy?null:available(story).find(f=>Math.hypot(hero.x-f.x,hero.y-f.y)<178);
   if(next===current)return;
   current=next;button.hidden=!next;
   if(next)button.textContent='Fight '+next.name;
  }
  button.onclick=()=>{
   if(!current||active||!onStart())return;
   const foe=current;
   let enemy=2,guard=2,question,phase='round',timer=0;
   const dialog=document.createElement('dialog');dialog.className='minor-echo';
   dialog.setAttribute('aria-labelledby','minor-echo-title');
   dialog.innerHTML='<div class="minor-stage"><img alt=""><span aria-hidden="true"></span></div>'
    +'<h2 id="minor-echo-title"></h2><small class="minor-health"></small><p class="minor-task"></p>'
    +'<p class="minor-result" role="status"></p><div class="minor-choices"></div>'
    +'<button type="button" class="minor-exit">Step away</button>';
   const el=s=>dialog.querySelector(s),result=el('.minor-result'),answers=el('.minor-choices'),health=el('.minor-health');
   el('img').src=foe.art;el('h2').textContent=foe.name;el('.minor-exit').onclick=()=>dialog.close();
   function display(){health.textContent='Foe '+enemy+' / 2   ·   Guard '+guard+' / 2';}
   function make(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;answers.append(b);return b;}
   function show(newTask){
    phase='round';dialog.dataset.strike='';if(newTask)question=task(foe);
    el('.minor-task').textContent=question.line;display();answers.replaceChildren();
    question.choices.forEach(n=>make(String(n),()=>strike(n)));
   }
   function finish(win){
    if(win&&!onWin(foe.id)){
     phase='done';dialog.dataset.strike='';el('.minor-task').textContent='Win not saved';
     result.textContent='Try saving again.';answers.replaceChildren();
     make('Retry save',()=>finish(true)).focus();return;
    }
    result.textContent='';
    phase='done';dialog.dataset.strike=win?'win':'miss';
    el('.minor-task').textContent=win?foe.name+' fades':'Your guard broke';answers.replaceChildren();
    if(win){el('.minor-exit').textContent='Back to the cottage';el('.minor-exit').focus();}
    else make('Try again',()=>{enemy=guard=2;result.textContent='';show(true);}).focus();
   }
   function strike(n){
    if(phase!=='round')return;
    phase='strike';const correct=n===question.answer;
    if(correct)enemy--;else guard--;
    display();dialog.dataset.strike=correct?'hit':'miss';
    result.textContent=correct?'Strike lands!':'The echo strikes back!';
    for(const b of answers.children)b.disabled=true;
    if(correct&&!enemy){timer=setTimeout(()=>finish(true),resting?170:450);return;}
    if(!correct&&!guard){timer=setTimeout(()=>finish(false),resting?170:450);return;}
    timer=setTimeout(()=>{result.textContent='';show(correct);answers.firstChild?.focus({preventScroll:true});},resting?170:450);
   }
   dialog.addEventListener('close',()=>{clearTimeout(timer);dialog.remove();active=null;});
   document.body.append(dialog);active=dialog;show(true);dialog.showModal();
  };
  return {draw,update,isOpen:()=>!!active};
 }
 const api={attach,task,foes};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WillowmereSmallEchoes=api;
})(globalThis);
