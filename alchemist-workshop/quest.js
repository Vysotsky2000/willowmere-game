(function(root){
  'use strict';
  const recipe = Object.freeze({vials:3, volume:4, choices:Object.freeze([7,12,16,24])});
  function measured(save){
    return save?.story?.alchemistBenchMeasured ?? !!save?.story?.alchemistWorkshopComplete;
  }
  function answer(save,volume){
    if (measured(save)) return 'complete';
    if (volume !== recipe.vials * recipe.volume) return 'incorrect';
    (save.story ||= {}).alchemistBenchMeasured = true;
    return 'solved';
  }
  const api = Object.freeze({recipe,measured,answer});
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.WillowmereWorkshopQuest = api;
})(globalThis);
