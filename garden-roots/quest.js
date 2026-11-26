/* Four groups of carved marks open one story clue, without a random roll. */
(function(root){
  'use strict';
  const puzzle=Object.freeze({groups:4,perGroup:3,choices:Object.freeze([7,9,12,16])});
  const clue='Optional: Find the Old Mill on Village Map. Look for stairs under the waterwheel.';
  function answer(save,count){
    if(save?.story?.gardenRootsComplete)return 'complete';
    if(count!==puzzle.groups*puzzle.perGroup)return 'incorrect';
    save.story=save.story||{};save.inventory=save.inventory||{};
    save.story.gardenRootsComplete=true;save.inventory.millRootToken=true;
    return 'solved';
  }
  const api={puzzle,clue,answer};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereGardenRootsQuest=api;
})(typeof globalThis!=='undefined'?globalThis:this);
