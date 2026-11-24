(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereWraith=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const maxBreath=3;
  const questions=Object.freeze([
    Object.freeze({prompt:'4 × 3',answer:12,choices:Object.freeze([9,12,16])}),
    Object.freeze({prompt:'5 × 4',answer:20,choices:Object.freeze([20,15,24])})
  ]);
  function begin(){return {round:0,breath:maxBreath,end:null};}
  function act(fight,choice){
    if(!fight||fight.end)return fight;
    if(choice==='surface')return {...fight,end:'retreat'};
    const q=questions[fight.round];
    if(!q?.choices.includes(choice))return fight;
    if(choice===q.answer){
      const round=fight.round+1;
      return {...fight,round,end:round===questions.length?'won':null};
    }
    const breath=fight.breath-1;
    return {...fight,breath,end:breath?null:'air'};
  }
  return {maxBreath,questions,begin,act};
});
