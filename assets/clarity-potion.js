/* One earned bottle or primed charge at a time, scoped to a saved hero. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereClarity=api;
})(typeof window==='undefined'?null:window,function(){
  'use strict';
  const KEY='clarityPotion', ORIGIN='willowmere-first-battle-origin';
  function status(s){
    const p=s?.[KEY];
    return {bottle:p?.bottle===true,primed:p?.primed===true,
      active:typeof p?.active==='string'?p.active:''};
  }
  function earn(s){
    const p=status(s);
    if(!s||s.testKit||p.bottle||p.primed)return false;
    s[KEY]={...p,bottle:true};
    return true;
  }
  function drink(s){
    const p=status(s);
    if(!s||s.testKit||!p.bottle||p.primed)return false;
    s[KEY]={...p,bottle:false,primed:true};
    return true;
  }
  function ticket(saveKey,search,storage){
    try{
      const params=new URLSearchParams(search), id=params.get('adventure');
      const stamp=JSON.parse(storage.getItem(ORIGIN)||'null');
      if(id&&id.length<=96&&params.get('villageEncounter')==='crow'&&!params.has('debug')&&
          params.get('qa')!=='1'&&Array.isArray(stamp)&&stamp[0]===saveKey&&stamp[1]==='crow'&&
          stamp[2]===id&&stamp[3]===true)return id;
    }catch(e){}
    return '';
  }
  function encounter(s,token){
    if(!token||!s||s.testKit)return {aided:false,spent:false};
    const p=status(s);
    if(p.active===token)return {aided:true,spent:false};
    if(!p.primed)return {aided:false,spent:false};
    s[KEY]={...p,primed:false,active:token};
    return {aided:true,spent:true};
  }
  function settle(s,token){
    const p=status(s);
    if(!token||p.active!==token)return;
    s[KEY]={...p,active:''};
  }
  return Object.freeze({status,earn,drink,ticket,encounter,settle});
});
