import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Script, createContext } from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const profile = source('dist/profile-saves.js');
const skillChallenge = source('dist/skill-challenge.js');
new Script(skillChallenge, { filename:'dist/skill-challenge.js' });
new Script(source('dist/indoor-joystick.js'), { filename:'dist/indoor-joystick.js' });
new Script(source('dist/indoor-atmosphere.js'), { filename:'dist/indoor-atmosphere.js' });
new Script(source('dist/indoor-geometry.js'), { filename:'dist/indoor-geometry.js' });
new Script(source('dist/indoor-layouts.js'), { filename:'dist/indoor-layouts.js' });
const entries = [
  'dist/index.html',
  'dist/village-2d/index.html',
  'dist/healer/index.html',
  'dist/tavern/index.html',
  'dist/combat/index.html'
];

for (const entry of entries) {
  const html = source(entry);
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  assert(scripts.length, entry + ' should have executable scripts');
  for (const [, body] of scripts) new Script(body, { filename: entry });
}

const files = [
  'dist/tavern/tavern-interior-v1.webp',
  'dist/tavern/tavern-battle-v1.webp',
  'dist/tavern/mara-portrait-v1.webp',
  'dist/tavern/mara-sprite-v1.webp',
  'dist/tavern/duke-gnaw-v1.webp'
];
for (const asset of files) assert(statSync(new URL('../' + asset, import.meta.url)).size > 1000, asset + ' missing');

function storage() {
  const values = new Map();
  return {
    getItem: k => values.has(k) ? values.get(k) : null,
    setItem: (k,v) => values.set(k,String(v)),
    removeItem: k => values.delete(k)
  };
}
const localStorage = storage(), sessionStorage = storage();
const world = createContext({ window:{}, localStorage, sessionStorage });
new Script(profile).runInContext(world);
const saves = world.window.WillowmereProfiles;

// A legacy hero must keep its exact original key and data when slots are added.
const original = { className:'Fighter', xp:19, gold:37, hp:3, worldX:811, story:{ healerRescued:true } };
localStorage.setItem('math-quest-willowmere-v3', JSON.stringify(original));
assert.equal(saves.saveKey(1), 'math-quest-willowmere-v3');
assert.equal(saves.readSlot(1).xp, 19);
assert.equal(saves.displayName(1), 'Original Hero');

assert(saves.create(2, 'Platon', 'Rogue'));
assert(saves.activate(2));
assert.equal(saves.activeSlot(), 2);
assert.equal(saves.readSlot(2).className, 'Rogue');
assert.equal(saves.readSlot(2).xp, 0);
assert(saves.rename(2, 'Platon the Clever'));
assert.equal(saves.displayName(2), 'Platon the Clever');
assert.equal(saves.create(2, 'overwrite', 'Fighter'), false);
assert(saves.create(3, 'Night Ranger', 'Ranger'));
assert.equal(saves.readSlot(3).className, 'Ranger');
assert.equal(saves.readSlot(1).xp, 19);
assert.equal(saves.readSlot(1).story.healerRescued, true);
assert.equal(saves.readSlot(2).story.tavernQuestComplete, false);

// The Test Kit is an opt-in flag per save, not a new global sword or a rewrite
// of the original character's equipment and progression.
const tester = saves.readSlot(2);
tester.testKit = true;
localStorage.setItem(saves.saveKey(2), JSON.stringify(tester));
assert.equal(saves.readSlot(2).testKit, true);
assert.equal(saves.readSlot(1).testKit, undefined);
assert.equal(saves.readSlot(3).testKit, undefined);
tester.testKit = false;
localStorage.setItem(saves.saveKey(2), JSON.stringify(tester));
assert.equal(saves.readSlot(2).testKit, false);
assert.equal(saves.readSlot(2).weapon, 0);

