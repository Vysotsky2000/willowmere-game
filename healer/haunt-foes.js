/* The cottage’s wandering nuisances. Painted alpha-only sprites;
 * the room and its existing light stay separate from both silhouettes. */
(function(root){
 'use strict';
 const foes=Object.freeze([
  Object.freeze({id:'cottage-wisp',name:'Floorboard Wisp',art:'/healer/floorboard-wisp-painterly-v2.svg',omen:'A blue wisp slips up between the floorboards.',victory:'The wisp curls into a thread of smoke and slips back through the boards.'}),
  Object.freeze({id:'cursed-hairball',name:'Cursed Hairball',art:'/healer/cursed-hairball-painterly-v2.svg',omen:'Something Moth coughed up rolls uphill. It has eyes.',victory:'The hairball flops into a thoroughly ordinary knot of cat fur.'})
 ]);
 const known=id=>foes.find(x=>x.id===id);
 const pick=roll=>Number.isFinite(roll)&&roll>=0&&roll<.48?foes[roll<.24?0:1]:null;
 // The source connector accepts text; unwrap the native alpha PNG once
 // before the battle renderer sees it. Never inject SVG markup into the DOM.
 async function loadArt(img,id,fetcher=root.fetch){
  const foe=known(id);
  if(!foe||typeof fetcher!=='function')return false;
  try{
   const res=await fetcher(foe.art,{credentials:'same-origin',redirect:'error'});
   if(!res.ok)return false;
   const body=await res.text();
   if(body.length>420000)return false;
   const png=body.match(/<image\b[^>]*\bhref="(data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2})"/);
   if(!png)return false;
   img.src=png[1];return true;
  }catch{return false;}
 }
 const api=Object.freeze({foes,known,pick,loadArt});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WillowmereHauntFoes=api;
})(globalThis);
