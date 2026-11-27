/* Timed freshwater dive; no world, inventory, or save access. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.WillowmereCurrentDive=api;
})(typeof globalThis==='undefined'?globalThis:this,function(){
 'use strict';
 const maxAir=36000, fastAt=3700, maximumDepth=100, riseGoal=2.85;
 const down=[
  [7,'×',8],[9,'×',8],[26,'+',17],[59,'−',24],[8,'×',6],[9,'×',7],
  [28,'+',36],[75,'−',28],[7,'×',6],[8,'×',8],[37,'+',26],[62,'−',27]
 ];
 const up=[[9,'×',6],[46,'+',27],[81,'−',36],[8,'×',7],[38,'+',29],[73,'−',28]];
 const end=new Set(['surfaced','drowned','left']);
 const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
 function create({random=Math.random,practice=true,clapper=false,clam=true}={}){
  let phase,air,depth,rise,reachedBed,clock,streak,elapsed,step,held,prompt,downDeck,upDeck;
  function shuffle(sequence){
   const pool=sequence.slice();
   for(let i=pool.length-1;i>0;i--){
    const j=clamp(Math.floor(random()*(i+1)),0,i);
    [pool[i],pool[j]]=[pool[j],pool[i]];
   }
   return pool;
  }
  function next(){
   clock=0;
   if(!['practice','descent','ascent'].includes(phase)){prompt=null;return;}
   let fact=[7,'×',6];
   if(phase==='descent'){if(!downDeck.length)downDeck=shuffle(down);fact=downDeck.shift();}
   if(phase==='ascent'){if(!upDeck.length)upDeck=shuffle(up);fact=upDeck.shift();}
   const [a,op,b]=fact;
   const answer=op==='×'?a*b:op==='+'?a+b:a-b;
   const errors=op==='×'?[a,b]:[1,10,2];
   const decoys=shuffle([...new Set(errors.flatMap(n=>[answer-n,answer+n]))]).slice(0,2);
   prompt={text:a+' '+op+' '+b,answer,options:shuffle([answer,...decoys]),serial:++step};
  }
  function begin(lesson){
   phase=lesson?'practice':'descent';air=maxAir;depth=0;rise=0;reachedBed=false;
   clock=0;streak=0;elapsed=0;step=0;held={clapper:false,clam:false};downDeck=[];upDeck=[];next();
  }
  function drown(){phase='drowned';air=0;held={clapper:false,clam:false};next();return 'drowned';}
  function tick(ms,visible=true){
   if(!visible||!Number.isFinite(ms)||ms<=0||!['descent','bed','ascent'].includes(phase))return null;
   elapsed+=ms;clock+=ms;air=Math.max(0,air-ms*(phase==='bed'?.7:1));
   return air===0?drown():null;
  }
  function answer(value){
   if(!prompt?.options.includes(value))return null;
   if(phase==='practice'){
    if(value!==prompt.answer)return 'practice-miss';
    phase='descent';next();return 'practice';
   }
   if(value!==prompt.answer){
    streak=0;air=Math.max(0,air-4600);
    if(!air)return drown();
    if(phase==='descent')depth=Math.max(0,depth-10);
    if(phase==='ascent')rise=Math.max(0,rise-.42);
    next();return 'slip';
   }
   const quick=clock<=fastAt;
   streak=quick?streak+1:0;
   if(phase==='descent'){
    depth=Math.min(maximumDepth, depth+(quick?25:20)+(streak>=2?3:0));
    if(depth>=maximumDepth){phase='bed';reachedBed=true;next();return 'bed';}
   }else{
    rise+=quick?1.5:1;
    if(rise>=riseGoal){phase='surfaced';rise=riseGoal;next();return 'surfaced';}
   }
   next();return streak>=2?'glide':quick?'kick':'steady';
  }
  function collect(item){
   if(phase!=='bed'||!((item==='clapper'&&clapper)||(item==='clam'&&clam))||held[item])return false;
   held={...held,[item]:true};return true;
  }
  function ascend(){
   if(phase==='practice'||(phase==='descent'&&depth===0))return leave();
   if(phase!=='descent'&&phase!=='bed')return null;
   phase='ascent';rise=Math.max(0,(1-depth/maximumDepth)*riseGoal*.73);
   streak=0;next();return 'ascent';
  }
  function leave(){
   if(end.has(phase))return null;
   held={clapper:false,clam:false};phase='left';next();return 'left';
  }
  function retry(){
   if(phase!=='drowned')return false;
   begin(false);return true;
  }
  function view(){
   const level=phase==='ascent'||phase==='surfaced'?depth*(1-rise/riseGoal):depth;
   return {phase,air,maxAir,depth:level,streak,elapsed,reachedBed,loot:{...held},
    canTakeClam:phase==='bed'&&clam&&!held.clam,canTakeClapper:phase==='bed'&&clapper&&!held.clapper,
    question:prompt&&{text:prompt.text,serial:prompt.serial,options:[...prompt.options]}};
  }
  begin(practice);return {view,tick,answer,collect,ascend,leave,retry};
 }
 return {create,maxAir};
});
