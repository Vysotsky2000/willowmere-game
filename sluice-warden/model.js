/* Two-column match combat is independent of the normal battle engine. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereSluice=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const HITS=4,PHASES=2,authentic=new WeakSet();
 const deck=[
  [[3,4],[3,5],[4,4],[3,7],[4,6],[5,5],[3,9],[4,7],[5,6],[6,6],[4,8],[5,9]],
  [[5,7],[6,7],[6,8],[7,7],[6,9],[7,8],[7,9],[8,8],[8,9],[9,9],[6,11],[7,11]]
 ];
 function canEnter(s){
  return !!(s?.story?.sluiceWardenDefeated||(s?.story?.gardenRootsComplete&&s?.inventory?.millRootToken));
 }
 function mix(a,rng){
  for(let j=a.length-1;j>0;j--){const k=Math.min(j,Math.floor(rng()*(j+1)));[a[j],a[k]]=[a[k],a[j]];}
  return a;
 }
 function create(rng=Math.random){
  let s={phase:1,hits:0,matched:0,done:false,ready:false,selected:null,equations:[],products:[]},queue=[];
  function deal(){
   s.equations=queue.splice(0,3);s.products=mix(s.equations.map(x=>x.value),rng);
  }
  function begin(){
   if(s.ready||s.done)return false;
   queue=mix(deck[s.phase-1].map(([a,b])=>({a,b,value:a*b})),rng);
   deal();s.ready=true;return true;
  }
  function snapshot(){return {...s,selected:s.selected?{...s.selected}:null,equations:s.equations.map(x=>({...x})),products:[...s.products]};}
  function pick(side,value){
   if(!s.ready||s.done||!['equation','product'].includes(side)||
     !(side==='equation'?s.equations.some(e=>e.value===value):s.products.includes(value)))return {kind:'ignore'};
   if(!s.selected||s.selected.side===side){
    s.selected=s.selected?.value===value?null:{side,value};
    return {kind:'select'};
   }
   const previous=s.selected;s.selected=null;
   if(previous.value!==value)return {kind:'wrong',attempt:[previous,{side,value}]};
   s.hits++;s.matched++;
   if(s.hits===HITS){
    s.equations=[];s.products=[];s.ready=false;
    if(s.phase===PHASES){s.done=true;return {kind:'victory'};}
    s.phase++;s.hits=0;
    return {kind:'phase'};
   }
   // New equations and answers arrive together. Adding just one of each
   // gave their match away without requiring a calculation.
   deal();
   return {kind:'strike'};
  }
  function clear(){s.selected=null;}
  const controller=Object.freeze({begin,snapshot,pick,clear});
  authentic.add(controller);return controller;
 }
 function claim(save,battle){
  if(!canEnter(save)||save?.testKit||!authentic.has(battle)||!battle.snapshot().done||battle.snapshot().matched!==HITS*PHASES)return 'ineligible';
  if(save.story?.sluiceWardenDefeated)return 'already';
  save.story=save.story||{};save.inventory=save.inventory||{};
  save.story.sluiceWardenDefeated=true;save.inventory.sluiceSeal=true;
  return 'earned';
 }
 return Object.freeze({HITS,PHASES,canEnter,create,claim});
});