// Switching heroes clears transient return/battle origins, so an NPC or
// defeated monster cannot cross from one hero's story into another's.
sessionStorage.setItem('willowmere-tavern-combat', '1');
sessionStorage.setItem('willowmere-tavern-foe', 'tavern-shade');
sessionStorage.setItem('willowmere-tavern-return', JSON.stringify({ x:100,y:200 }));
sessionStorage.setItem('willowmere-tavern-rat-flight', '1');
assert(saves.activate(3));
for (const key of ['willowmere-tavern-combat','willowmere-tavern-foe','willowmere-tavern-return','willowmere-tavern-rat-flight'])
  assert.equal(sessionStorage.getItem(key),null, key + ' should be cleared');

const village = source('dist/village-2d/index.html');
const tavern = source('dist/tavern/index.html');
const combat = source('dist/combat/index.html');
for (const page of [village,tavern,source('dist/healer/index.html')]) {
  assert(page.includes('<script src="/skill-challenge.js"></script>'), 'shared math and dice should be loaded in every quest location');
  assert(page.includes('window.WillowmereSkillChallenge.open('), 'quest check should use shared three-match interface');
  assert(page.includes('<script src="/indoor-joystick.js"></script>'), 'every walkable location should share circular movement');
  assert(page.includes('id="joystick"') && !page.includes('data-dir="up"'), 'old on-screen D-pad must be replaced');
}
for (const page of [tavern,source('dist/healer/index.html')]) {
  assert(page.includes('<script src="/indoor-atmosphere.js"></script>'), 'interiors should share dynamic candle darkness and fog');
  assert(page.includes('<script src="/indoor-geometry.js"></script>')&&page.includes('<script src="/indoor-layouts.js"></script>'),
    'interiors should share the accurate foreground and foot-collision engine');
  assert(page.includes('atmosphere(g,now)'), 'interior should apply its lighting each frame');
  assert(page.includes('WillowmereSkillChallenge.openQuick('), 'spoken questions should trigger quick Charisma math and d20');
}
assert(skillChallenge.includes('function openQuick(config)'), 'quick dialogue math must be available');
const skillWorld = createContext({window:{}});
new Script(skillChallenge).runInContext(skillWorld);
const b = skillWorld.window.WillowmereSkillChallenge.bonusFor;
assert.deepEqual(JSON.parse(JSON.stringify(b(0,7))),{accuracy:3,speed:2,total:5});
assert.deepEqual(JSON.parse(JSON.stringify(b(1,15))),{accuracy:2,speed:1,total:3});
assert.deepEqual(JSON.parse(JSON.stringify(b(5,35))),{accuracy:0,speed:0,total:0});
assert(village.includes("location.assign('/tavern/')"));
assert(village.includes("if(b.id==='tavern')"));
assert(tavern.includes("window.WillowmereProfiles"));
assert(tavern.includes('height:320,fallback:heroAtlas') && tavern.includes('g.drawImage(maraArt,613,210,183,254)'),
  'tavern hero and Mara should be large enough to match the cottage scale');
assert(tavern.includes('const geometry=window.WillowmereIndoorGeometry.create(indoorLayout)') && tavern.includes('if(!walkable(hero.x,hero.y))'),
  'tavern should use precise foot collision and safely recover positions from old saves');
assert(tavern.includes('geometry.foreground(g,map,hero,320,283)') && !tavern.includes('const furniture=['),
  'tavern should use alpha-clipped foreground silhouettes, not giant invisible rectangles');
