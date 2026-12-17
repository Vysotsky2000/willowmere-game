(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereUndoSession=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const maxStoredCard=4095;
  const validSeed=n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff;
  const keyFor=slot=>'willowmere-rune-practice-v1:'+(/^[1-9]\d{0,3}$/.test(slot??'')?slot:'standalone');
  function create({storage,slot,seed,practiceDeck,stepsFor}){
    const key=keyFor(slot);
    let begun,card,index,deck,q,steps;
    function setCard(){
      q=deck.next();
      steps=stepsFor(q,card%3===2);
    }
    function initialize(value,at,step){
      begun=value;card=0;index=step;
      let rng=value;
      const dice=n=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return 1+Math.floor(rng/4294967296*n);};
      deck=practiceDeck(dice);
      for(;card<at;card++)deck.next();
      setCard();
    }
    function store(){
      try{if(card<=maxStoredCard)storage?.setItem(key,JSON.stringify({seed:begun,card,index}));}catch{}
    }
    function fresh(){
      let n=seed();
      if(!validSeed(n))n=1;
      if(n===begun)n=(n+1)>>>0;
      initialize(n,0,0);store();
    }
    try{
      const data=JSON.parse(storage?.getItem(key)??'null');
      if(!data||!validSeed(data.seed)||!Number.isSafeInteger(data.card)||data.card<0||data.card>maxStoredCard||
        !Number.isSafeInteger(data.index)||data.index<0||data.index>5)throw Error('invalid rune session');
      initialize(data.seed,data.card,data.index);
      if(index>steps.length)throw Error('past end of lesson');
    }catch{fresh();}
    return Object.freeze({
      current:()=>({q,steps,index,opened:card+Number(index===steps.length)}),
      advance(){
        if(index>=steps.length)return false;
        index++;store();return true;
      },
      next(){
        if(index!==steps.length)return false;
        card++;index=0;setCard();store();return true;
      },
      reset:fresh
    });
  }
  return Object.freeze({create});
});
