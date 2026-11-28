(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereWraith=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const maxBreath=3;
  const pools=[
    [[7,8],[8,9],[9,7],[8,6],[9,9],[7,7]],
    [[83,47],[72,38],[65,29],[94,58],[81,36],[76,48]]
  ];
  const pick=(n,random)=>Math.max(0,Math.min(n-1,Math.floor(random()*n)));
  function makeQuestion(round,random){
    const [a,b]=pools[round][pick(pools[round].length,random)];
    const answer=round===0?a*b:a-b;
    const swapped=answer+2*(b%10-a%10);
    const distractors=round===0?[answer-a,answer+b]:[answer+10,swapped===answer+10?answer-1:swapped];
    const choices=[answer,...distractors];
    for(let n=choices.length-1;n>0;n--){
      const k=pick(n+1,random);[choices[n],choices[k]]=[choices[k],choices[n]];
    }
    return {prompt:a+(round===0?' × ':' − ')+b,answer,choices};
  }
  function begin(random=Math.random){
    return {round:0,breath:maxBreath,end:null,questions:pools.map((_,round)=>makeQuestion(round,random))};
  }
  const question=fight=>fight.questions[fight.round];
  function act(fight,choice){
    if(!fight||fight.end)return fight;
    if(choice==='surface')return {...fight,end:'retreat'};
    const q=question(fight);
    if(!q?.choices.includes(choice))return fight;
    if(choice===q.answer){
      const round=fight.round+1;
      return {...fight,round,end:round===fight.questions.length?'won':null};
    }
    const breath=fight.breath-1;
    return {...fight,breath,end:breath?null:'air'};
  }
  return {maxBreath,question,begin,act};
});
