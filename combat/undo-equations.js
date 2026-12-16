/* Guided, untimed inverse-operation practice for ordinary road fights. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereUndoMath=api;
})(typeof globalThis!=='undefined'?globalThis:this,function createUndoMath(){
  'use strict';
  const families=new Set(['slime','beetle','hound','veilmoth']);
  function offer(battle,save){
    const wins=Number(save?.roamWins)||0;
    if(!battle||battle.source!=='roam'||!families.has(battle.id)||battle.pack||
       battle.hunt?.guided||battle.undoPracticeOffered||save?.testKit||wins<3)return false;
    battle.undoPracticeOffered=true;
    return true;
  }
  function question(dice){
    const factor=dice(4)+2, inner=dice(4)+5, offset=dice(4)+1;
    const minus=dice(3)!==3, op=minus?'−':'+', inverse=minus?'+':'−';
    const answer=inner+(minus?offset:-offset), rhs=inner*factor;
    const expression='x '+op+' '+offset;
    return {
      kind:'Undo equation', factor, inner, offset, minus, answer, rhs,
      question:'('+expression+') × '+factor+' = '+rhs,
      next:expression+' = '+inner,
      hint:'Step 1 of 2 · What should you do to both sides first?',
      correctOperation:'÷ '+factor,
      operations:['÷ '+factor,'× '+factor,inverse+' '+offset],
      answers:[answer,inner-(minus?offset:-offset),inner],
      firstHint:'Undo × '+factor+' first: divide both sides by '+factor+'.',
      nextHint:'Step 2 of 2 · Both sides ÷ '+factor+'. Find x.',
      lastHint:'Undo '+op+' '+offset+': '+(minus?'add ':'subtract ')+offset+' on both sides.'
    };
  }
  // The standalone practice page deals six distinct equations at a time.
  // Keep the original dice weighting (two minus faces for one plus face).
  function practiceDeck(dice){
    const cards=[];
    for(let factor=1;factor<=4;factor++)for(let inner=1;inner<=4;inner++)
      for(let offset=1;offset<=4;offset++)for(let sign=1;sign<=3;sign++){
        const rolls=[factor,inner,offset,sign];
        cards.push(question(()=>rolls.shift()));
      }
    const used=new Set();
    let previous='';
    return {next(){
      if(used.size===6)used.clear();
      const available=cards.filter(card=>!used.has(card.question)&&card.question!==previous);
      const at=Math.max(0,Math.min(available.length-1,Math.floor(Number(dice(available.length))||1)-1));
      const card=available[at];
      used.add(card.question);previous=card.question;
      return card;
    }};
  }
  function makeRound(exercise){
    let step=1;
    return {
      get step(){return step;},
      select(value){
        if(step===3)return 'ignore';
        if(step===1){
          if(value!==exercise.correctOperation)return 'retry';
          step=2;return 'next';
        }
        if(String(value)!==String(exercise.answer))return 'retry';
        step=3;return 'finish';
      }
    };
  }
  function lesson(exercise,withProduct=false){
  const e=exercise, op=e.minus?'−':'+',inverse=e.minus?'+':'−',
    inner='x '+op+' '+e.offset, full='('+inner+') × '+e.factor, divide='÷ '+e.factor,
    change=inverse+' '+e.offset;
  const nums=n=>[n,n+2,n-1];
  const steps=[];
  if(withProduct)steps.push({equation:full+' = '+e.inner+' × '+e.factor,answer:e.rhs,options:nums(e.rhs),prompt:'Multiply the right side.',hint:'Multiply '+e.inner+' by '+e.factor+'.',outer:true,inner:true});
  steps.push(
    {equation:full+' = '+e.rhs,answer:divide,options:e.operations,prompt:'Which operation breaks the outer seal?',hint:'Undo × '+e.factor+': divide both sides by '+e.factor+'.',outer:true,inner:true},
    {equation:inner+' = '+e.rhs+' ÷ '+e.factor,answer:e.inner,options:nums(e.inner),prompt:'Both sides '+divide+'. Work out the division.',hint:'Divide '+e.rhs+' by '+e.factor+'.',outer:false,inner:true},
    {equation:inner+' = '+e.inner,answer:change,options:[change,op+' '+e.offset,'× '+e.offset],prompt:'Which operation breaks the inner seal?',hint:e.lastHint,outer:false,inner:true},
    {equation:'x = '+e.inner+' '+change,answer:e.answer,options:e.answers,prompt:'Both sides '+change+'. Find x.',hint:e.lastHint,outer:false,inner:false}
  );
  return steps;
}
  function makeLessonRound(steps){
  let index=0;
  return {get index(){return index;},select(value){
    const step=steps[index];if(!step)return 'ignore';
    if(value!==step.answer)return 'retry';
    index++;
    return index===steps.length?'finish':'next';
  }};
}
  function mount(M,panel,exercise){
  const battle=M.battle, steps=lesson(exercise,Number(M.s?.roamWins)%3===2), round=makeLessonRound(steps);
  const doc=panel.ownerDocument,equation=panel.querySelector('.question'),hint=panel.querySelector('.battle-math-hint');
  equation.classList.add('undo-equation');hint.setAttribute('role','status');
  const seal=doc.createElement('div');seal.className='wm-undo-seals';seal.setAttribute('aria-hidden','true');
  seal.innerHTML='<div class="wm-undo-outer"><span class="wm-undo-label"></span><div class="wm-undo-inner"><span class="wm-undo-label"></span><b class="wm-undo-core">x</b></div></div>';
  const outer=seal.querySelector('.wm-undo-outer'),inner=seal.querySelector('.wm-undo-inner'),core=seal.querySelector('.wm-undo-core');
  outer.querySelector('.wm-undo-label').textContent='× '+exercise.factor;
  inner.querySelector('.wm-undo-label').textContent=(exercise.minus?'−':'+')+' '+exercise.offset;
  panel.insertBefore(seal,equation);
  const choices=doc.createElement('div');choices.className='number-picks undo-picks';panel.append(choices);
  const active=()=>M.battle===battle&&!battle.busy&&!M.battleDone&&choices.parentNode===panel&&!doc.hidden;
  function show(focus=false){
    const step=steps[round.index];
    outer.classList.toggle('is-open',!step.outer);inner.classList.toggle('is-open',!step.inner);
    equation.textContent=step.equation;
    hint.textContent='Step '+(round.index+1)+'/'+steps.length+' · '+step.prompt;
    choices.replaceChildren();
    for(const value of M.shuffled(step.options)){
      const button=doc.createElement('button');button.type='button';button.textContent=String(value);
      button.addEventListener('click',()=>{
        if(!active()||button.disabled||steps[round.index]!==step)return;
        const result=round.select(value);
        if(result==='retry'){button.disabled=true;hint.textContent=step.hint;return;}
        if(result==='next'){show(true);return;}
        if(result==='finish'){
          for(const b of choices.querySelectorAll('button'))b.disabled=true;
          outer.classList.add('is-open');inner.classList.add('is-open');seal.classList.add('is-cleared');core.textContent=String(exercise.answer);
          equation.textContent='x = '+exercise.answer;hint.textContent='Both seals broken. Strike!';
          M.answerCombat(exercise.answer,{answerTap:true,responseMs:4000});
        }
      });
      choices.append(button);
    }
    if(focus)choices.querySelector('button')?.focus({preventScroll:true});
  }
  show();
}
  return Object.freeze({offer,question,practiceDeck,makeRound,lesson,makeLessonRound,mount});
});
