import assert from 'node:assert/strict';
import test from 'node:test';
import alden from '../healer/alden-dialogue.js';

test('Alden follows the saved chapter and the next unfinished interaction in each room', () => {
  const save = {story: {}, inventory: {}, hp: 4, xp: 9};
  function expectNext(place, words) {
    const before = structuredClone(save);
    const clue = alden.objective(save);
    assert.equal(clue.place, place);
    assert.match(clue.text, words);
    assert.ok(clue.art && clue.alt);
    assert.match(clue.intent, /^I (need|want) /);
    assert.notEqual(clue.clue, clue.text, 'Alden adds a clue beyond the room objective');
    assert.ok(clue.intent.length <= 38, clue.intent);
    assert.ok(clue.clue.length > 0 && clue.clue.length <= 90, clue.clue);
    assert.deepEqual(save, before, 'Reading a clue must not advance a quest or award anything');
  }

  expectNext('Western lane', /battle.*lockpicks/);
  save.inventory.lockpickTools = true;
  expectNext('Healer’s Cottage', /lockpicks.*door/);
  save.story.healerDoorOpen = true;
  expectNext('Healer’s Cottage', /treatment table/);
  save.story.healerShades = 2;
  expectNext('Healer’s Cottage', /dark corner/);
  save.story.healerShades = 6;
  expectNext('Healer’s Cottage', /sickbed/);
  save.story.healerShades = 7;
  expectNext('Healer’s Cottage', /Moth/);
  save.story.healerCatFreed = true;
  expectNext('Healer’s Cottage', /boards/);
  save.story.healerBarricadeRemoved = true;
  expectNext('Healer’s Cottage', /lock/);
  save.story.healerInnerLockOpened = true;
  expectNext('Healer’s Cottage', /Open.*treatment-room/);

  const transitions = [
    ['healerRescued', 'Lantern Tavern', /Find Mara/],
    ['tavernDoorOpen', 'Lantern Tavern', /cellar door/],
    ['tavernVisited', 'Lantern Tavern', /cellar door/],
    ['tavernRatScoutsDefeated', 'Lantern Tavern', /pantry sacks/],
    ['tavernRatsCleared', 'Lantern Tavern', /cellar door/],
    ['tavernClueRead', 'Lantern Tavern', /candle.*table/],
    ['tavernShadeCleared', 'Lantern Tavern', /Tell Mara/],
    ['tavernQuestComplete', 'House of Books', /open book/],
    ['libraryPageRead', 'House of Books', /whispering shelf/],
    ['libraryShadeDefeated', 'House of Books', /Open the archive cabinet/],
    ['libraryCabinetOpen', 'House of Books', /Face the Librarian/],
    ['libraryWraithDefeated', 'House of Books', /Visit the House/],
    ['libraryQuestComplete', 'Worn Shield', /barred door/],
    ['shopDoorOpen', 'Worn Shield', /Face the raiders/],
    ['forgeRescue', 'Worn Shield', /Untie Torren/],
    ['forgeRescue:free', 'Worn Shield', /Ask Torren/],
    ['outfitterQuest', 'Worn Shield', /chipped swords/],
    ['outfitterStage', 'Worn Shield', /armour/],
    ['outfitterQuestComplete', 'Bellkeeper’s Cottage', /journal/],
    ['cottageJournalRead', 'Bellkeeper’s Cottage', /stopped clock/],
    ['cottageClockSet', 'Bellkeeper’s Cottage', /mirror/],
    ['cottageMirrorHeard', 'Bellkeeper’s Cottage', /handbell by the door/],
    ['cottageBellTuned', 'Bellkeeper’s Cottage', /handbell again/],
    ['cottageShadeDefeated', 'Bellkeeper’s Cottage', /Talk to Ilya/],
    ['cottageComplete', 'Alchemist’s Workshop', /violet glass room/],
    ['alchemistWorkshopComplete', 'Alchemist’s Workshop', /survey sketch/]
  ];
  for (const [flag, place, words] of transitions) {
    if (flag.startsWith('forgeRescue')) save.story.forgeRescue = flag.includes(':free') ? 'free' : 'ropes';
    else save.story[flag] = true;
    expectNext(place, words);
  }

  save.inventory.gardenSurveySketch = true;
  expectNext('Garrick’s Cottage', /root marks/);
  save.story.gardenRootsComplete = true;
  expectNext('Garrick’s Cottage', /Copy the Old Mill rubbing/); // An old save can lack the rubbing.
  save.inventory.millRootToken = true;
  expectNext('Old Mill', /rubbing under the waterwheel/);
  save.story.sluiceWardenDefeated = true;
  expectNext('East Village', /roots are carrying daylight/);
  save.story.eastSunriseFreed = true;
  expectNext('Chapter complete', /Third Arch/);
});

test('old saves with grandfathered access and an unfinished earlier chapter keep the real objective', () => {
  assert.match(alden.objective({story: {healerRescued: true, tavernClueRead: true}}).text, /candle.*table/);
  assert.match(alden.objective({story: {healerRescued: true, libraryPageRead: true}}).text, /Find Mara/);
  assert.match(alden.objective({story: {healerRescued: true, tavernQuestComplete: true,
    libraryQuestComplete: true, forgeRescue: 'free', outfitterQuest: 'active', outfitterStage: 1}}).text, /armour/);
});

