/* Shared home-delivery errand. The tavern still packs the original soup flag. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.WillowmereSupper=api;
})(globalThis,function(){
 'use strict';
 const homes=Object.freeze({
  alden:{person:'Alden',house:'Healer’s Cottage',unlocked:s=>s.story?.healerRescued===true,thanks:'“It’s been too quiet at supper,” Alden says. “Thank you for coming.”'},
  ilya:{person:'Ilya',house:'Bellkeeper’s Cottage',unlocked:s=>s.story?.cottageShadeDefeated===true,thanks:'Ilya sets out a spoon. “This house feels like home again.”'},
  nell:{person:'Nell',house:'West Cottage',unlocked:s=>s.story?.healerRescued===true,thanks:'Nell carries the bowl to her mother’s bedside. “You remembered us.”'}
 });
 const canDeliver=(s,id)=>s&&!s.testKit&&!!homes[id]?.unlocked(s)&&s.inventory?.riverFishSoup===true&&s.story?.riverSuppers?.[id]!==true;
 const questions=[
  {line:'There are 7 spoonfuls. Keep 2 in the pot. How many go in the bowl?',answer:5,choices:[9,4,5]},
  {line:'Give 3 spoonfuls from each of 2 ladles. How many go in the bowl?',answer:6,choices:[6,5,7]}
 ];
 function quiz({destination,read,write,open,back,art,getKey,random=Math.random}){
  const q=questions[Math.min(1,Math.floor(random()*2))],key=getKey?.();
  let served=false;
  function attempt(n){
   if(served||(getKey&&key!==getKey()))return;
   const s=read();
   if(!canDeliver(s,destination)){back();return;}
   if(n!==q.answer){show(true);return;}
   const next={...s,inventory:{...s.inventory},story:{...s.story,riverSuppers:{...s.story?.riverSuppers,[destination]:true}},xp:(Number(s.xp)||0)+2};
   delete next.inventory.riverFishSoup;
   if(write(next)===false){open('Serve the soup','Couldn’t save the delivery.',[{label:'Go back',act:back}],art);return;}
   served=true;
   open('A warm supper',homes[destination].thanks+' · +2 XP',[{label:'Continue',primary:true}],art);
  }
  function show(retry=false){open('Serve the soup',(retry?'Try that count again. ':'')+q.line,[
   ...q.choices.map(n=>({label:String(n),act:()=>attempt(n)})),{label:'Not now',act:back}],art);}
  show();
 }
 function delivery(destination,options){
  return canDeliver(options.read(),destination)?[{label:'Bring '+homes[destination].person+' the soup',
    act:()=>quiz({...options,destination})}]:[];
 }
 return {canDeliver,quiz,delivery};
});
