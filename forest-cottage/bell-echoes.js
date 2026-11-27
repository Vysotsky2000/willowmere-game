/* Repeatable, save-free arithmetic that belongs to the bellkeeper's room. */
(() => {
  'use strict';
  const pick=(rng,min,max)=>min+Math.floor(rng()*(max-min+1));
  function next(round=0,rng=Math.random){
    const kind=round%3;
    let a,b,answer,sign,near;
    if(kind===0){
      a=10*pick(rng,3,7)+pick(rng,5,9);
      b=10*pick(rng,1,3)+pick(rng,10-a%10,9);
      answer=a+b;sign='+';near=[answer-10,answer+10,answer-2,answer+1];
    }else if(kind===1){
      a=10*pick(rng,4,9)+pick(rng,0,5);
      b=10*pick(rng,1,3)+pick(rng,a%10+1,9);
      answer=a-b;sign='−';near=[answer+10,answer-10,answer+2,answer-1];
    }else{
      a=pick(rng,6,9);b=pick(rng,4,9);
      answer=a*b;sign='×';near=[answer-a,answer+a,answer-b,answer+b];
    }
    const wrong=[...new Set(near)].filter(n=>n>0&&n!==answer), options=[answer];
    for(let i=0;i<2;i++)options.push(wrong.splice(pick(rng,0,wrong.length-1),1)[0]);
    for(let i=options.length-1;i>0;i--){const j=pick(rng,0,i);[options[i],options[j]]=[options[j],options[i]];}
    return {a,b,sign,answer,options};
  }
  globalThis.WillowmereBellEchoes={next};
})();