assert(tavern.includes("'willowmere-tavern-combat'"));
assert(tavern.includes("battle('cellar-rats','tavern-rat-scouts')"), 'cellar door should immediately trigger the lesser-rat pack');
assert(tavern.includes("battle('rat-duke','tavern-rat-duke')"), 'pantry should host Duke Gnaw after the scouts');
assert(tavern.includes('fleeingRat(') && tavern.includes('ratFlight={start:performance.now()}'), 'rat retreat should animate toward the lower-right pantry');
assert(tavern.includes('tavernRatScoutsDefeated') && tavern.includes('tavernRatsCleared'), 'scout and boss progress must be saved separately');
assert(combat.includes("'cellar-rats':") && combat.includes("'rat-duke':"), 'both rat encounters need combat opponents');
assert(combat.includes("M.s.story.tavernRatScoutsDefeated=true") && combat.includes("M.s.story.tavernRatsCleared=true"), 'wins should unlock only their corresponding quest stage');
assert(combat.includes('duke-gnaw-v1.webp') && combat.includes('You will never defeat our master'), 'boss art and scout warning should be visible in combat');
assert(combat.includes('id="boss-speech"') && combat.includes('M.dukeSpeak(M.battle)') && combat.includes("if(b.id==='rat-duke')M.dukeSpeak(b)"),
  'Duke Gnaw must speak his own taunts at the start and as he counterattacks');
assert(combat.includes('M.clearDukeSpeech()') && combat.includes('M.DUKE_LINES=['),
  'spoken hints must appear in a separate panel and clear after the fight');
assert(combat.includes('Under the old mill') && combat.includes('Bellkeeper’s book') && combat.includes('Our Queen'),
  'rat one-liners should hint at the mill, missing chronicle, and a future ruler');
assert(combat.includes("M.s.story.tavernShadeCleared=true"));
assert(combat.includes("location.replace('/tavern/')"));
assert(combat.includes("html.tavern-encounter"));
assert(combat.includes("M.s.testKit?Math.max(1,b.hp)"));
assert(village.includes("data-sheet-action=\"toggle-test-kit\""));
assert(source('dist/healer/index.html').includes("&&!current.testKit"));
const healer = source('dist/healer/index.html');
assert(healer.includes('height:322,fallback:heroAtlas'), 'hero should be nearly twice its old indoor height');
assert(healer.includes('g.drawImage(healerSprite,healer.x-94,healer.y-245,188,246)'), 'healer NPC should scale with the player');
assert(healer.includes('function askAldenToTrust()') && healer.includes('window.WillowmereSkillChallenge.open('));
assert(healer.includes('aldenTrustAttemptLevel') && healer.includes('aldenTrusted'), 'persuasion must retain its result per character');
assert(healer.includes('Why are all the doors locked?') && healer.includes('Who else might need help?'));
assert(healer.includes('paintForeground(g);') && healer.includes('geometry.foreground(g,map,hero,322,285,{boards:wallBoards})'),
  'foreground wall silhouettes must cover the hero at the correct depth');
assert(!healer.includes('const obstacles=[') && healer.includes('if(!walkable(hero.x,hero.y))'),
  'precisely traced wall cutouts must never turn into collision fences');
assert(healer.includes('paintWoodAndFixtures(g);') && healer.includes('paintWoodFace(g);') && healer.includes('g.drawImage(wallBoards,740,417,177,212)'),
  'the cottage wall should be opaque before and after the hero is painted');
assert(statSync(new URL('../dist/healer/healer-wall-boards-v1.webp', import.meta.url)).size > 5000,
  'the timber wall illustration must be included in the deployed house');
assert(statSync(new URL('../dist/assets/dice-tray-painted-v1.webp', import.meta.url)).size > 10000,
  'painted dice tray art should be bundled for mobile and not replaced by a vector placeholder');
assert(skillChallenge.includes('function decorateDice(mask,quick=false)') && skillChallenge.includes('displayBonus(mask,accuracy,speed)'),
  'the painted d20 stage and speed bonus breakdown must be available for skill checks');

// Village garden errands are staged per-character and use the same saved
// story and inventory as the tavern, healer and combat.
for (const asset of [
  'dist/assets/creature-dusk-crow-v1.webp',
  'dist/assets/creature-shadow-hound-v1.webp',
  'dist/assets/portrait-alchemist-quest-v1.webp',
  'dist/assets/portrait-gardener-quest-v1.webp',
  'dist/assets/portrait-flower-villager-v1.webp',
  'dist/assets/creature-candlegrin-v1.webp'
]) assert(statSync(new URL('../'+asset,import.meta.url)).size>10000,asset+' should be included');
assert(village.includes("if(b.id==='alchemist')") && village.includes("if(b.id==='gardener')") && village.includes("if(b.id==='flowerVillager')"));
assert(village.includes('function deliverAlchemistSample()') && village.includes('function askFlowerVillager()'));
assert(village.includes('s.story.alchemistErrand=4') && village.includes('s.story.villagerFlowerDone=true'),
  'quest rewards need one-time completion flags');
