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
    const turn=battle.undoPracticeTurn=(battle.undoPracticeTurn||0)+1;
    if(turn!==(wins%2===0?1:2))return false;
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
  function mount(M,panel,exercise){
    const battle=M.battle, round=makeRound(exercise);
    const equation=panel.querySelector('.question'), hint=panel.querySelector('.battle-math-hint');
    equation.classList.add('undo-equation');hint.setAttribute('role','status');
    const choices=panel.ownerDocument.createElement('div');
    choices.className='number-picks undo-picks';
    panel.append(choices);
    const active=()=>M.battle===battle&&!battle.busy&&!M.battleDone&&choices.parentNode===panel&&!panel.ownerDocument.hidden;
    function draw(options,focus=false){
      choices.replaceChildren();
      for(const value of M.shuffled(options)){
        const button=panel.ownerDocument.createElement('button');
        button.type='button';button.textContent=String(value);
        button.addEventListener('click',()=>{
          if(!active()||button.disabled)return;
          const result=round.select(value);
          if(result==='retry'){
            button.disabled=true;
            hint.textContent=round.step===1?exercise.firstHint:exercise.lastHint;
            return;
          }
          if(result==='next'){
            equation.textContent=exercise.next;hint.textContent=exercise.nextHint;
            // Do not count the operation-selection teaching beat against the strike.
            battle.questionAt=performance.now();
            draw(exercise.answers,true);return;
          }
          if(result==='finish'){
            for(const b of choices.querySelectorAll('button'))b.disabled=true;
            equation.textContent='x = '+exercise.answer;
            M.answerCombat(exercise.answer,{answerTap:true});
          }
        });
        choices.append(button);
      }
      if(focus)choices.querySelector('button')?.focus({preventScroll:true});
    }
    draw(exercise.operations);
  }
  return Object.freeze({offer,question,makeRound,mount});
});
