/* One pending sixes fact, local to the existing character save. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereRatReview=api;
})(typeof globalThis==='undefined'?globalThis:this,function(){
 'use strict';
 const delay=180000,key='ratReview',valid=n=>Number.isInteger(n)&&n>=4&&n<=9;
 function ticket(saveKey,search,storage){
  try{
   const q=new URLSearchParams(search), token=q.get('adventure');
   if(!token||q.get('villageEncounter')!=='rat'||q.has('ratPack')||q.has('debug')||q.get('qa')==='1')return '';
   const stamp=JSON.parse(storage.getItem('willowmere-first-battle-origin')||'null');
   return Array.isArray(stamp)&&stamp.length===4&&stamp[0]===saveKey&&stamp[1]==='rat'&&stamp[2]===token&&stamp[3]===true?token:'';
  }catch(e){return '';}
 }
 const eligible=(s,b)=>!!b?.ratReviewTicket&&b.id==='rat'&&b.source==='roam'&&!b.pack&&!s?.testKit&&Number(s?.roamWins)>0;
 function pending(s){
  const p=s?.[key];
  return valid(p?.n)&&Number.isSafeInteger(p.at)&&p.at>0&&Number.isSafeInteger(p.wins)&&p.wins>0&&typeof p.token==='string'&&p.token?p:null;
 }
 function due(s,b,now=Date.now()){
  const p=pending(s);
  return eligible(s,b)&&p&&p.token!==b.ratReviewTicket&&(s.roamWins>p.wins||now-p.at>=delay)?p.n:null;
 }
 function miss(s,b,n,now=Date.now()){
  if(!eligible(s,b)||!valid(n))return false;
  const p=pending(s);
  if(p&&p.n!==n)return false; // Preserve the older unreviewed fact.
  s[key]={n,at:now,wins:s.roamWins,token:b.ratReviewTicket};
  return true;
 }
 function clear(s,b,n){
  if(!eligible(s,b)||!valid(n)||pending(s)?.n!==n)return false;
  delete s[key];return true;
 }
 return Object.freeze({ticket,due,miss,clear,eligible});
});
