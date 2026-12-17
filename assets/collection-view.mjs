const retry = new URL(import.meta.url).searchParams.get('pack-retry');
if (!globalThis.WillowmereTraining) {
  await import('./hero-training.js?v=alchemy-rank1' + (retry ? '&pack-retry=' + encodeURIComponent(retry) : ''));
}
// Presentation only. Collection membership always comes from the existing game models.
const studies = new Map([
  ['legacy-torso-0', 0], ['legacy-weapon-0', 1], ['worn-iron', 2], ['legacy-weapon-2', 2],
  ['stone-sword', 3], ['legacy-weapon-1', 3], ['searchAldenNote', 4], ['searchLibraryNote', 5],
  ['searchFerrymanNote', 6], ['lastMorningLetter', 7], ['searchCopperButton', 8], ['searchBookClasp', 9],
  ['searchRiverglass', 10], ['silverBookmark', 11], ['whisper-ring', 12], ['riverPearl', 13],
  ['crackedMillBell', 14], ['healerCottageMap', 15]
]);
const gearStudies = ['old-padded','cracked-leather','rusted-mail','copper-sword','patched-boots','hobnail-boots','cloth-wraps','worn-gauntlets','leather-greaves','rusty-greaves','leather-cap','dented-helm','gardenPetal','gardenRoot','villagerFlower','mothglassCharm'];
const gearPlate = id => id === 'legacy-torso-1' ? 1 : id === 'legacy-torso-2' ? 2 : gearStudies.indexOf(id);
const relics = ['bellkeeperCharm','gardenSurveySketch','libraryRootMap','millRootToken','sluiceSeal','duke-needle','riverBoot','riverFishSoup','legacy-weapon-3'];
const medals = ['riddlekeeper','friend-of-moth','thread-hunter','garden-cartographer','sevens-scout',
  'table-explorer','roadwarden','bellbreaker','mill-gatekeeper'];
const hearth = ['mothHearthBell','mothMoonButton','mothHearthDrawing'];
const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const number = (v, fallback) => Number.isFinite(Number(v)) ? Math.floor(Number(v)) : fallback;

export function describeHero(s, defaults) {
  const level = Math.max(1, number(s.level, 1));
  const xp = number(s.xp, 0), target = 70 + 30 * level;
  return {level, xp, target, pending: !!s.pendingLevel, ready: xp >= target,
    skills: globalThis.WillowmereTraining.skillChoices(s,defaults).map(({name,value:rank,help,bonus}) => {
      help = help.replace(/\.$/, '');
      if (name === 'Swim') {
        help = rank < 2 ? 'Clean dive at rank 2.'
          : rank < 4 ? 'Flip at rank 4 from the deep bank.' : 'Flip from the deep bank by the garden.';
      }
      return {name, help, rank, bonus};
    })};
}

export function collection(s, inventory, archive, progress) {
  const badgeBook = progress.describe(s,true);
  const notes = archive.describe(s, inventory.KEEPSAKES);
  const letters = notes.filter(n => n.filed).map(n => ({...n, kind:'letter',
    detail:n.text, state:n.original ? 'Original letter' : 'Field copy'}));
  const finds = [];
  for (const f of inventory.keepsakes(s)) {
    if (f.id === 'lastMorningLetter') letters.push({...f, kind:'letter', state:'Original letter'});
    else if (!notes.some(n => n.id === f.id)) finds.push({...f, kind:'find', state:'Owned'});
  }
  const gear = inventory.ownedGear(s).map(g => ({...g, kind:'gear', state:g.equipped ? 'Equipped' : 'Owned'}));
  const badges = badgeBook.items.filter(b => b.earned).map(b => ({...b, category:b.kind, kind:'badge', detail:b.description,
    state:badgeBook.pending.includes(b.id) ? 'New badge' : 'Earned'}));
  const item = [...gear, ...finds].find(x => x.id === s.collectionPins?.item?.id && x.kind === s.collectionPins?.item?.kind && x.id !== 'tester-sword');
  const letter = letters.find(x => x.id === s.collectionPins?.letter);
  const badge = badges.find(x => x.id === badgeBook.pinned);
  return {gear, finds, letters, badges, notes, badgeBook, shelf:{item, letter, badge}};
}

