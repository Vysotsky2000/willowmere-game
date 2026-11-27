/* Surface swim math. Clock advances only by explicitly supplied foreground time. */
(function(root){
  'use strict';
  const distances=Object.freeze({goal:8,strong:2,steady:1.6});
  const problems=[
    [3,4,0],[4,5,0],[6,3,0],[4,6,5],[7,3,0],[5,6,4],[4,7,0],[6,4,0],[5,7,2],[3,8,0],[6,6,0]
  ];
  function create({random=Math.random,untimed=false}={}){
    let phase='practice',position=0,misses=0,attempts=0,run=0,remaining=Infinity,last=null;
    let deck=[],current=null;
    function shuffle(values){
      const next=[...values];
      for(let j=next.length-1;j>0;j--){const i=Math.floor(random()*(j+1));[next[i],next[j]]=[next[j],next[i]];}
      return next;
    }
    function question(){
      if(phase==='practice')return {text:'3 × 2',answer:6,choices:[5,6,8],limit:Infinity};
      if(!deck.length)deck=shuffle(problems.filter(q=>!q[2]));
      const [a,b,c]=attempts===3||attempts===5?problems[attempts===3?3:5]:deck.shift();
      const answer=a*b-c, decoys=shuffle([...new Set([answer-1,answer+1,answer+2,answer+4,answer-3])].filter(n=>n>0)).slice(0,2);
      return {text:a+' × '+b+(c?' − '+c:''),answer,choices:shuffle([answer,...decoys]),limit:c?15500:11500,strongFor:c?6500:4600};
    }
    function next(){current=question();remaining=untimed?Infinity:current.limit;}
    function resolve(correct){
      if(phase==='practice'){
        last=correct?'practice':'practice-miss';
        if(correct){phase='cross';next();}
        return last;
      }
      if(phase!=='cross')return null;
      attempts++;
      if(correct){
        last=untimed||current.limit-remaining<=current.strongFor?'strong':'steady';
        position=Math.min(distances.goal,position+distances[last]);misses=0;
        if(position>=distances.goal-1e-8){position=distances.goal;phase='landed';}
      }else{
        last='dip';misses++;
        position=Math.max(0,position-.32);
        if(misses>=3)phase='returned';
      }
      if(phase==='cross'&&attempts>=8)phase='returned';
      if(phase==='cross')next();else current=null;
      return last;
    }
    function view(){
      return {phase,progress:position/distances.goal,remaining,untimed,attempts,last,run,
        prompt:current?.text,choices:current?[...current.choices]:[]};
    }
    function submit(value){return current&&current.choices.includes(value)?resolve(value===current.answer):null;}
    function tick(ms,active=true){
      if(!active||phase!=='cross'||untimed||!Number.isFinite(ms)||ms<=0)return null;
      remaining=Math.max(0,remaining-ms);
      return remaining===0?resolve(false):null;
    }
    function changeTiming(value){
      if(phase!=='practice')return false;untimed=!!value;return true;
    }
    function retry(){
      if(phase!=='returned')return false;
      position=0;misses=0;attempts=0;last=null;deck=[];run++;
      phase='cross';next();return true;
    }
    function cancel(){if(phase==='landed'||phase==='returned'||phase==='cancelled')return false;
      phase='cancelled';current=null;last=null;return true;}
    next();
    return {view,submit,tick,changeTiming,retry,cancel};
  }
  const api=Object.freeze({create});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WillowmereSurfaceCrossing=api;
})(typeof window==='undefined'?globalThis:window);
