/* Water the carved channels to uncover the same Old Mill rubbing. */
(function(root){
  'use strict';
  const puzzle=Object.freeze({
    groups:4, perGroup:5, wetMarks:Object.freeze([0,12,18]), choices:Object.freeze([17,20,14])
  });
  const allRoots=(1<<puzzle.groups)-1;
  const clue='The root runs under the river to the Old Mill. Cross the stone bridge. Take the stairs under the waterwheel.';
  function brushed(save){
    const seen=save?.story?.gardenRootsBrushed;
    return Number.isInteger(seen)&&seen>=0&&seen<=allRoots?seen:0;
  }
  function brush(save,index){
    if(save?.story?.gardenRootsComplete||!Number.isInteger(index)||index<0||index>=puzzle.groups)return false;
    const before=brushed(save),after=before|(1<<index);
    if(after===before)return false;
    (save.story??={}).gardenRootsBrushed=after;
    return true;
  }
  function answer(save,count){
    if(save?.story?.gardenRootsComplete)return 'complete';
    if(brushed(save)!==allRoots)return 'covered';
    if(count!==puzzle.groups*puzzle.perGroup-puzzle.wetMarks.length)return 'incorrect';
    delete save.story.gardenRootsBrushed;
    save.story.gardenRootsComplete=true;
    (save.inventory??={}).millRootToken=true;
    return 'solved';
  }
  function copyMissingRubbing(save){
    if(!save?.story?.gardenRootsComplete||save.inventory?.millRootToken)return false;
    (save.inventory??={}).millRootToken=true;
    return true;
  }
  const api={puzzle,clue,allRoots,brushed,brush,answer,copyMissingRubbing};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereGardenRootsQuest=api;
})(typeof globalThis!=='undefined'?globalThis:this);
