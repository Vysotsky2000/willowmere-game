/* The workshop measurement is repeatable until solved, and has no random roll. */
(function(root){
  'use strict';
  const recipe=Object.freeze({vials:3,volume:4,choices:Object.freeze([7,12,16,24])});
  const clue='Beneath Garrick’s riverbank garden, the roots converge under the old stone border. A narrow maintenance opening is drawn beneath the wall. Someone has inked over it in blue.';
  function answer(save,volume){
    if(save?.story?.alchemistWorkshopComplete)return 'complete';
    if(volume!==recipe.vials*recipe.volume)return 'incorrect';
    save.story=save.story||{};save.inventory=save.inventory||{};
    save.story.alchemistWorkshopComplete=true;save.inventory.gardenSurveySketch=true;
    return 'solved';
  }
  const api={recipe,clue,answer};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereWorkshopQuest=api;
})(typeof globalThis!=='undefined'?globalThis:this);