// Revalidate against the active save on every tap, including consumables and field copies.
export function togglePin(s, kind, id, inventory, archive, progress) {
  const c = collection(s, inventory, archive, progress);
  const list = {gear:c.gear,find:c.finds,letter:c.letters,badge:c.badges}[kind];
  if (!list?.some(x => x.id === id) || id === 'tester-sword') return false;
  if (kind === 'badge') return progress.pin(s, c.shelf.badge?.id === id ? null : id);
  const slot = kind === 'letter' ? 'letter' : 'item';
  const pins = {...s.collectionPins};
  if (c.shelf[slot]?.id === id && c.shelf[slot]?.kind === kind) delete pins[slot];
  else pins[slot] = slot === 'letter' ? id : {kind,id};
  s.collectionPins = pins;
  return true;
}

const pictures = {lockpickTools:'/healer/lockpicks-discovery-v1.webp', riverPerch:'/village-2d/fishing-river-perch-v1.svg'};
export function art(item) {
  if (item.kind==='find' && item.picture?.startsWith('/assets/pocket-finds/')) {
    return '<img class="wc-art" alt="" loading="lazy" src="'+escape(item.picture)+'">';
  }
  const plates = [
    ['wc-medal',3,item.kind==='badge' ? medals.indexOf(item.id) : -1],
    ['wc-relic',3,relics.indexOf(item.id)],
    ['wc-gear',4,gearPlate(item.id)],
    ['wc-object',4,studies.get(item.id)]
  ];
  const plate = plates.find(([, ,index])=>Number.isInteger(index) && index>=0);
  if (plate) {
    const [style,cols,index] = plate;
    return '<span aria-hidden="true" class="wc-art '+style+'" style="background-position:'+
      (index%cols*100/(cols-1))+'% '+(Math.floor(index/cols)*100/(cols-1))+'%"></span>';
  }
  const picture = item.picture || pictures[item.id];
  return picture ? '<img class="wc-art" alt="" loading="lazy" src="'+escape(picture)+'">' : '';
}
function shelfSlot(label, entry, tab) {
  const source = entry ? 'data-wc-kind="'+entry.kind+'" data-wc-id="'+escape(entry.id)+'"' : 'data-wmi-tab="'+tab+'"';
  return '<button class="wc-plinth" '+source+'><small>'+label+'</small>'+
    (entry ? (art(entry)||'<span class="wc-mount" aria-hidden="true">◆</span>')+'<strong>'+escape(entry.name)+'</strong>' :
      '<span class="wc-mount" aria-hidden="true">+</span><strong>Choose '+label.toLowerCase()+'</strong>')+'</button>';
}
export function heroView(s, defaults, c, canLevel, canvas) {
  const h = describeHero(s,defaults);
  const levelAction = h.pending ? 'Finish level '+h.level : 'Level up';
  return '<section class="wc-hero"><div class="wc-portrait">'+canvas+'</div><div><small>Your hero</small><h3>Level '+h.level+'</h3><p>'+escape(s.className || 'Fighter')+'</p></div>'+
    '<div class="wc-xp"><div><strong>Experience</strong><span>'+h.xp+' / '+h.target+' XP</span></div>'+
    '<progress aria-label="Experience toward level '+(h.level+1)+'" value="'+Math.min(h.target,Math.max(0,h.xp))+'" max="'+h.target+'"></progress>'+
    ((h.pending||h.ready) ? (canLevel ? '<button data-wc-level>'+levelAction+'</button>' : '<small>'+levelAction+' from Hero in the village.</small>') :
    '<small>'+ (h.target-h.xp) +' XP to level '+(h.level+1)+'</small>')+globalThis.WillowmereTraining.scheduleSheet(s)+'</div></section>'+
    '<h3 class="wc-title">Showcase <small>On this device</small></h3><div class="wc-shelf">'+
      shelfSlot('Item',c.shelf.item,'bag')+shelfSlot('Letter',c.shelf.letter,'letters')+shelfSlot('Badge',c.shelf.badge,'badges')+'</div>'+
    '<h3 class="wc-title">Attributes</h3>'+globalThis.WillowmereTraining.attributeSheet(s)+
    '<h3 class="wc-title">Skill ranks</h3><dl class="wc-skills">'+h.skills.map(k=>'<div><dt>'+escape(k.name)+' <b>Rank '+k.rank+'</b></dt><dd>'+escape(k.help)+(k.bonus==null?'':' · Check '+globalThis.WillowmereTraining.signed(k.bonus))+'</dd></div>').join('')+'</dl>'+
    globalThis.WillowmereTraining.specialtySheet(s)+
    (s.story?.riverDiveLearned?'<p class="wc-learned">Dive · Learned</p>':'');
}

