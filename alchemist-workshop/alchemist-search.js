/* Translate the original ten clue bits at the point where a hero resumes.
   A recorded rescue is authoritative, even on an incomplete older save. */
(function(root){
  'use strict';
  function resume(story){
    const legacy = story?.alchemistSearch;
    if (legacy?.rescued) return {beat: 'done', step: 0};
    const bits = Number.isInteger(legacy?.clues) ? legacy.clues & 1023 : 0;
    if (bits & 512) return {beat: 'bell', step: 0};
    if (bits & 256) return {beat: 'refuge', step: 1};
    if ((bits & 240) === 240) return {beat: 'refuge', step: 0};
    if ((bits & 240) || (bits & 15) === 15) return {beat: 'cellar', step: 0};
    if (bits & 15) return {beat: 'attic', step: 0};
    return {beat: legacy?.started ? 'catch1' : 'glass', step: 0};
  }
  const api = {resume};
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.WillowmereLegacySearch = api;
})(globalThis);
