/* Optional, atomic tavern and home errands. Wrong answers, leaving or
   changing hero never consume fish, soup or money. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./willowmere-inventory.js'):root.WillowmereInventory);
 if(node)module.exports=api;
 else root.WillowmereSupper=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(inventory){
 'use strict';
 const count=n=>Math.max(0,Math.floor(Number(n)||0));
 const usable=s=>!!s&&!s.testKit;
 const silver=s=>count(s?.silver);
 const perchCount=s=>inventory?.perchCount?.(s)??(s?.inventory?.riverPerch===true?1:0);
 const canSell=s=>usable(s)&&perchCount(s)>0;
 const soup=s=>s?.inventory?.riverFishSoup===true;
 const canCook=s=>canSell(s)&&!soup(s)&&(silver(s)>=2||count(s.gold)>=1);
 const canExchange=s=>usable(s)&&silver(s)>=4;
 const homes=Object.freeze({
  alden:{person:'Alden',house:'Healer’s Cottage',unlocked:s=>s.story?.healerRescued===true,thanks:'“It’s been too quiet at supper,” Alden says. “Thank you for coming.”'},
  ilya:{person:'Ilya',house:'Bellkeeper’s Cottage',unlocked:s=>s.story?.cottageShadeDefeated===true,thanks:'Ilya sets out a spoon. “This house feels like home again.”'},
  nell:{person:'Nell',house:'West Cottage',unlocked:s=>s.story?.healerRescued===true,thanks:'Nell carries the bowl to her mother’s bedside. “You remembered us.”'}
 });
 const canDeliver=(s,id)=>usable(s)&&!!homes[id]?.unlocked(s)&&soup(s)&&s.story?.riverSuppers?.[id]!==true;
 const question=(line,answer,choices,award=0)=>Object.freeze({line,answer,choices:Object.freeze(choices),award});
 const tasks={
  sell:[question('Mara offers 5 silver and keeps 2 for scaling. How much do you get?',3,[2,3,7],3),
   question('Mara sets aside 6 silver, then takes 4 back for the market stall. What remains?',2,[2,4,10],2)],
  cook:[question('The pot needs 8 ladles of stock. Mara adds 3. How many are still needed?',5,[4,5,11]),
   question('Use 3 slices of carrot for each of 2 servings. How many slices do you need?',6,[5,8,6])],
  deliver:[question('There are 7 spoonfuls. Keep 2 in the pot. How many go in the bowl?',5,[9,4,5]),
   question('Give 3 spoonfuls from each of 2 ladles. How many go in the bowl?',6,[6,5,7])]
 };
 function pick(id,random=Math.random){const list=tasks[id];return list?.[Math.min(list.length-1,Math.max(0,Math.floor(random()*list.length)))]||null;}
 function transaction(s,id,q,answer,destination){
  if(!tasks[id]?.includes(q))return {status:'unavailable'};
  if(!(id==='sell'?canSell(s):id==='cook'?canCook(s):canDeliver(s,destination)))return {status:'unavailable'};
  if(answer!==q.answer)return {status:'retry'};
  const updated={...s,story:{...s.story},inventory:{...s.inventory}};
  if(id==='sell'||id==='cook'){
   // Refuse the transaction if a stale inventory module cannot update the stack safely.
   if(!inventory?.changePerch?.(updated,-1))return {status:'unavailable'};
  }
  if(id==='sell')updated.silver=silver(s)+q.award;
  if(id==='cook'){
   updated.inventory.riverFishSoup=true;
   if(silver(s)>=2)updated.silver=silver(s)-2;else updated.gold=count(s.gold)-1;
  }
  if(id==='deliver'){
   delete updated.inventory.riverFishSoup;
   updated.story.riverSuppers={...s.story?.riverSuppers,[destination]:true};
   updated.xp=count(s.xp)+2;
  }
  return {status:'ok',save:updated};
 }
 function exchange(s){return canExchange(s)?{...s,silver:silver(s)-4,gold:count(s.gold)+1}:null;}
 function quiz({id,destination,read,write,open,back,art,getKey,random=Math.random}){
  const task=pick(id,random),key=getKey?.();
  if(!task)return;
  const heading=id==='sell'?'Barter with Mara':id==='cook'?'Cook river fish soup':'Serve the soup';
  const show=(retry=false)=>open(heading,(retry?'Try that count again. ':'')+task.line,[
   ...task.choices.map(n=>({label:String(n),act:()=>{
    if(getKey&&key!==getKey())return;
    const result=transaction(read(),id,task,n,destination);
    if(result.status==='retry'){show(true);return;}
    if(result.status!=='ok'){back();return;}
    if(write(result.save)===false){open(heading,'Couldn’t save. Your ingredients and coins are unchanged.',[{label:'Go back',act:back}],art);return;}
    const headline=id==='sell'?'Perch sold':id==='cook'?'River fish soup':'A warm supper';
    const line=id==='sell'?'You earned '+task.award+' silver. Mara trades 4 silver for 1 gold.':id==='cook'?
     'A warm bowl for Alden, Nell or Ilya. Bring it to their cottage.':homes[destination].thanks+' · +2 XP';
    open(headline,line,[{label:'Continue',primary:true}],art);
   }})),{label:'Not now',act:back}
  ],art);
  show();
 }
 function delivery(destination,options){
  return canDeliver(options.read(),destination)?[{label:'Bring '+homes[destination].person+' the soup',
    act:()=>quiz({...options,id:'deliver',destination})}]:[];
 }
 return {silver,perchCount,canSell,canCook,canExchange,canDeliver,pick,transaction,exchange,quiz,delivery};
});