export function tile(item, shelf) {
  const pinned = Object.values(shelf).some(x=>x?.kind===item.kind && x.id===item.id);
  return '<button class="wc-tile" data-wc-kind="'+item.kind+'" data-wc-id="'+escape(item.id)+'">'+
    art(item)+'<span><small>'+escape(item.state)+(pinned?' · Pinned':'')+'</small><strong>'+escape(item.name)+'</strong></span></button>';
}
const section = (title, items, c) => items.length ? '<h3 class="wc-title">'+title+'</h3><div class="wc-grid">'+items.map(i=>tile(i,c.shelf)).join('')+'</div>' : '';
export function findsView(c, lettersOnly) {
  const hearthFinds = c.finds.filter(f=>hearth.includes(f.id));
  const filed = c.notes.filter(n=>n.filed).length;
  const next = c.notes.find(n=>!n.filed);
  const lead = !next ? '' : next.id==='searchAldenNote'
    ? 'Walk right from the healer’s door. Tap Search.'
    : 'Look for Search at '+next.where+'.';
  return '<div class="wc-switch"><button data-wmi-tab="keepsakes" aria-pressed="'+!lettersOnly+'">Keepsakes</button>'+
    '<button data-wmi-tab="letters" aria-pressed="'+lettersOnly+'">Letters</button></div>'+
    (lettersOnly ? '<p class="wmi-intro">'+filed+' of '+c.notes.length+' roadside letters filed.</p>'+(lead?'<p class="wmi-intro">'+escape(lead)+'</p>':'')+section('Letter folio',c.letters,c) :
      section('Moth’s hearth · '+hearthFinds.length+' / 3',hearthFinds,c)+section('In your pack',c.finds.filter(f=>!hearth.includes(f.id)),c)+
      (c.finds.length?'':'<p class="wmi-empty">Your keepsakes go here. Try Search when it lights up on a village road.</p>'));
}
export function badgeView(c, village) {
  return (village?'<button class="wc-book" data-wc-book>Open Badge Book &amp; practice</button>':'')+
    (c.badges.length ? ['Story','Math','Battle'].map(kind=>section(kind,c.badges.filter(x=>x.category===kind),c)).join('') :
      '<p class="wmi-empty">Your first earned badge will hang here.</p>');
}
export function detail(item, shelf, canReveal, testKit) {
  const pinned = Object.values(shelf).some(x=>x?.kind===item.kind&&x.id===item.id);
  return '<button class="wc-back" data-wc-back>‹ Back</button><article class="wc-detail '+(item.kind==='letter'?'wc-letter':'')+'">'+
    art(item)+'<div class="wc-inscription"><small>'+escape(item.state)+'</small><h3>'+escape(item.name)+'</h3><p>'+escape(item.detail)+'</p>'+
    (item.margin?'<p class="wc-margin">In the margin<br><i>'+escape(item.margin)+'</i></p>':'')+'</div></article>'+
    '<div class="wc-actions">'+(item.id==='tester-sword'?'':'<button data-wc-pin aria-pressed="'+pinned+'">'+(pinned?'Unpin from showcase':'Pin to showcase')+'</button>')+
    (item.kind==='gear'&&!item.equipped&&!(testKit&&item.slot==='weapon')?'<button data-wmi-equip="'+escape(item.id)+'">Equip</button>':'')+
    (canReveal?'<button data-wc-seen>File badge</button>':'')+'</div>';
}