assert(village.includes('action===\'alchemist-evasion\'') && village.includes('function questPanel('),
  'every offered alchemist response should work');
assert(village.includes('WillowmereSkillChallenge.openQuick('), 'questioning Nell requires quick Charisma math');
assert(combat.includes('M.creatureQuestion=function(id)') && combat.includes("if(roam==='crow')") && combat.includes("if(roam==='hound')"),
  'the different arithmetic styles and painted creature portraits must load');
assert(village.includes("if(b.id==='mill')")&&village.includes('function startMillCheck()')&&village.includes('function showCandlegrinReveal(prepared)'),
  'a direct mill investigation should lead to a staged painted horror reveal');
assert(village.includes("launchEncounter('candlegrin')")&&village.includes('id="horror-leave"'),
  'the hero must be able to choose to fight or withdraw safely');
assert(village.includes("s.story.millBellFound=true")&&village.includes("if(s.story.candlegrinDefeated){"),
  'the defeated boss must leave a one-time lore clue instead of an infinitely repeatable encounter');
assert(village.includes('data-sheet-action="toggle-horror"')&&village.includes('s.horrorQuiet=!s.horrorQuiet'),
  'cinematic scares should be individually adjustable without disabling the creature');
assert(combat.includes("if(id==='candlegrin')")&&combat.includes('M.candleSpeak=function(b)')&&combat.includes('candlegrinDefeated=true'),
  'the masked intruder should have a bespoke battle, spoken clues, and persistent victory');
// Execute the actual combat problem generator with randomized dice rather
// than merely checking that its text appears. The hound practices
// regrouping; other creatures retain their established multiplication levels.
const creatureMethod=source('combat/index.html').match(/const battleTables=[\s\S]*?M\.creatureQuestion=function\(id,phase\)\{[\s\S]*?\n\};/);
assert(creatureMethod,'combat question generator should exist');
const mathWorld=createContext({M:{dice:n=>1+Math.floor(Math.random()*n)}});
new Script(creatureMethod[0]).runInContext(mathWorld);
for(const id of ['crow','hound','candlegrin','moonshade','shadecat','slime'])for(let i=0;i<400;i++){
  const q=mathWorld.M.creatureQuestion(id);
  assert(q.answer>=1 && Number.isInteger(q.answer),id+' should have an integral answer');
  if(id==='crow'||id==='candlegrin'||id==='moonshade'||id==='shadecat'){
    const [,factor,product]=(id==='crow'||id==='candlegrin'?q.question.match(/^(\d+) × \? = (\d+)$/):q.question.match(/^\? × (\d+) = (\d+)$/))||[];
    assert(product && factor && Number(product)/Number(factor)===q.answer,id+' missing factor should agree with the product');
    assert(q.answer>=3 && q.answer<=9,id+' answer should be in 3–9');
  }else if(id==='hound'){
    const [,left,operation,right]=q.question.match(/^(\d+) ([+−]) (\d+) = \?$/)||[];
    assert(left&&operation&&right,'hound should ask two-digit place-value problems');
    const a=Number(left),b=Number(right);
    assert.equal(operation==='+'?a+b:a-b,q.answer);
    assert(operation==='+'?(a%10+b%10>=10):(a%10<b%10),'hound should use regrouping');
  }else assert(q.answer>=9 && q.answer<=81,'ordinary foe should use familiar 3–9 tables');
}

console.log('Character-save isolation, tavern assets, HTML syntax, and battle handoffs verified.');
