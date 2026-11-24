/* Four groups of carved marks open one story clue, without a random roll. */
(function(root){
  'use strict';
  const puzzle=Object.freeze({groups:4,perGroup:3,choices:Object.freeze([7,9,12,16])});
  const clue='The mark matches the roots on the alchemist’s survey. Three blue strokes point to the Old Mill. Under the drawing are the words “waterwheel sluice”. Whatever feeds these roots runs through the mill.';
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
