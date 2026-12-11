/* Willowmere's shared, save-compatible inventory and equipment rules.
 * Pure data/model code: the village, interiors, shop and combat all use it.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereInventory=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const COLD_IRON_ID='cold-iron-sword';
  const STOCK=[
    {id:'wooden-shield',slot:'shield',name:'Wooden shield',cost:12,picture:'/assets/wooden-shield-v1.svg',detail:'Steady guard. You have 11 seconds to block.'},
    {id:'buckler',slot:'shield',name:'Buckler',cost:28,picture:'/assets/buckler.svg',detail:'7s guard. Block in 3s for a stronger strike.'},
    {id:'runed-shield',slot:'shield',name:'Runed Shield',cost:46,picture:'/assets/runed-shield.svg',detail:'8s guard. Block magic to soften the next spell.'},
    {id:'stone-sword',slot:'weapon',name:'Stone sword',cost:65,rank:1,detail:'Crude but sharper than a wooden practice blade.'},
    {id:'copper-sword',slot:'weapon',name:'Copper sword',cost:115,rank:1,detail:'Soft metal; a little better balanced than stone.'},
    {id:'worn-iron',slot:'weapon',name:'Worn iron sword',cost:190,rank:2,detail:'Pitted, serviceable iron. Torren must repair the rack first.',quest:true},
    {id:'stone-greatsword',slot:'weapon',name:'Stone greatsword',cost:145,rank:1,damage:3,quest:true,detail:'A broad slate blade. Deals ¾ heart per strike, ¼ more than a stone sword.'},
    {id:'iron-greatsword',slot:'weapon',name:'Iron greatsword',cost:260,rank:2,damage:4,quest:true,detail:'A heavy, pitted iron blade. Deals 1 heart per strike, ¼ more than a worn iron sword.'},
    {id:'old-padded',slot:'torso',name:'Old padded coat',cost:28,rank:0,detail:'Stained and repaired, mostly warmth.'},
    {id:'cracked-leather',slot:'torso',name:'Cracked leather armour',cost:70,rank:1,detail:'A few sound straps remain.'},
    {id:'rusted-mail',slot:'torso',name:'Rusted chain shirt',cost:170,rank:2,detail:'Heavy and noisy, with a few missing rings.',quest:true},
    {id:'patched-boots',slot:'boots',name:'Patched boots',cost:24,detail:'Resoled twice. +3% chance to dodge after a correct answer.'},
    {id:'hobnail-boots',slot:'boots',name:'Hobnailed boots',cost:48,detail:'Better grip on mud and stone. +6% chance to dodge after a correct answer.'},
    {id:'cloth-wraps',slot:'gauntlets',name:'Cloth hand wraps',cost:18,detail:'Protect your hands. +2% chance to guard after a correct answer.'},
    {id:'worn-gauntlets',slot:'gauntlets',name:'Worn iron gauntlets',cost:58,detail:'Dented fingers, little solid metal left.'},
    {id:'leather-greaves',slot:'greaves',name:'Leather greaves',cost:41,detail:'Strapped patches over the shins. +2% chance to dodge after a correct answer.'},
    {id:'rusty-greaves',slot:'greaves',name:'Rusted iron greaves',cost:78,detail:'One quarter-heart of protection for your legs.'},
    {id:'leather-cap',slot:'helm',name:'Stiff leather cap',cost:32,detail:'Worn but sturdy. +3% chance to guard after a correct answer.'},
    {id:'dented-helm',slot:'helm',name:'Dented iron helm',cost:85,detail:'One quarter-heart of protection for your head.'}
  ];
  const HEIRLOOMS=[{id:COLD_IRON_ID,slot:'weapon',name:'Cold iron sword',cost:340,rank:2,damage:4,heirloom:true,picture:'/assets/dressing-room/iron-greatsword.svg',detail:'Torren’s only heirloom. Cold iron can strike the Night Witness.'}];
  // Finds belong to the same save-backed equipment catalogue, but are never
  // sold by Torren or accidentally granted to a newly created character.
  const FOUND_GEAR=[
    {id:'shortbow',slot:'weapon',name:'Field shortbow',rank:0,attackMode:'ranged',detail:'Shoots road rats in either lane. As strong as a wooden sword.'},
    {id:'duke-needle',slot:'weapon',name:'Duke Gnaw’s Needle',rank:1,detail:'A wicked little blade recovered from the tavern cellar. Deals the same damage as a stone sword.'},
    {id:'whisper-ring',slot:'ring',name:'Whisper Ring',detail:'Ilya’s copper ring. Grants +1 to Spot checks while equipped.'}
  ];
  const WEAPONS=[
    {name:'Wooden sword',detail:'A rough starting weapon.',damage:1},
    {name:'Stone sword',detail:'A heavier blow than wood.',damage:2},
    {name:'Iron sword',detail:'A proper iron blade.',damage:3},
    {name:'Steel sword',detail:'Well-forged steel.',damage:4},
    {name:'Knight’s sword',detail:'A finely balanced great blade.',damage:6},
    {name:'Runeblade',detail:'An exceptional enchanted weapon.',damage:8}
  ];
  const ARMOUR=[
    {name:'Travel clothes',detail:'No extra protection.',guard:0},
    {name:'Leather armour',detail:'Reduces incoming damage by one quarter-heart.',guard:1},
    {name:'Mail armour',detail:'Reduces incoming damage by half a heart.',guard:2}
  ];
  const SLOTS=[
    {id:'shield',name:'Shield',symbol:'⛨'},
    {id:'weapon',name:'Weapon',symbol:'⚔'},
    {id:'torso',name:'Body armour',symbol:'⛨'},
    {id:'helm',name:'Head',symbol:'♜'},
    {id:'gauntlets',name:'Hands',symbol:'✥'},
    {id:'greaves',name:'Legs',symbol:'◈'},
    {id:'boots',name:'Feet',symbol:'✦'},
    {id:'ring',name:'Ring',symbol:'◉'}
  ];
  const KEEPSAKES={
    mothHearthBell:{name:'Hearth bell',symbol:'♧',picture:'/healer/moth-bell.svg',detail:'A little brass sleigh bell on a rust-red thread. A single grain of ash rattles inside.'},
    mothMoonButton:{name:'Moon-shaped button',symbol:'☾',picture:'/healer/moth-button.svg',detail:'Two holes pierce the crescent. A piece of Moth’s blue thread is still caught in one.'},
    mothHearthDrawing:{name:'Hearth drawing',symbol:'✎',picture:'/healer/moth-drawing.svg',detail:'A smudged paw marks the loose hearthstone. In the hollow behind it, someone drew a cat with both eyes shut.'},
    lastMorningLetter:{name:'Letter from the Last Morning',symbol:'✉',detail:'We heard the first bell as the sun rose. The village was already awake. Then someone shut a door, and every shadow turned at once.'},
    riverFishSoup:{name:'River fish soup',symbol:'♨',detail:'A warm bowl from Mara. Bring it to Alden, Nell or Ilya at home.'},
    riverBoot:{name:'Waterlogged boot',symbol:'◇',detail:'Fished from the Willowmere river. Far too rotten to wear.'},
    riverPearl:{name:'River pearl',symbol:'◈',detail:'A rare catch from the river, with a pale glint.'},
    riverPerch:{name:'River perch',symbol:'◁',detail:'Give it to cured Moth, or ask Mara at the Lantern Tavern to buy or cook it.'},
    searchAldenNote:{name:'Alden’s doorstep note',symbol:'✉',detail:'“Leave a saucer by the step for Moth. If he ignores it, he has probably persuaded the next house to feed him.” — Alden'},
    clayPonyWhistle:{name:'Little pony whistle',symbol:'♪',picture:'/assets/pocket-finds/whistle.svg',detail:'You blow into its tail. The stable horse whistles back.'},
    peelCrown:{name:'Orange-peel crown',symbol:'♔',picture:'/assets/pocket-finds/crown.svg',detail:'A rat-sized crown. Someone ate the jewels.'},
    paperPondFrog:{name:'Inky paper frog',symbol:'✧',picture:'/assets/pocket-finds/frog.svg',detail:'You press its back. It hops straight into your pocket.'},
    searchCopperButton:{name:'Fox-stamped copper button',symbol:'◉',picture:'/assets/pocket-finds/fox-button.svg',detail:'The fox on this coat button has lost its tail to years of polishing.'},
    searchLibraryNote:{name:'A librarian’s scrap',symbol:'✉',detail:'“Someone pressed a leaf between the pages of the bell register. I’ve put the leaf back, though it seems to have better attendance than half our readers.”'},
    searchBookClasp:{name:'Bent book clasp',symbol:'⌑',picture:'/assets/pocket-finds/book-clasp.svg',detail:'The hinge still snaps shut. A thread of red binding cloth clings to it.'},
    searchFerrymanNote:{name:'A ferryman’s letter',symbol:'✉',detail:'“The river covered the third step last night. I’ve tied the boat higher up; bring the long rope when you come.”'},
    searchRiverglass:{name:'Green riverglass',symbol:'◇',picture:'/assets/pocket-finds/riverglass.svg',detail:'A smooth piece of green glass catches the light like a little pool of water.'},
    lockpickTools:{name:'Leather roll of lockpicks',symbol:'⚿',detail:'Tools for opening barred doors. Needed to reach the healer.'},
    healerCottageMap:{name:'Map to the Healer’s Cottage',symbol:'⌖',detail:'Marks the cottage on the west side of Willowmere. Open Village Map and choose the Healer’s Cottage to see the front path and follow the road.'},
    crackedMillBell:{name:'Cracked mill bell',symbol:'♧',detail:'A strange bell found near the old mill.'},
    gardenPetal:{name:'Moonwhite petal',symbol:'❀',detail:'A fragile petal for the alchemist.'},
    gardenRoot:{name:'Black root-thread',symbol:'❧',detail:'An unsettling root-thread for the alchemist.'},
    villagerFlower:{name:'Pale garden flower',symbol:'✿',detail:'A whole flower for Nell in the west cottage.'},
    mothglassCharm:{name:'Mothglass charm',symbol:'☽',detail:'Its dim glow calms the forest: encounters build up more slowly. Always active while carried.'},
    bellkeeperCharm:{name:'Ilya’s Listening Bell',symbol:'♫',detail:'Its whisper grants +1 to forest-trail Spot checks. Always active while carried.'},
    girlPrescription:{name:'Folded potion request',symbol:'✉',picture:'/investigation-art/proof.svg',detail:'The Alchemist wrote the request. His hooked letters are clear, but the girl’s name has washed away.'},
    girlRemedy:{name:'Sealed cure for the girl',symbol:'⚗',picture:'/investigation-art/cure.svg',detail:'Carry this bottle through Oren’s cottage to the Well steps in the Well workroom.'},
    sisterCompass:{name:'Broken brass compass',symbol:'⌖',detail:'A cracked compass from Torren’s workbench. Its needle is bent.'},
    silverBookmark:{name:'Silver bookmark',symbol:'✧',detail:'A silver bookmark rescued from the House of Books.'},
    eastSoundingPlate:{name:'Well sounding plate',symbol:'♢',detail:'A bronze depth plate from Oren’s well. Three notches mark the Third Arch beneath the Lower Cistern.'},
    sluiceSeal:{name:'Sluice seal',symbol:'◇',detail:'The Warden’s seal from under the Old Mill, engraved with the same roots found beneath Garrick’s garden.'},
    millRootToken:{name:'Rubbing of the Old Mill mark',symbol:'✧',detail:'Blue marks traced beneath Garrick’s garden. They point to the sluice beneath the Old Mill waterwheel.'},
    gardenSurveySketch:{name:'Alchemist’s garden survey sketch',symbol:'⌖',detail:'An old maintenance opening is marked beneath the stone border of Garrick’s riverbank garden.'},
    libraryRootMap:{name:'Root map',symbol:'♧',detail:'A delicate map found in the locked archive.'}
  };
  const ITEMS=Object.fromEntries([...STOCK,...FOUND_GEAR,...HEIRLOOMS].map(item=>[item.id,item]));
  function bounded(value,max){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;}
  function weaponMax(s){return Math.max(bounded(s.weapon,WEAPONS.length-1),bounded(s.weaponOwnedRank,WEAPONS.length-1));}
  function armourMax(s){return Math.max(bounded(s.armor,ARMOUR.length-1),bounded(s.armourOwnedRank,ARMOUR.length-1));}
  function itemById(id){
    if(ITEMS[id])return ITEMS[id];
    let match=/^legacy-weapon-(\d+)$/.exec(id||'');
    if(match&&WEAPONS[+match[1]])return {id,slot:'weapon',name:WEAPONS[+match[1]].name,detail:WEAPONS[+match[1]].detail,rank:+match[1],legacy:true};
    match=/^legacy-torso-(\d+)$/.exec(id||'');
    if(match&&ARMOUR[+match[1]])return {id,slot:'torso',name:ARMOUR[+match[1]].name,detail:ARMOUR[+match[1]].detail,rank:+match[1],legacy:true};
    return null;
  }
  function owns(s,id){
    const item=itemById(id);if(!item||!s||typeof s!=='object')return false;
    if(item.legacy)return item.slot==='weapon'?item.rank<=weaponMax(s):item.rank<=armourMax(s);
    return !!(s.shopOwned&&s.shopOwned[id]);
  }
  function wornId(s,slot){
    const equipped=s&&s.shopEquip||{},extra=s&&s.equipment||{};
    const variant=equipped[slot]||(slot==='weapon'?s&&s.weaponVariant:slot==='torso'?s&&s.armourVariant:extra[slot]);
    const item=itemById(variant);
    if(item&&item.slot===slot&&owns(s,variant))return variant;
    if(slot==='weapon')return 'legacy-weapon-'+bounded(s&&s.weapon,WEAPONS.length-1);
    if(slot==='torso')return 'legacy-torso-'+bounded(s&&s.armor,ARMOUR.length-1);
    return null;
  }
  function weaponDamage(s){
    const item=itemById(wornId(s,'weapon'));
    return item?.damage??WEAPONS[item?.rank??0].damage;
  }
  // Possession alone never enables a block. Read both historical equipment
  // fields through the same ownership-checked rule used by Pack and Torren.
  function canFightNightWitness(s){return wornId(s,'weapon')===COLD_IRON_ID;}
  const torrenForgeJobIds=Object.freeze(['hinge','shoe','hook']);
  function torrenForgeRapport(s){
    // Both old paid orders and their newer finish animations record real work.
    // Count each recognizable job once, never a repeat or the stock repair.
    return torrenForgeJobIds.filter(id=>s?.torrenForgeOrders?.[id]===true||s?.torrenForgeFinishes?.[id]===true).length;
  }
  function coldIronOfferReady(s){
    return !!s?.story?.outfitterQuestComplete&&!s.testKit&&torrenForgeRapport(s)===torrenForgeJobIds.length&&!owns(s,COLD_IRON_ID);
  }
  function buyColdIron(s){
    const blade=itemById(COLD_IRON_ID),gold=Number(s?.gold);
    if(!coldIronOfferReady(s)||!Number.isFinite(gold)||gold<blade.cost)return false;
    s.gold=gold-blade.cost;
    s.shopOwned={...s.shopOwned,[COLD_IRON_ID]:true};
    return equip(s,COLD_IRON_ID);
  }
  function hasEquippedShield(s){return wornId(s,'shield')!==null;}
  function ownedGear(s){
    const gear=[...WEAPONS.map((_,i)=>itemById('legacy-weapon-'+i)).filter(i=>owns(s,i.id)),
      ...ARMOUR.map((_,i)=>itemById('legacy-torso-'+i)).filter(i=>owns(s,i.id)),
      ...[...STOCK,...HEIRLOOMS].filter(i=>owns(s,i.id)),
      ...FOUND_GEAR.filter(i=>owns(s,i.id))];
    return gear.map(item=>({...item,equipped:wornId(s,item.slot)===item.id}));
  }
  // The single-fish save used riverPerch:true. Keep that flag for old game pages.
  function perchCount(s){
    if(s?.inventory?.riverPerch!==true)return 0;
    const n=s.inventory.riverPerchCount;
    return Number.isSafeInteger(n)&&n>=2?n:1;
  }
  function changePerch(s,delta){
    if(!s||typeof s!=='object'||!Number.isSafeInteger(delta))return false;
    const n=perchCount(s)+delta;
    if(!Number.isSafeInteger(n)||n<0||!delta)return false;
    s.inventory={...s.inventory};
    if(n>0)s.inventory.riverPerch=true;else delete s.inventory.riverPerch;
    if(n>1)s.inventory.riverPerchCount=n;else delete s.inventory.riverPerchCount;
    return true;
  }
  const provisions={'riverSalmon': 'River salmon', 'riverClam': 'River clam', 'gardenVegetables': 'Garden vegetables', 'crowMeat': 'Crow meat', 'burdockRoot': 'Burdock root', 'wildMint': 'Wild mint', 'chamomile': 'Chamomile', 'pineResin': 'Pine resin'};
  function ingredientCount(s,key){
    if(key==='riverPerch')return perchCount(s);
    if(!Object.hasOwn(provisions,key))return 0;
    const n=s.inventory?.[key];
    return n===true?1:Number.isSafeInteger(n)&&n>0?n:0;
  }
  function changeIngredient(s,key,delta){
    if(key==='riverPerch')return changePerch(s,delta);
    if(!Object.hasOwn(provisions,key)||!Number.isSafeInteger(delta))return false;
    const n=ingredientCount(s,key)+delta;
    if(!Number.isSafeInteger(n)||n<0)return false;
    s.inventory={...s.inventory};
    if(n)s.inventory[key]=n;else delete s.inventory[key];
    return true;
  }
  function keepsakes(s){
    return Object.keys(s&&s.inventory||{}).filter(key=>s.inventory[key]===true||ingredientCount(s,key)>0).map(key=>{
      const info=KEEPSAKES[key]||(provisions[key]?{name:provisions[key],symbol:"♧",detail:key==='pineResin'||key==='burdockRoot'?"A forest ingredient for the Alchemist.":"An ingredient for Mara at the Lantern Tavern."}:null)||{name:key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase()),symbol:'◇',detail:'An item from your adventures.'};
      const quantity=ingredientCount(s,key)||1;
      return {id:key,...info,...(quantity>1?{name:info.name+' ×'+quantity}:{})};
    });
  }
  function remember(s){s.weaponOwnedRank=weaponMax(s);s.armourOwnedRank=armourMax(s);}
  function equip(s,id){
    if(!owns(s,id))return false;
    const item=itemById(id);if(!item)return false;
    remember(s);
    if(!s.shopEquip||typeof s.shopEquip!=='object')s.shopEquip={};
    if(!s.equipment||typeof s.equipment!=='object')s.equipment={};
    if(item.slot==='weapon'){
      s.weapon=item.rank;
      if(item.legacy){delete s.weaponVariant;delete s.shopEquip.weapon;}
      else{s.weaponVariant=id;s.shopEquip.weapon=id;}
    }else if(item.slot==='torso'){
      s.armor=item.rank;
      if(item.legacy){delete s.armourVariant;delete s.shopEquip.torso;}
      else{s.armourVariant=id;s.shopEquip.torso=id;}
    }else{s.shopEquip[item.slot]=id;s.equipment[item.slot]=id;}
    return true;
  }
  function unequip(s,slot){
    if(!SLOTS.some(item=>item.id===slot))return false;
    if(slot==='weapon')return equip(s,'legacy-weapon-0');
    if(slot==='torso')return equip(s,'legacy-torso-0');
    remember(s);
    if(s.shopEquip)delete s.shopEquip[slot];
    if(s.equipment)delete s.equipment[slot];
    return true;
  }
  function skillBonus(s,skill){return skill==='Spot'&&wornId(s,'ring')==='whisper-ring'?1:0;}
  // Low-tier finds have a small purpose before the player can afford iron.
  // This bonus affects the post-answer guard/dodge roll, never math difficulty
  // or damage, and is bounded so quick thinking remains the strongest defence.
  function evasionBonus(s){
    const boots=wornId(s,'boots');
    const bonus=(boots==='hobnail-boots'?.06:boots==='patched-boots'?.03:0)+
      (wornId(s,'gauntlets')==='cloth-wraps'?.02:0)+
      (wornId(s,'greaves')==='leather-greaves'?.02:0)+
      (wornId(s,'helm')==='leather-cap'?.03:0);
    return Math.min(.14,bonus);
  }
  return {STOCK,HEIRLOOMS,FOUND_GEAR,WEAPONS,ARMOUR,SLOTS,KEEPSAKES,itemById,owns,wornId,weaponDamage,canFightNightWitness,buyColdIron,torrenForgeRapport,coldIronOfferReady,COLD_IRON_ID,hasEquippedShield,ownedGear,keepsakes,ingredientCount,changeIngredient,perchCount,changePerch,equip,unequip,weaponMax,armourMax,skillBonus,evasionBonus};
});
