(function(root){
  'use strict';
  const legacy = typeof module === 'object' && module.exports ? require('./alchemist-search.js') : root.WillowmereLegacySearch;
  const beats = ['glass','catch1','catch2','attic','cellar','refuge','bell','sketch','done'];
  function status(save){
    const story = save?.story, stored = story?.alchemistChase;
    if (story?.alchemistSearch?.rescued && stored?.beat !== 'sketch') return {beat:'done', step:0};
    if (!beats.includes(stored?.beat)) return legacy.resume(story);
    const step = stored.beat === 'refuge' && Number.isInteger(stored.step) ? Math.min(2, Math.max(0, stored.step)) : 0;
    return {beat:stored.beat, step};
  }
  function bellRetries(save){
    const value=save?.story?.alchemistBellRetries;
    return Number.isSafeInteger(value)&&value>0?value:0;
  }
  function failBell(save,attempt){
    if(status(save).beat!=='bell'||bellRetries(save)!==attempt)return false;
    save.story.alchemistBellRetries=Math.min(Number.MAX_SAFE_INTEGER,attempt+1);
    // Previous potion splashes and wards do not belong to the rematch.
    delete save.potionGuard;
    return put(save,'cellar');
  }
  function canReplay(save){
    return !!(save?.story?.alchemistWorkshopComplete || save?.story?.alchemistSearch?.rescued);
  }
  function createReplay(save){
    if (!canReplay(save)) return null;
    // Saves are plain JSON. Gear, inventory and all unrelated quest data must
    // be independent even when an existing object is passed by a caller.
    const draft = structuredClone(save);
    draft.story.alchemistChase = {beat:'glass',step:0};
    delete draft.story.alchemistBellRetries;
    draft.story.alchemistSearch = {started:false,clues:0,rescued:false};
    delete draft.alchemistWorkshopPosition;
    delete draft.potionGuard;
    draft.testKit = true;
    return draft;
  }
  function canResumeReplay(save,draft){
    return canReplay(save) && draft?.testKit === true && beats.includes(draft.story?.alchemistChase?.beat) && status(draft).beat !== 'done';
  }
  function put(save, beat, step = 0){
    (save.story ||= {}).alchemistChase = {beat,step};
    return true;
  }
  function advanceStep(save, expected, next){
    const current = status(save);
    if (expected !== 'refuge' || current.beat !== expected || next !== current.step+1 || next > 2) return false;
    return put(save, expected, next);
  }
  function solve(save,expected){
    const {beat,step} = status(save), index = beats.indexOf(expected);
    if (beat !== expected || index < 0 || index >= beats.indexOf('bell') || (beat === 'refuge' && step !== 2)) return false;
    return put(save, beats[index+1],expected==='cellar'&&bellRetries(save)?2:0);
  }
  function roomOpen(save,room){
    const index = beats.indexOf(status(save).beat);
    return room === 'workshop' || room === 'glass' || (['attic','cellar','refuge'].includes(room) && index >= beats.indexOf(room));
  }
  function rescue(save){
    if (status(save).beat !== 'bell' || save.story?.alchemistSearch?.rescued) return false;
    put(save,'sketch');
    delete save.story.alchemistBellRetries;
    delete save.potionGuard;
    save.story.alchemistSearch = {...save.story.alchemistSearch, started:true, clues:1023, rescued:true};
    // Distinguish the old bench-only unlock from the new independent bench puzzle.
    if (!save.story.alchemistWorkshopComplete && !save.story.alchemistBenchMeasured) save.story.alchemistBenchMeasured = false;
    grantSketch(save);
    if (!save.testKit){
      save.xp = (Number.isFinite(save.xp) ? save.xp : 0) + 12;
      save.gold = (Number.isFinite(save.gold) ? save.gold : 0) + 8;
    }
    return true;
  }
  function grantSketch(save){
    (save.story ||= {}).alchemistWorkshopComplete = true;
    (save.inventory ||= {}).gardenSurveySketch = true;
  }
  function recoverSketch(save){
    if (!save.story?.alchemistSearch?.rescued && !save.story?.alchemistWorkshopComplete) return false;
    if (save.inventory?.gardenSurveySketch && save.story.alchemistWorkshopComplete) return false;
    if (!save.story.alchemistWorkshopComplete) save.story.alchemistBenchMeasured ??= false;
    grantSketch(save);
    return true;
  }
  function dismissSketch(save){return status(save).beat === 'sketch' && put(save,'done');}
  const api = Object.freeze({status,solve,advanceStep,bellRetries,failBell,rescue,recoverSketch,dismissSketch,roomOpen,canReplay,createReplay,canResumeReplay});
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.WillowmereChaseState = api;
})(globalThis);
