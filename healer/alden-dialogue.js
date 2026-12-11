/* Alden reads the same chapter order and saved door access as the Village Map. */
(function (root) {
  'use strict';
  const campaign = typeof module === 'object' && module.exports
    ? require('../village-campaign.js') : root.WillowmereCampaign;
  const raid = typeof module === 'object' && module.exports
    ? require('../shop/forge-raid.js') : root.WornShieldRaid;

  const libraryRoom = '/house-books/library-interior-v1.webp';
  const paintings = {
    bed: ['./alden-memory-bed.svg', 'Alden’s empty sickbed in the lamplight'],
    bell: ['./alden-memory-bell.svg', 'The old bell at dusk'],
    seal: ['./alden-memory-seal.svg', 'Black wax stamped with a closed eye'],
    stranger: ['./alden-memory-stranger.svg', 'A cloaked figure holding paper'],
    moth: ['./moth-freed-portrait-v1.webp', 'Moth, Alden’s cat'],
    shadowedMoth: ['./moth-possessed-portrait-v1.webp', 'Moth under the shadow’s spell'],
    shade: ['./moon-shade-v1.webp', 'A pale Moon Shade'],
    cottage: ['./healer-house-v1.webp', 'Inside Alden’s cottage'],
    picks: ['./lockpicks-discovery-v1.webp', 'Iron lockpicks'],
    door: ['/tavern/boarded-tavern-door-v1.svg', 'Timbers across the tavern door'],
    mara: ['/tavern/mara-portrait-v1.webp', 'Mara, the tavernkeeper'],
    tavern: ['/tavern/tavern-interior-v1.webp', 'The candlelit Lantern Tavern'],
    rats: ['/tavern/duke-gnaw-v1.webp', 'Duke Gnaw in the pantry'],
    library: [libraryRoom, 'The shelves in the House of Books'],
    libraryBook: [libraryRoom, 'The open book on the left table', 'inset(41% 62% 44% 12%)'],
    libraryShelf: [libraryRoom, 'Books on the whispering shelf', 'inset(24% 58% 61% 2%)'],
    libraryCabinet: [libraryRoom, 'The ironbound archive cabinet', 'inset(1% 2% 82% 77%)'],
    librarian: ['/house-books/inkbound-librarian-v1.webp', 'The Inkbound Librarian'],
    shieldDoor: ['/shop/boarded-outfitter-door-v1.svg', 'The barred outfitter’s door'],
    torren: ['/shop/torren-blacksmith-v1.webp', 'Torren, the blacksmith'],
    swords: ['/shop/torren-bench.svg', 'Torren’s repair bench'],
    armour: ['/shop/torren-mail-bench.svg', 'Chain mail on the bench'],
    bellRoom: ['/forest-cottage/cottage-room-v1.svg', 'The Bellkeeper’s workshop'],
    clock: ['/forest-cottage/ilya-clock-face.svg', 'Ilya’s midnight clock'],
    ilya: ['/forest-cottage/bellmaker-portrait-v2.svg', 'Ilya, the bellkeeper'],
    alchemist: ['/assets/portrait-alchemist-quest-v1.webp', 'The village alchemist'],
    eastStreet: ['/east-village/art/blackwater-row.svg', 'Blackwater Row, on Willowmere’s east bank'],
    bakery: ['/east-village/art/brina.svg', 'Brina at her brick oven'],
    well: ['/east-village/art/oren.svg', 'Oren leaning over the stone well'],
    underwell: ['/east-village/art/underwell.svg', 'Stone steps and roots beneath the well'],
    garrick: ['/assets/portrait-gardener-quest-v1.webp', 'Garrick, the gardener']
  };
  function illustrated(text, subject) {
    const [art, alt, crop] = paintings[subject];
    return {text, art, alt, crop};
  }
  function topic(question, text, subject, follow) {
    return {question, ...illustrated(text, subject), follow};
  }
  const topics = {
    bed: topic('Why keep a bed ready?', 'Someone once carried me home. Now I keep a bed warm for the next person.', 'bed', 'moth'),
    moth: topic('Who keeps watch?', 'Moth sits on my patients’ feet. He purrs when it’s time for me to sleep.', 'moth'),
    doors: topic('Why bar the doors?', 'We thought the boards would keep us safe. Then I heard a scratch under my bed.', 'door', 'cracks'),
    iron: topic('What are the fae afraid of?', 'The fae fear cold iron. Help Torren at the Worn Shield. Earn his trust at the forge and ask about his cold iron sword.', 'torren'),
    cracks: topic('What made that sound?', 'A Moon Shade. It slid under my door like a letter.', 'shade'),
    neighbours: topic('Who kept a light on?', 'Mara did. I could see her tavern window from my sickbed.', 'mara', 'candle'),
    candle: topic('Just one candle?', 'One was enough. When I saw it, I knew someone else was awake.', 'tavern'),
    bell: topic('When did night begin?', 'The bell rang at sunset. I waited by the window for morning.', 'bell', 'dawn'),
    dawn: topic('Did the sun come up?', 'No. I heard birds begin to sing, then stop in the dark.', 'bell'),
    secret: topic('What did you see?', 'Someone pressed black wax on the House of Books door. It showed a closed eye.', 'seal', 'figure'),
    figure: topic('Who made the mark?', 'I saw a cloak, but no face. It sounded like someone turning a page.', 'stranger')
  };

  function objective(save) {
    const story = save?.story || {};
    // Saved access can open later rooms out of order. Only each chapter’s own
    // completion flag moves the Village Map past it; use the same rule here.
    const current = campaign.describe(save).next;
    const chapter = campaign.chapters.find(entry => entry.id === current);
    const place = chapter?.name || 'Chapter complete';
    const goal = (text, subject, intent, clue, destination = place) =>
      ({place: destination, ...illustrated(text, subject), intent, clue});

    switch (chapter?.id) {
      case 'healer': {
        if (!campaign.canEnter(save, 'healer')) {
          if (save?.inventory?.lockpickTools) return goal('Use your lockpicks on the cottage door.', 'picks',
            'I need to open the cottage', 'Use Open Lock at the front door. You can try again if it sticks.');
          return goal('Win a battle to find the cottage lockpicks.', 'picks',
            'I need the lockpicks', 'Village Map has a Find battles button. It takes you to the western lane.', 'Western lane');
        }
        const cleared = Number(story.healerShades) || 0;
        if (!(cleared & 2)) return goal('Search the treatment table on the right.', 'cottage',
          'I need to search the table', 'Stand beside the treatment table. There is something underneath.');
        if (!(cleared & 4)) return goal('Search the dark corner past the table.', 'shade',
          'I need to search the corner', 'Go right, past the treatment table. Look for two pale eyes.');
        if (!(cleared & 1)) return goal('Search the sickbed on the left.', 'bed',
          'I need to search the sickbed', 'Look under the blanket. Something makes it rise and fall.');
        if (!story.healerCatFreed) return goal('Speak to Moth in the middle.', 'shadowedMoth',
          'I need to help Moth', 'Speak to my cat. The thing hiding in his shadow will answer.');
        if (!story.healerBarricadeRemoved) return goal('Pull the boards off my door.', 'cottage',
          'I need to move the boards', 'At the back right, inspect my door. Strength will lift the boards.');
        if (!story.healerInnerLockOpened) return goal('Pick the lock on my door.', 'picks',
          'I need to open the lock', 'Under the broken boards is an iron latch. Try your lockpicks there.');
        return goal('Open the treatment-room door.', 'cottage',
          'I need to find Alden', 'Come to the door at the back right. You can open it now.');
      }
      case 'tavern':
        if (story.tavernShadeCleared) return goal('Tell Mara her candle is safe.', 'mara',
          'I need to tell Mara', 'Mara is at the counter, past the tables. Go and speak to her.');
        if (story.tavernClueRead) return goal('Inspect the candle on the middle table.', 'tavern',
          'I need to defend the candle', 'Look for the flame on the middle table. Touch it to draw out the shade.');
        if (story.tavernRatsCleared) return goal('Search the cellar door at the back.', 'tavern',
          'I need to read the cellar clue', 'Look under the cellar latch. Someone scratched a message there.');
        if (story.tavernRatScoutsDefeated) return goal('Search the pantry sacks at the bottom right.', 'rats',
          'I need to find Duke Gnaw', 'Follow the rats to the sacks at the bottom right. Their king hides there.');
        if (campaign.canEnter(save, 'tavern')) return goal('Search the cellar door at the back.', 'tavern',
          'I need to find the cellar rats', 'Go past Mara to the cellar door at the back. Listen for scratching.');
        return goal('Find Mara at the Lantern Tavern.', 'door', 'I need to open the tavern',
          save?.inventory?.lockpickTools
            ? 'Pull the boards off the tavern door, or try your lockpicks on its iron lock.'
            : 'Use Strength to pull the boards off the tavern door.');
      case 'library':
        // Older victories are marked complete on entry. No repeat battle is needed.
        if (story.libraryWraithDefeated) return goal('Visit the House of Books again.', 'library',
          'I need to return to the library', 'Step inside the House of Books again. Your fight there is over.');
        if (story.libraryCabinetOpen) return goal('Face the Librarian at the archive cabinet.', 'librarian',
          'I need to face the Librarian', 'Go back to the open cabinet. The Librarian waits inside.');
        if (story.libraryShadeDefeated) return goal('Open the archive cabinet at the back right.', 'libraryCabinet',
          'I need to open the archive cabinet', 'Look for the brass lock in the back right corner. Choose Pick the lock.');
        if (story.libraryPageRead) return goal('Listen at the whispering shelf.', 'libraryShelf',
          'I need to face the Moon Shade', 'Walk past the tables and listen at the whispering shelf. The Moon Shade hides there.');
        return goal('Read the open book on the left table.', 'libraryBook',
          'I need the torn page', 'Look in the open book on the left table. Study the numbers on its pages.');
      case 'shop': {
        if (!campaign.canEnter(save, 'shop')) return goal('Open the barred door at the Worn Shield.', 'shieldDoor',
          'I need to open the Worn Shield', 'Look for boards across the shop door. You can pull them off with Strength.');
        const phase = raid.phase(save);
        if (phase === 'raid') return goal('Face the raiders at the Worn Shield.', 'torren',
          'I need to face the raiders', 'The raiders have Torren. Go inside and face them.');
        if (phase === 'ropes') return goal('Untie Torren by the forge.', 'torren',
          'I need to untie Torren', 'Walk up to the forge and untie his ropes.');
        if (!story.outfitterQuest) return goal('Ask Torren what needs fixing.', 'torren',
          'I need to find Torren', 'He stands between the sword rack and the old armour. Ask him about repairs.');
        const bench = story.outfitterBench;
        if (story.outfitterStage) {
          if (bench?.place === 'shelf' && [3, 4].includes(bench.size) && bench.groups === 12 / bench.size)
            return goal('Lift the mended mail at the armour shelf.', 'armour',
              'I need to lift the mended mail', 'Open the bench at the old armour. All the rings are in place.');
          return goal('Inspect the old armour on the right.', 'armour',
            'I need to mend the chain shirt', 'Fit three rings down or four across. Tap the bright holes in the shirt.');
        }
        if (bench?.place === 'racks' && bench.size === 2 && bench.groups === 3)
          return goal('Return the buckles at the sword stand.', 'swords',
            'I need to return the buckles', 'Open the bench by the chipped swords. All three buckles are ready.');
        return goal('Inspect the chipped swords on the left.', 'swords',
          'I need to mend the buckles', 'Take two rivets at a time. Tap the bright holes on one buckle.');
      }
      case 'forestCottage':
        if (story.cottageShadeDefeated) return goal('Talk to Ilya about his name.', 'ilya',
          'I need to speak to Ilya', 'Look on the right side of the cottage. Ilya can speak to you in person now.');
        if (story.cottageBellTuned) return goal('Ring the blue handbell again.', 'bellRoom',
          'I need to face the Bellwraith', 'The Bellwraith hides in the blue handbell near the front door. Ring it again.');
        if (story.cottageMirrorHeard) return goal('Examine the blue handbell by the door.', 'bellRoom',
          'I need the bell’s missing note', 'Watch the crack in the blue handbell. A mark appears on every third swing.');
        if (story.cottageClockSet) return goal('Lift the cloth on the mirror.', 'bellRoom',
          'I need to find the mirror', 'Look just right of the stopped clock. The cloth hides the mirror.');
        if (story.cottageJournalRead) {
          const echo = story.cottageClockEcho;
          if (echo?.catches === 3 && Number.isInteger(echo.careful) && echo.careful >= 0 && echo.careful <= 2 && echo.missed === false)
            return goal('Turn the winding key in the clock.', 'clock',
              'I need to wind the clock', 'All three catches hold. The winding key is ready to turn.');
          return goal('Examine the stopped clock.', 'clock',
            'I need to fix the stopped clock', 'Count the knocks. Turn the hand to that number and set the catch.');
        }
        return goal('Read the journal on the workbench.', 'bellRoom',
          'I need to find Ilya’s journal', 'His workbench is at the back left of the cottage. Look there for his book.');
      case 'alchemistWorkshop':
        if (story.alchemistWorkshopComplete) return goal('Return to the Workshop for the survey sketch.', 'alchemist',
          'I need the garden sketch', 'Your sketch is still at the Workshop. It shows the way to Garrick’s Cottage.');
        return goal(campaign.workshopLead(save), 'alchemist',
          'I need to find the alchemist', 'Take Ilya’s little bell with you. The alchemist knows its sound.');
      case 'gardenRoots':
        if (story.gardenRootsComplete) return goal('Copy the Old Mill rubbing at Garrick’s root wall.', 'garrick',
          'I need the Old Mill rubbing', 'Touch the copper ring under Garrick’s Cottage. Take the rubbing from the raised stone.');
        return goal('Count the root marks under the garden wall.', 'garrick',
          'I need to count the root marks', 'Look for the steps under Garrick’s wall. Down there, count one stone at a time.');
      case 'mill':
        return goal('Follow the rubbing under the waterwheel.', 'garrick',
          'I want to follow the rubbing', 'Open Village Map and follow the road to the mill. Take the stairs under the waterwheel.');
      case 'eastVillage': {
        const text = campaign.eastObjective(save);
        if (story.eastGuardianDefeated) return goal(text, 'underwell', story.eastSluiceBalanced?'I need to pull the sluice lever':'I need to set the sluice',
          story.eastSluiceBalanced?'Pull the lever by the broken bell to send water back to the well.':'Use the sluice by the broken bell to send water back to the well.');
        if (story.eastGrateRaised) return goal(text, 'underwell', 'I need to go beneath the well',
          'Step through the raised grate and follow the stone path to the bell.');
        if (story.eastBellHeard) return goal(text, 'well', 'I need to lift the well grate',
          'In the Well workroom, arrange the weights hanging beside the public well.');
        if (story.eastBakeryLit) return goal(text, 'well', 'I need to find the public well',
          'Enter the Well workroom next to Oren’s cottage. Draw up the bucket.');
        if (story.eastBrinaHeard) return goal(text, 'bakery', 'I need to save Brina’s oven',
          'At the glowing roots beside Brina’s oven, choose Smother the Oven Briar.');
        if (story.eastVisited) return goal(text, 'bakery', 'I need to find Brina’s bakery',
          'Follow the main street and look for the door marked Brina’s bakery.');
        return goal(text, 'eastStreet', 'I want to follow the roots',
          'Cross the stone bridge and walk past the Old Mill to East Village.');
      }
      default:
        return goal(campaign.eastObjective(save), 'well', 'I want to read the sounding plate',
          'Your Pack holds the bronze plate from the well. The three notches mark the Third Arch.');
    }
  }

  const api = {objective, topics};
  root.WillowmereAldenDialogue = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
