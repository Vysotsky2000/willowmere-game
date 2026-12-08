/* A one-use road surprise. The story save and investigation are never reset. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereMemorySurprise=api;
})(globalThis,function(){
  'use strict';
  const prefix='willowmere-memory-surprise-v1:';
  const ticketKey='willowmere-memory-surprise-ticket-v1';
  const eligible=s=>!!(!s?.testKit&&s?.story?.compassMemoryTaken===true&&!s.story.memoryThief);
  const namespace=key=>prefix+key;
  function read(storage,key){
    try{
      const data=JSON.parse(storage.getItem(namespace(key))||'null');
      return data&&typeof data.nonce==='string'&&Number.isFinite(data.left)?data:null;
    }catch{return null;}
  }
  function arm(storage,key,hero,random=Math.random,nonce=()=>globalThis.crypto.randomUUID()){
    if(!eligible(hero)||!key)return false;
    try{
      storage.setItem(namespace(key),JSON.stringify({nonce:nonce(),left:14000+Math.floor(random()*8000)}));
      return true;
    }catch{return false;}
  }
  function walk(storage,key,ms){
    const s=read(storage,key);
    if(!s||!Number.isFinite(ms)||ms<=0)return false;
    if(s.left<=0)return true;
    try{storage.setItem(namespace(key),JSON.stringify({...s,left:Math.max(0,s.left-ms)}));return true;}
    catch{return false;}
  }
  function road(storage,sessions,key,fromEast=false){
    const s=read(storage,key);
    if(!s||s.left>0)return '';
    try{
      sessions.setItem(ticketKey,JSON.stringify([key,s.nonce,!!fromEast]));
      sessions.removeItem('willowmere-first-battle-origin');
      return '/combat/?villageEncounter=memory-thief&memorySurprise='+encodeURIComponent(s.nonce);
    }catch{return '';}
  }
  function access(storage,sessions,key,nonce){
    try{
      const ticket=JSON.parse(sessions.getItem(ticketKey)||'null'),pending=read(storage,key);
      return ticket?.[0]===key&&ticket[1]===nonce&&pending?.nonce===nonce&&pending.left<=0
        ?{nonce,fromEast:ticket[2]===true}:null;
    }catch{return null;}
  }
  function complete(storage,sessions,key,nonce){
    if(!access(storage,sessions,key,nonce))return false;
    try{storage.removeItem(namespace(key));return true;}
    catch{return false;}
  }
  return Object.freeze({eligible,namespace,read,arm,walk,road,access,complete});
});
