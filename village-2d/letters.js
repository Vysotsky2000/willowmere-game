/* The album reads existing Bag and Search records; it never awards or writes. */
(function(root){
 'use strict';
 const notes=Object.freeze([
  {id:'searchAldenNote',site:'western-verge',where:'Healer’s roadside verge',margin:'Moth waited on the third river step, staring down into the dark.'},
  {id:'searchLibraryNote',site:'library-lane',where:'Library lane',margin:'The flood register says: “Third step dry at dusk. A bell rang under the water.”'},
  {id:'searchFerrymanNote',site:'riverside-reeds',where:'Riverside reeds',margin:'I tied the boat to the fourth step. Something rang from below the third.'}
 ].map(Object.freeze));
 function describe(save,items={}){
  return notes.map(note=>{
   const original=save?.inventory?.[note.id]===true;
   const filed=original||save?.searchFinds?.[note.site]===true;
   return {id:note.id,where:note.where,original,filed,
    ...(filed?{name:items[note.id]?.name||note.where,text:items[note.id]?.detail||'',margin:note.margin}:{})};
  });
 }
 function mystery(save,items,choice){
  if(!describe(save,items).every(note=>note.filed))return null;
  if(choice==='step')return 'The third step. A bell rang below it before the water rose. What sort of bell rings underwater?';
  if(choice==='cottage'||choice==='boat')return 'Look at the margins again. Which place turns up in all three?';
  return 'Three different people mention the same place. Which was it?';
 }
 const api=Object.freeze({describe,mystery});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereLetters=api;
})(typeof globalThis!=='undefined'?globalThis:this);