test('the first choice and reply show the current landmark without revealing a later library step', () => {
  const story = {healerRescued: true, tavernQuestComplete: true};
  const read = () => alden.objective({story});
  const page = read();
  assert.equal(page.intent, 'I need the torn page');
  assert.match(page.clue, /open book on the left table.*numbers/);
  assert.doesNotMatch(page.clue, /whisper|shade|cabinet|librarian/i);

  story.libraryPageRead = true;
  const shelf = read();
  assert.match(shelf.intent, /face the Moon Shade/);
  assert.match(shelf.clue, /past the tables.*whispering shelf/);
  assert.doesNotMatch(shelf.clue, /cabinet|librarian/i);

  story.libraryShadeDefeated = true;
  const cabinet = read();
  assert.match(cabinet.intent, /open the archive cabinet/);
  assert.match(cabinet.clue, /brass lock.*back right/);
  assert.doesNotMatch(cabinet.clue, /librarian/i);
  assert.equal(new Set([page.crop, shelf.crop, cabinet.crop]).size, 3);

  // The shipped archive handler honors an open cabinet even without earlier flags.
  delete story.libraryPageRead;
  delete story.libraryShadeDefeated;
  story.libraryCabinetOpen = true;
  assert.match(read().intent, /face the Librarian/);
});

test('old saves follow the real door and the earliest unfinished chapter on Village Map', () => {
  const story = {healerRescued: true};
  assert.match(alden.objective({story}).clue, /Strength/);
  assert.doesNotMatch(alden.objective({story}).clue, /your lockpicks/);
  assert.match(alden.objective({story, inventory: {lockpickTools: true}}).clue, /your lockpicks/);
  // The library allowed old visitors through early, even if Mara still needs help.
  story.libraryQuestComplete = true;
  assert.match(alden.objective({story}).intent, /open the tavern/);
  story.tavernDoorOpen = true;
  assert.match(alden.objective({story}).intent, /find the cellar rats/);
  story.tavernQuestComplete = true;
  assert.match(alden.objective({story}).intent, /open the Worn Shield/);
});

test('a finished bench or clock puzzle gives its handoff instead of repeating work', () => {
  const story = {healerRescued: true, tavernQuestComplete: true, libraryQuestComplete: true,
    forgeRescue: 'free', outfitterQuest: 'active', outfitterBench: {place: 'racks', size: 2, groups: 3}};
  const read = () => alden.objective({story});
  assert.match(read().intent, /return the buckles/);
  story.outfitterStage = 1;
  assert.match(read().intent, /mend the chain shirt/);
  story.outfitterBench = {place: 'shelf', size: 4, groups: 3};
  assert.match(read().intent, /lift the mended mail/);
  story.outfitterQuestComplete = true;
  story.cottageJournalRead = true;
  story.cottageClockEcho = {catches: 3, careful: 1, missed: false};
  assert.match(read().intent, /wind the clock/);
  story.cottageClockEcho.missed = true;
  assert.match(read().intent, /fix the stopped clock/);
  story.cottageClockSet = true;
  assert.match(read().intent, /find the mirror/);
});

test('after finding the rubbing, Alden names the real Old Mill stairs action', () => {
  const story = {healerRescued: true, tavernQuestComplete: true, libraryQuestComplete: true,
    outfitterQuestComplete: true, cottageComplete: true, alchemistWorkshopComplete: true,
    gardenRootsComplete: true};
  const save = {story, inventory: {millRootToken: true}};
  const clue = alden.objective(save);
  assert.match(clue.place, /Old Mill/);
  assert.match(clue.clue, /Take the stairs under the waterwheel/);
  assert.doesNotMatch(clue.clue, /choose Follow the rubbing/);
  assert.ok(clue.clue.length <= 90);
  story.sluiceWardenDefeated = true;
  assert.doesNotMatch(alden.objective(save).clue, /stairs under the waterwheel/);
});

test('Alden’s East Village advice follows the last saved clue without changing progress', () => {
  const save = {story: {healerRescued: true, sluiceWardenDefeated: true}, inventory: {riverPerch: true}};
  const beats = [
    [null, 'I want to follow the roots', /stone bridge.*Old Mill/, 'blackwater-row'],
    ['eastVisited', 'I need to find Brina’s bakery', /main street.*door marked Brina/, 'brina'],
    ['eastBrinaHeard', 'I need to save Brina’s oven', /Smother the Oven Briar/, 'brina'],
    ['eastBakeryLit', 'I need to find the public well', /Well workroom next to Oren’s cottage.*Draw up the bucket/, 'oren'],
    ['eastBellHeard', 'I need to lift the well grate', /Well workroom.*weights.*public well/, 'oren'],
    ['eastGrateRaised', 'I need to go beneath the well', /raised grate.*stone path/, 'underwell'],
    ['eastGuardianDefeated', 'I need to set the sluice', /sluice by the broken bell.*water back to the well/, 'underwell'],
    ['eastSunriseFreed', 'I want to read the sounding plate', /Third Arch/, 'oren']
  ];
  for (const [flag, intent, clue, art] of beats) {
    if (flag) save.story[flag] = true;
    const before = structuredClone(save);
    const hint = alden.objective(save);
    assert.equal(hint.intent, intent);
    assert.match(hint.clue, clue);
    assert.ok(hint.art.endsWith('/' + art + '.svg'));
    assert.ok(hint.intent.length <= 38 && hint.clue.length <= 90);
    assert.notEqual(hint.clue, hint.text);
    assert.deepEqual(save, before);
  }
});
