/* An independent rescue, so neither new rooms nor old saves gate the garden sketch. */
(function(root){
 'use strict';
 const tasks=Object.freeze([
  {id:'stock',room:'attic',label:'Crate ledger',title:'Balance the crate order',instruction:'Tap two tags to make 83.',hint:'The two tags must add to 83.',kind:'pick',target:83,options:[38,43,45,52],answer:[0,2]},
  {id:'moth',room:'attic',label:'Ink Moth',title:'Ink Moth',instruction:'Seal three pages before it scatters them.',hint:'Use the seven times table.',kind:'battle',art:'/alchemist-workshop/ink-moth-v1.svg',rounds:[['6 piles × 7 pages',[35,42,49]],['8 piles × 7 pages',[49,63,56]],['9 piles × 7 pages',[64,56,63]]],answer:[1,2,2]},
  {id:'shutters',room:'attic',label:'Roof shutters',title:'Open the roof shutters',instruction:'Tap the totals from least to greatest.',hint:'Work out each tile first.',kind:'order',options:['6 × 7','8 × 7','5 × 9'],answer:[0,2,1]},
  {id:'sky',room:'attic',label:'Star lens',title:'Set the star lens',instruction:'Turn to the mark from his note.',hint:'Multiply before subtracting.',kind:'dial',formula:'9 × 8 − 5 × 7',options:[24,31,37,43],answer:[2]},
  {id:'flows',room:'cellar',label:'Water valves',title:'Open the three valves',instruction:'Share 84 L equally.',hint:'Divide 84 into three equal parts.',kind:'pour',total:84,slots:3,options:[21,24,28,32],answer:[2,2,2]},
  {id:'gnawer',room:'cellar',label:'Valve Gnawer',title:'Valve Gnawer',instruction:'Set the pressure to drive it off.',hint:'Multiply first when you see ×.',kind:'battle',art:'/alchemist-workshop/valve-gnawer-v1.svg',rounds:[['84 − 28',[54,56,62]],['76 − 4 × 9',[36,48,40]],['95 − 7 × 8',[37,39,47]]],answer:[1,2,1]},
  {id:'drums',room:'cellar',label:'Lock drums',title:'Set both lock drums',instruction:'Turn each drum to its answer.',hint:'Work out the brackets first.',kind:'drums',formulas:['7 × (8 − 3)','(60 − 12) ÷ 6'],options:[[30,35,40],[6,8,12]],answer:[1,1]},
  {id:'sluice',room:'cellar',label:'Sluice door',title:'Release the Sluice Door',instruction:'Pull the three levers. Make 28.',hint:'The first lever adds. The next two subtract.',kind:'signed',target:28,stash:40,options:[6,12,18,24],answer:[1,0,2]},
  {id:'latch',room:'refuge',label:'Call to him',title:'“A monster! Stay back!”',instruction:'Tap the answers to block his vials.',hint:'Take away the smaller amount.',kind:'battle',alchemist:true,art:'/assets/portrait-alchemist-quest-v1.webp',rounds:[['Block: 72 − 28',[38,44,50]],['Block: 86 − 47',[29,49,39]],['Block: 91 − 56',[35,45,55]]],answer:[1,2,0]},
  {id:'lift',room:'refuge',label:'Follow him',title:'“I said stay back!”',instruction:'He throws a chain. Set the winch to loosen it.',hint:'Count the links first, then subtract eight.',kind:'dial',alchemist:true,formula:'8 chains × 7 links − 8',options:[43,48,51,56],answer:[1]}
 ].map(t=>{for(const k of ['options','answer','formulas','start','rounds'])if(Array.isArray(t[k]))Object.freeze(t[k]);return Object.freeze(t);}));
 const bits=Object.freeze(Object.fromEntries(tasks.map((t,i)=>[t.id,1<<i])));
 const all=(1<<tasks.length)-1, wings=tasks.filter(t=>t.room!=='refuge').reduce((m,t)=>m|bits[t.id],0);
 const final=Object.freeze({id:'rescued',room:'refuge',label:'Ring Ilya’s bell',title:'The alchemist is safe'});
 const rest=Object.freeze({
  attic:{id:'atticLore',room:'attic',label:'Read margin notes',title:'Thin pages',text:'“The basement wall hides a room. Follow my notes below.”'},
  cellar:{id:'cellarLore',room:'cellar',label:'Look at the drain',title:'Blue water',text:'Small blue lights drift toward Garrick’s garden.'},
  refuge:{id:'refugeLore',room:'refuge',label:'Check his lantern',title:'A steady flame',text:'The lantern is still warm. Someone was here.'}
 });
 function status(save){
  const q=save?.story?.alchemistSearch;
  const clues=Number.isInteger(q?.clues)&&q.clues>=0?q.clues&all:0;
  return {started:q?.started===true,clues,rescued:q?.rescued===true&&clues===all};
 }
 function put(save,state){(save.story||={}).alchemistSearch=state;return state;}
 function start(save){
  const q=status(save);if(!q.started)put(save,{...q,started:true});
  return !q.started;
 }
 function roomOpen(save,name){
  const q=status(save);
  return q.started&&(name==='attic'||name==='cellar'||(name==='refuge'&&(q.clues&wings)===wings));
 }
 function done(q,id){return !!(q.clues&bits[id]);}
 function roomTasks(room){return tasks.filter(t=>t.room===room);}
 function next(save,room){
  const q=status(save);if(!roomOpen(save,room))return null;
  return roomTasks(room).find(t=>!done(q,t.id))||((room==='refuge'&&!q.rescued)?final:null);
 }
 function isCorrect(task,choice){
  if(!task||!Array.isArray(choice)||choice.length!==task.answer.length||
    choice.some(x=>!Number.isInteger(x)))return false;
  if(task.kind==='pick')return new Set(choice).size===2&&choice.every(x=>x>=0&&x<task.options.length)&&
    choice.reduce((sum,i)=>sum+task.options[i],0)===task.target;
  if(task.kind==='signed')return new Set(choice).size===3&&choice.every(x=>x>=0&&x<task.options.length)&&
    task.stash+task.options[choice[0]]-task.options[choice[1]]-task.options[choice[2]]===task.target;
  return choice.every((n,i)=>n===task.answer[i]);
 }
 function solve(save,room,id,choice){
  if(next(save,room)?.id!==id||id===final.id)return false;
  const task=tasks.find(t=>t.id===id);
  if(!isCorrect(task,choice))return false;
  const q=status(save);put(save,{...q,clues:q.clues|bits[id]});return true;
 }
 function rescue(save){
  if(next(save,'refuge')?.id!==final.id)return false;
  const q=status(save);put(save,{...q,rescued:true});
  if(!save.testKit){
   save.xp=(Number.isFinite(save.xp)?save.xp:0)+12;
   save.gold=(Number.isFinite(save.gold)?save.gold:0)+8;
  }
  return true;
 }
 function objective(save){
  const q=status(save);
  if(!q.started)return 'Start the search in the workshop.';
  if(q.rescued)return 'The alchemist is safe.';
  if(roomOpen(save,'refuge'))return 'Find the hidden refuge below the cellar.';
  const a=roomTasks('attic').some(t=>!done(q,t.id)), c=roomTasks('cellar').some(t=>!done(q,t.id));
  return a&&c?'Search the attic or cellar.':a?'Finish the attic clues.':'Finish the cellar clues.';
 }
 const api=Object.freeze({tasks,bits,all,wings,final,rest,status,start,roomOpen,done,roomTasks,next,isCorrect,solve,rescue,objective});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereAlchemistSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
