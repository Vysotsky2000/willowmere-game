/* Optional in-shop recovery. No stock, equipment or chapter flags change. */
(function(root){
 'use strict';
 const point=Object.freeze({id:'stock-ledger',name:'Search beneath the broken shelf',x:365,y:652,r:42});
 const reward=6;
 function stage(save){
  if(save?.testKit)return 'disabled';
  const phase=save?.story?.wornShieldLedger;
  return ['looking','found','returned'].includes(phase)?phase:'unstarted';
 }
 function advance(save,action){
  if(!save||typeof save!=='object')return false;
  const current=stage(save),match={accept:'unstarted',find:'looking',return:'found'};
  if(!Object.hasOwn(match,action)||current!==match[action])return false;
  save.story={...save.story,wornShieldLedger:{accept:'looking',find:'found',return:'returned'}[action]};
  if(action==='return')save.gold=Math.max(0,Number(save.gold)||0)+reward;
  return true;
 }
 const api=Object.freeze({point,reward,stage,advance});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereStockLedger=api;
})(typeof globalThis!=='undefined'?globalThis:this);
