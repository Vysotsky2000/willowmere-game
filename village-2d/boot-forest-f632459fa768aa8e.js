
/* assets/story-language.js */
/* Translate longer story text without changing controls, maths or character saves. */
(function(root){
  'use strict';
  const key = 'willowmere-story-language-v1';
  const russian = Object.freeze({
    'Letter from the Last Morning':'Письмо о последнем рассвете',
    'We heard the first bell as the sun rose. The village was already awake. Then someone shut a door, and every shadow turned at once.':'Когда взошло солнце, прозвучал первый удар колокола. Деревня уже проснулась. Потом кто-то захлопнул дверь, и все тени разом повернулись.',
    '“The sun didn’t set. Someone blocked its light.”':'«Солнце не село. Кто-то заслонил его свет».',
    'In the margin:':'На полях:',
    'Alden’s doorstep note':'Записка Олдена у порога',
    '“Leave a saucer by the step for Moth. If he ignores it, he has probably persuaded the next house to feed him.” — Alden':'«Оставьте у ступеньки блюдце для Мотылька. Если он к нему не подойдёт, значит, уже уговорил соседей его покормить». — Олден',
    'Moth waited on the third river step, staring down into the dark.':'Мотылёк сидел на третьей ступеньке у реки и глядел вниз, в темноту.',
    'A librarian’s scrap':'Обрывок записки библиотекаря',
    '“Someone pressed a leaf between the pages of the bell register. I’ve put the leaf back, though it seems to have better attendance than half our readers.”':'«Кто-то засушил листок между страницами книги, где мы отмечаем звон колокола. Я вернул листок на место. Он, кажется, бывает здесь чаще половины наших читателей».',
    'The flood register says: “Third step dry at dusk. A bell rang under the water.”':'В журнале паводков написано: «На закате третья ступенька была сухой. Под водой зазвонил колокол».',
    'A ferryman’s letter':'Письмо перевозчика',
    '“The river covered the third step last night. I’ve tied the boat higher up; bring the long rope when you come.”':'«Ночью вода поднялась до третьей ступеньки. Я привязал лодку повыше. Когда пойдёшь сюда, захвати длинную верёвку».',
    'I tied the boat to the fourth step. Something rang from below the third.':'Я привязал лодку у четвёртой ступеньки. Из-под третьей донёсся звон.',
    'A woman leans from the cottage window. “My mother needs a fresh moonwhite flower beside her bed. The gardener will not give me one. Bring me a bloom from his riverbank garden, and I shall pay you four coins.”':'Женщина выглядывает из окна. «Моей маме нужен свежий лунно-белый цветок у кровати. Садовник мне его не даст. Принеси цветок из его сада у реки, и я заплачу четыре монеты».',
    '“Thank you for helping me,” Nell whispers. “The moonwhite flowers grow beside Garrick’s cottage near the river. Bring one whole bloom back here and I will pay four gold coins.”':'«Найди лунно-белый цветок у дома Гаррика, возле реки, — шепчет Нелл. — Принеси сюда один целый цветок за четыре золотые монеты». Дальше: «I’ll visit Garrick’s garden».',
    '“You know why I want it, but our bargain still stands. Bring me one whole moonwhite flower from Garrick’s riverside garden, and I will pay four gold coins.”':'«Ты знаешь, зачем мне цветок. Но уговор в силе: один целый лунно-белый цветок из сада Гаррика у реки за четыре золотые монеты». Дальше: «I’ll visit Garrick’s garden».',
    '“No, my mother is not ill,” she whispers. “A merchant offered silver for one of those flowers. Garrick forbade me from picking them, so I thought a stranger might do it.” You may still help her—or refuse.':'«Нет, мама не больна, — шепчет она. — Купец дал бы серебро за один такой цветок. Гаррик запретил мне их срывать, и я подумала, что незнакомец сделает это за меня». Ты всё ещё можешь помочь ей или отказаться.',
    '“The flower has already gone to a trader,” Nell admits. “It fetched a fine price.” She keeps her eyes on the ground whenever you mention the gardener.':'«Цветок уже у торговца, — признаётся Нелл. — Он хорошо заплатил». Стоит тебе упомянуть садовника, как она опускает глаза.',
    'She presses four coins into your palm and hides the flower beneath her cloak. “You have helped me more than you know.” Somewhere behind her smile, something feels wrong.':'Она вкладывает тебе в ладонь четыре монеты и прячет цветок под плащом. «Ты помог мне больше, чем думаешь». Что-то в её улыбке настораживает.',
    'The stones are quiet now, although pale moths still circle the roots. The Mothglass Charm warms in your hand. Its silver glimmer helps you disappear among forest leaves.':'Камни затихли, но бледные мотыльки всё ещё кружат над корнями. Талисман из стекла теплеет в руке. Его серебристый свет помогает скрыться среди листвы.',
    'You push between the pines and find a ring of mossy stones. Pale moths fly in patterns, three at a time, over a tiny silver-glass charm. The stones are marked with old numbers. Can you read the pattern without waking what sleeps beneath them?':'Ты пробираешься между соснами и видишь круг замшелых камней. Над крошечным талисманом из серебристого стекла мотыльки летают тройками. На камнях вырезаны старые числа. Сможешь разгадать узор и не разбудить того, кто спит под камнями?',
    'The cottage among the pines':'Домик среди сосен',
    'Read the journal on the workbench. In the dark, a voice whispers, “Remember my name.”':'Прочти дневник на верстаке. В темноте кто-то шепчет: «Запомни моё имя». Чтобы начать, нажми «Search the workshop».',
    'Ilya’s journal · The last night':'Дневник Ильи · Последняя ночь',
    '“The clock stopped at midnight, but the bells kept ringing. I put the winding key under the crooked gear.”':'«Часы встали в полночь, а колокола всё звонили. Я спрятал заводной ключ под перекошенной шестерёнкой». Хочешь читать дальше? Нажми «Turn the page».',
    'A final warning':'Последнее предупреждение',
    '“The mirror began to speak with my voice. If I disappear, listen for the bell that makes no sound.”\n\n“A stolen name can be returned only when the clock is wound, the cloth is lifted, and the blue handbell remembers its note. Whatever lives in the bell does not like to be named.”':'«Зеркало заговорило моим голосом. Если я исчезну, прислушайся к колокольчику, который не звенит».\n\n«Чтобы вернуть украденное имя, заведи часы, сними ткань с зеркала и верни синему колокольчику его звук. Тот, кто живёт в колокольчике, не любит, когда его называют по имени».',
    'The pendulum moves again, though its hands are still fixed at midnight. A voice from the covered mirror whispers, “I remember the hour.”':'Маятник снова качается, хотя стрелки всё ещё показывают полночь. Из-под ткани на зеркале доносится шёпот: «Я помню этот час».',
    'A face in the dark glass':'Лицо в тёмном стекле',
    'A memory in the ink':'Воспоминание на странице',
    'The spirit takes her name.':'Дух забирает её имя.',
    'The bell rings. Her name comes back.':'Звенит колокольчик. Имя возвращается к Маре.',
    'The shadow in the blue bell took my name.':'Тень в синем колокольчике забрала моё имя.',
    'Ilya · The southern woods':'Илья · Южный лес',
    'I walked into the southern woods. The trees hid me.':'Я пошёл в южный лес. Деревья укрыли меня.',
    'I found a ring of stones. Silver moths fluttered above it.':'Я нашёл круг из камней. Над ним порхали серебряные мотыльки.',
    'I buried a bell beneath those stones. If a voice calls your name twice, stay quiet.':'Я закопал колокол под теми камнями. Если кто-то дважды позовёт тебя по имени, не отвечай.',
    'I’m Ilya Thorn. The blue bell stole my name.':'Я Илья Торн. Синий колокольчик украл моё имя.',
    'Ilya · The lost note':'Илья · Потерянная нота',
    'Not high. Not low. Listen to the blue handbell.':'Не высокая. Не низкая. Прислушайся к синему колокольчику.',
    'Three faint taps. The clock is still stopped.':'Три тихих удара. Часы всё ещё стоят.',
    'Only the room is reflected now. Ilya is free.':'Теперь в зеркале только комната. Илья свободен.',
    'The cloth falls away. An old man stands inside the reflection, although the room behind you is empty. “I am Ilya Thorn. The thing in my blue handbell stole my name and put me here. Please—find the note it cannot swallow.”':'Ткань падает. В зеркале стоит старик, хотя за твоей спиной никого нет. «Я Илья Торн. Существо из моего синего колокольчика украло моё имя и заточило меня здесь. Прошу, найди ноту, которую оно не сможет проглотить».',
    '“When the clock began again, I heard it: not a high note, not a low one. A note between the two. Touch the blue bell and listen with your eyes.”':'«Когда часы снова пошли, я её услышал. Нота не высокая и не низкая, а между ними. Коснись синего колокольчика и попробуй услышать её глазами».',
    'Twelve brass bells hang on the shelf, but only eleven have clappers. A torn silver thread leads down toward the blue handbell by the door. Something has taken the twelfth note.':'На полке висят двенадцать латунных колоколов, но язычки есть только у одиннадцати. Оборванная серебряная нить тянется к синему колокольчику у двери. Кто-то похитил двенадцатую ноту.',
    'You listen to the clock and watch its pendulum. On each third swing, a symbol appears inside the bell’s crack. Perhaps you can decode the pattern.':'Ты слушаешь тиканье часов и следишь за маятником. На каждом третьем качании в трещине колокольчика проступает знак. Возможно, тебе удастся разгадать узор.',
    '“Something rings under the southern forest. Not a tower bell—a warning from before the village was built. Seek the stones when the trees hide you, and do not answer any voice calling your name twice.”':'«Под южным лесом что-то звенит. Это не колокол на башне, а предостережение из тех времён, когда деревни ещё не было. Когда деревья укроют тебя, ищи камни. Если голос дважды позовёт тебя по имени, не отвечай».'
  });
  function get(text){return Object.hasOwn(russian, text) ? russian[text] : null;}
  function bind(button, entries){
    if(!button)return false;
    for(const element of entries)if(element)element.lang='en';
    const rows = entries.map(element=>[element,element?.textContent,get(element?.textContent)]).filter(([el, , ru])=>el&&ru);
    button.hidden = !rows.length;
    button.onclick = null;
    if(!rows.length)return false;
    let ru = false;
    try{ru = root.localStorage.getItem(key)==='ru';}catch{}
    function draw(){
      button.textContent = ru ? 'Read in English' : 'Читать по-русски';
      button.lang = ru ? 'en' : 'ru';
      for(const [node,english,translation] of rows){
        node.textContent = ru ? translation : english;
        node.lang = ru ? 'ru' : 'en';
      }
    }
    button.onclick=()=>{
      ru=!ru;
      try{root.localStorage.setItem(key,ru?'ru':'en');}catch{}
      draw();
    };
    draw();
    return true;
  }
  const api=Object.freeze({get,bind});
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereStoryLanguage=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;

/* village-2d/reedglass/shore.js */
/* The Village supplies its shore, modal and save contract. Neither the room
   nor its return trip needs a Dive session, a river depth, or new coordinates. */
window.WillowmereReedglass = {
  attach({beside, available, read, write, key, saveBank, open, close}) {
    const button = document.createElement('button');
    button.id = 'cave-button';
    button.type = 'button';
    button.hidden = true;
    button.textContent = 'Cave · Lantern glint';
    button.setAttribute('aria-label', 'Cave · Follow the lantern glint');
    beside.after(button);
    let active = null;

    button.addEventListener('click', async () => {
      const state = read();
      if (active || !available() || state.testKit || state.story?.riverDiveLearned !== true) return;
      const entryKey = key();
      saveBank();
      const root = open();
      active = root;
      const valid = () => root.isConnected && key() === entryKey;
      const exit = () => { if (root.isConnected) close(); };
      // Give Android Back the same outcome as Surface. Reload naturally opens
      // the Village over the existing saved bank position.
      const token = 'reedglass-' + Date.now();
      try { history.pushState({...history.state, reedglassVisit: token}, ''); } catch {}
      const back = () => exit();
      window.addEventListener('popstate', back);
      const dialog = root.closest('[role="dialog"]');
      const observer = new MutationObserver(() => {
        if (root.isConnected) return;
        observer.disconnect();
        if (dialog?.getAttribute('aria-labelledby') === 'rg-title') dialog.removeAttribute('aria-labelledby');
        window.removeEventListener('popstate', back);
        active = null;
        if (history.state?.reedglassVisit === token) history.back();
        if (available()) {
          button.hidden = false;
          button.focus({preventScroll: true});
        }
      });
      observer.observe(root.parentElement, {childList: true});

      try {
        if (!document.querySelector('link[data-reedglass-style]')) {
          const css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = '/village-2d/reedglass/caves.css?v=night1';
          css.dataset.reedglassStyle = '';
          document.head.append(css);
        }
        const {mount} = await import('/village-2d/reedglass/room.js?v=next-brood1');
        if (valid()) mount(root, {read, write, valid, exit, entryKey});
        else exit();
      } catch {
        if (valid()) root.innerHTML = '<p>The cave could not open.</p><button data-sheet-action="close">Surface at the riverbank</button>';
      }
    });
    return {
      show(onBank, save) {
        button.hidden = !onBank || !!save.testKit || save.story?.riverDiveLearned !== true;
      }
    };
  }
};

;

/* village-2d/foliage-fringes.js */
/* Surveyed silhouettes on the 1536 × 1024 painted village. Each contour only
   trims the existing petal or needle mask. Canvas RGB comes from the lit painting. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereFoliageFringes=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const outlines={
    165: [
      [121,519], [132,521], [135,527], [143,529], [147,532], [145,535],
      [149,537], [147,541], [155,541], [159,545], [161,550], [157,553],
      [162,556], [160,561], [159,565], [169,565], [176,568], [178,572],
      [175,574], [181,576], [180,579], [176,580], [183,582], [181,586],
      [178,588], [182,592], [180,598], [172,600], [160,601], [148,604],
      [132,607], [132,593], [128,588], [123,584], [125,577], [123,572],
      [132,569], [138,563], [137,557], [136,551], [130,546], [121,544]
    ],
    372: [
      [362,533], [364,530], [362,527], [366,523], [370,524], [371,517],
      [378,519], [381,516], [387,516], [390,520], [397,517], [399,521],
      [396,526], [400,528], [399,539], [392,540], [388,537], [384,540],
      [381,533], [376,538], [372,543], [366,542], [368,537], [363,536]
    ],
    660: [
      [608,302], [620,286], [623,273], [631,270], [638,270], [638,259], [650,257],
      [657,262], [665,254], [676,255], [685,261], [685,271], [695,274], [701,285],
      [709,289], [719,297], [719,309], [711,323], [703,332], [689,330], [684,318],
      [674,323], [670,314], [658,322], [653,316], [644,329], [630,326], [622,319],
      [613,316]
    ],
    753: [
      [672,653], [676,635], [683,636], [687,617], [700,611], [707,614], [712,598],
      [719,596], [722,585], [731,589], [740,580], [752,580], [760,597], [768,589],
      [783,590], [791,605], [793,614], [807,617], [818,622], [822,638], [831,638],
      [839,646], [845,658], [840,676], [827,685], [820,682], [814,698], [802,704],
      [790,701], [779,688], [773,682], [766,681], [756,672], [750,685], [738,687],
      [725,680], [715,687], [701,682], [691,680], [681,676], [674,668]
    ],
    435: [
      [395,706], [400,696], [405,695], [408,685], [417,682], [421,684], [422,676],
      [432,673], [434,669], [441,672], [447,676], [453,673], [461,678], [461,687],
      [467,688], [473,695], [476,708], [470,715], [459,718], [453,710], [450,716],
      [444,715], [439,700], [432,701], [430,712], [420,716], [414,712], [406,716],
      [404,710], [399,711]
    ],
    815: [
      [814,770], [818,776], [821,781], [820,783], [825,788], [827,790],
      [826,794], [832,799], [830,803], [837,811], [833,814], [843,824],
      [839,825], [847,832], [842,836], [854,845], [848,850], [856,858],
      [848,860], [851,865], [843,869], [837,868], [830,876], [822,872],
      [815,879], [806,872], [797,877], [793,871], [787,874], [790,867],
      [778,868], [782,858], [775,858], [782,849], [777,849], [785,840],
      [780,841], [787,833], [784,834], [790,826], [788,823], [799,813],
      [796,813], [800,806], [797,805], [803,797], [801,798], [807,790],
      [803,791], [809,783], [808,782], [812,776]
    ],
    946: [
      [946,730], [951,741], [953,751], [959,757], [954,760], [963,770], [959,771],
      [969,781], [962,783], [975,789], [971,793], [980,799], [976,803], [980,810],
      [965,809], [962,814], [951,811], [945,817], [938,812], [931,816], [928,811],
      [917,816], [915,810], [905,814], [908,807], [902,809], [908,799], [904,799],
      [913,790], [908,791], [921,779], [915,780], [926,768], [921,768], [932,756],
      [928,756], [939,744], [939,742]
    ]
  };
  // Intersect the original selected pixels with the hand-surveyed crown at
  // pixel centres. A scanline can cross more than one lobe of the same tree.
  function refine(outline,rgba,width,height,left,top) {
    const inside=new Uint8Array((width+2)*(height+2));
    const stride=width+2;
    for(let row=0;row<height;row++){
      const y=top+row+.5,crossings=[];
      for(let i=0,j=outline.length-1;i<outline.length;j=i++){
        const a=outline[j],b=outline[i];
        if((a[1]>y)!==(b[1]>y))crossings.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      }
      crossings.sort((a,b)=>a-b);
      for(let k=0;k<crossings.length;k+=2){
        const lo=Math.max(0,Math.ceil(crossings[k]-left-.5));
        const hi=Math.min(width,Math.ceil(crossings[k+1]-left-.5));
        for(let x=lo;x<hi;x++)inside[(row+1)*stride+x+1]=rgba[(row*width+x)*4+3]?1:0;
      }
    }
    // Reduce coverage only on the inside of the outer rim and its holes.
    // No blur, colour mixing, expansion or readback in the animation loop.
    for(let row=0;row<height;row++)for(let x=0;x<width;x++){
      const i=(row+1)*stride+x+1,alpha=(row*width+x)*4+3;
      if(!inside[i]){rgba[alpha]=0;continue;}
      const sides=inside[i-1]+inside[i+1]+inside[i-stride]+inside[i+stride];
      const corners=inside[i-stride-1]+inside[i-stride+1]+inside[i+stride-1]+inside[i+stride+1];
      rgba[alpha]=115+sides*27+corners*8;
    }
  }
  return {outlines,refine};
});

;

/* west-forest/herd-state.js */
// Both outdoor maps use the same saved herd and riding-lesson eligibility.
(function () {
  const herd = [
    { id: 'bracken', name: 'Bracken', place: 'oak', coat: 'chestnut', x: 869, y: 328 },
    { id: 'ripple', name: 'Ripple', place: 'pool', coat: 'silver', x: 1018, y: 796 },
    { id: 'ember', name: 'Ember', place: 'glade', coat: 'dark', x: 272, y: 550 }
  ];
  function progress(save) {
    const raw = save?.story?.westHerd || {};
    const valid = (list) =>
      herd.map((h) => h.id).filter((id) => Array.isArray(list) && list.includes(id));
    const home = valid(raw.home);
    return {
      started: raw.started === true,
      home,
      following: valid(raw.following).filter((id) => !home.includes(id)),
      trained: home.length === 3 && raw.trained === true
    };
  }
  globalThis.WillowmereHerdState = {herd, progress};
})();

;

/* west-forest/woodland-travel.js */
// The flame is part of the painted atlas. These anchors locate its light pool
// on the same pose used for the walker or seated rider.
(function () {
  function riderPose(hero) {
    const right = hero.face === 'right';
    return {x:hero.x + (right ? -3 : 3), y:hero.y - 24, face:right ? 'right' : 'left', row:1, frame:1};
  }
  function flame(hero, mounted) {
    const pose = mounted ? riderPose(hero) : hero;
    const side = {down:-8, up:9, left:-11, right:11}[pose.face] ?? -8;
    return {x:pose.x + side, y:pose.y - 44};
  }
  function lightMode(key) {
    try {
      const mode = localStorage.getItem(key + '-west-forest-light-v1');
      if (mode === 'daylight' || mode === 'moonlit') return mode;
    } catch {}
    return 'torchlit';
  }
  function saveLight(key, mode) {
    try {
      const item = key + '-west-forest-light-v1';
      if (mode === 'torchlit') localStorage.removeItem(item);
      else localStorage.setItem(item, mode);
      return true;
    } catch { return false; }
  }
  function shade(ctx, at, left, top, width, height, strength = 1) {
    const gradient = ctx.createRadialGradient(at.x, at.y, 10, at.x, at.y, 187);
    for (const [stop, opacity] of falloff) gradient.addColorStop(stop, 'rgba(2,7,16,' + opacity + ')');
    ctx.save();
    ctx.globalAlpha *= strength;
    ctx.fillStyle = gradient;
    ctx.fillRect(left, top, width, height);
    ctx.restore();
  }
  const falloff = [[0,0],[.23,.025],[.44,.19],[.66,.60],[.87,.87],[1,.94]];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function pace(save,mounted,footSpeed=150){
    if(mounted)return 235*clamp(1+.085*(rideRank(save)-1),.915,1.51);
    const dex=Number(save?.stats?.DEX ?? 10);
    return footSpeed*clamp(1+.035*((Number.isFinite(dex)?dex:10)-10),.76,1.35);
  }
  function rideRank(save){
    const value=Number(save?.skills?.Ride ?? 0);
    return Number.isFinite(value)?clamp(Math.floor(value),0,99):0;
  }
  function impact(ride,canter,random=Math.random){
    const raw=Number(ride);
    const bonus=Number.isFinite(raw)?clamp(Math.floor(raw),0,8):0;
    const die=clamp(1+Math.floor(random()*20),1,20),dc=canter?12:9;
    return {die,bonus,dc,stayed:die+bonus>=dc};
  }
  function impactText(result,remount='Tap Mount to get back on.'){
    return 'Ride check: '+result.die+' + '+result.bonus+' vs '+result.dc+'. '+
      (result.stayed?'You stay in the saddle.':'You fall off. '+remount);
  }
  function contact(){
    let blockedFor=0,latched=false,since=-Infinity;
    return (dt,moved,stride,now)=>{
      if(stride<=0||moved>=stride*.35){blockedFor=0;latched=false;return false;}
      if(latched||now-since<1300)return false;
      blockedFor+=dt;
      if(blockedFor<.16)return false;
      blockedFor=0;latched=true;since=now;return true;
    };
  }
  const api = {riderPose, flame, lightMode, saveLight, shade, falloff, pace, rideRank, impact, impactText, contact};
  if (typeof window !== 'undefined') window.WillowmereWoodlandTravel = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

;

/* village-2d/woodland-foliage.js */
/* Foreground pieces traced on willowmere-overworld-lamps-v2 at its native
   1536 × 1024 resolution. Each pair is a world pixel. The trunk-foot row
   sets depth independently of the silhouette, encounter areas and collision. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereWoodlandFoliage=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  function points(line){
    return line.trim().split(/\s+/).map(pair=>pair.split(',').map(Number));
  }
  function tree(id,front,kind,leaves,bark,gap){
    const shapes=[points(leaves),points(bark)];
    const xs=shapes.flat().map(p=>p[0]),ys=shapes.flat().map(p=>p[1]);
    const left=Math.min(...xs),top=Math.min(...ys);
    const right=Math.max(...xs)+1,bottom=Math.max(...ys)+1;
    return {id,front,kind,leaves:shapes[0],bark:shapes[1],gap:gap&&points(gap),
      x:(left+right)/2,y:(top+bottom)/2,rx:(right-left)/2,ry:(bottom-top)/2};
  }
  const trees=[
    tree('western-thicket/pine',515,'needle',
      `70,416 72,422 78,431 74,430 82,438 78,438 86,447 81,446 91,455
       84,453 98,465 90,464 102,475 96,474 105,483 101,486 94,485 92,491
       84,486 80,492 73,485 68,494 65,485 57,491 55,485 47,489 49,480
       43,482 49,472 45,474 51,464 44,466 52,456 48,457 57,447 52,448
       61,438 57,438 64,429 61,429 67,422`,
      `66,484 71,481 74,488 80,482 77,494 76,504 82,514 75,511 72,515
       69,508 62,514 66,505`),
    tree('western-thicket/broadleaf',588,'leaf',
      `61,533 67,529 73,529 75,522 83,516 90,517 91,511 100,509 105,512
       111,506 120,507 126,514 123,518 131,519 135,523 134,527 140,528
       144,534 139,537 148,539 147,543 155,544 160,550 155,552 160,558
       155,567 148,570 137,571 134,567 125,574 118,571 111,578 104,575
       99,579 91,576 87,581 78,578 78,572 72,572 74,565 66,565 69,558
       61,557 63,550 58,547`,
      `87,567 96,572 103,575 103,565 107,565 109,573 118,562 116,571
       109,579 108,586 104,588 102,579 96,577`,
      // Smoke lies in front of this bough in the painting.
      `115,541 121,542 126,544 133,545 137,551 138,558 135,565 130,570
       125,571 126,577 124,583 119,588 114,586 115,581 110,578 109,572
       109,567 112,562 118,560 124,558 124,554 117,552 115,548`),
    tree('western-thicket/roofside',603,'leaf',
      `121,578 125,573 134,572 136,567 143,564 150,564 154,567 162,563
       170,564 174,568 173,571 178,572 176,576 182,576 179,581 183,583
       179,588 184,590 178,594 181,597 175,598 168,596 164,601 158,599
       153,602 146,599 141,603 136,599 132,601 132,592 127,591 128,586 122,585`,
      `140,594 146,599 148,593 152,591 152,599 157,595 155,601 151,605
       151,608 146,608 147,604 144,601`),
    tree('north-pines/roofside',63,'leaf',
      `630,0 716,0 714,8 707,11 708,18 700,24 695,22 693,30 686,30
       682,35 677,32 674,39 669,34 665,39 661,33 653,31 654,25 646,25
       647,19 638,17 640,9 634,11`,
      `669,20 677,29 681,30 684,17 689,15 684,33 695,25 690,34 684,38
       684,49 686,55 692,60 684,58 681,63 679,59 672,65 676,55 677,39`),
    tree('north-pines/middle',87,'leaf',
      `684,0 762,0 765,8 763,11 768,16 764,19 766,23 757,29 752,27
       748,36 741,32 738,43 733,41 729,49 723,45 718,50 713,45 706,43
       702,35 699,39 693,33 695,27 687,23 689,17 682,14`,
      `702,33 709,39 716,48 720,51 722,38 727,34 727,47 734,42 731,54
       724,61 724,70 728,80 734,85 726,82 723,77 722,86 719,87 716,79
       712,85 703,87 711,79 716,70 716,56 708,47`),
    tree('north-pines/east-bough',146,'leaf',
      `731,60 738,55 743,56 744,47 752,41 757,43 752,37 756,28 766,24
       772,27 779,18 783,21 790,15 798,17 800,25 806,22 812,28 810,33
       818,31 823,36 819,41 826,46 823,52 831,57 827,64 833,68 830,75
       822,79 819,87 813,86 810,96 806,96 807,103 801,108 797,105
       791,111 785,107 782,114 776,109 771,115 767,111 763,116 756,113
       752,109 747,111 745,107 746,101 740,103 741,96 736,96 738,87
       745,80 747,76 737,76 734,70 728,70`,
      `753,103 761,105 765,112 772,117 775,111 776,103 779,107 780,116
       789,110 798,101 795,110 785,117 782,122 782,131 788,143 795,146
       785,144 781,138 782,145 780,148 776,140 773,146 769,148 773,138
       764,145 759,145 770,137 773,129 773,121 767,117 761,113`),
    // Southwest Home, below the garden. The walkable lane along the map
    // edge passes behind these boughs; no terrain or fence pixels belong here.
    tree('southwest-home/fence-pine',862,'needle',
      `25,728 29,736 31,739 30,745 36,752 33,751 39,758 37,760
       44,768 39,766 49,776 45,775 53,785 49,789 57,792 63,800
       67,805 64,807 68,812 63,817 58,814 55,819 48,814 48,825
       43,828 38,822 34,827 30,824 26,826 21,821 17,826 12,823
       7,829 1,830 0,828 0,775 6,765 5,761 12,753 10,752
       17,744 15,743 22,734`,
      `24,824 29,824 30,834 28,842 28,852 24,861 19,860 21,854
       21,846 23,837`),
    tree('southwest-home/lower-bough',979,'mixed',
      `0,869 5,866 8,867 10,862 16,863 19,866 24,865 27,869
       32,867 34,862 40,864 44,858 47,860 51,856 55,857 58,861
       64,862 63,869 68,872 66,878 69,880 73,875 77,873 77,869
       84,871 89,867 91,861 98,863 102,859 108,862 107,868 114,868
       119,864 124,865 126,870 131,872 129,877 135,877 138,881 145,880
       149,885 145,891 149,895 145,899 141,897 139,903 134,905
       130,901 130,896 124,896 123,892 117,894 111,892 107,897
       104,894 96,894 95,887 90,887 87,890 81,889 79,887 73,892
       69,891 64,884 60,884 58,887 53,885 50,890 44,893 39,892
       34,899 39,905 38,911 34,916 37,924 31,931 26,927 24,934
       19,931 17,936 11,936 8,930 4,934 0,936`,
      `20,887 22,884 25,885 24,890 30,890 33,888 36,888 32,897
       27,899 27,893 21,894`),
    tree('southwest-home/front-spruce',925,'needle',
      `167,816 171,825 169,827 178,837 173,838 181,843 177,846
       185,855 180,857 187,865 183,864 191,873 187,872 197,881
       192,888 187,890 183,887 181,893 176,887 175,893 170,891
       169,897 165,893 161,898 155,897 157,890 150,892 152,885
       145,887 147,881 151,876 147,877 153,868 149,870 155,861
       153,860 158,851 155,852 162,843 159,843 161,835 163,831
       161,830 166,823`,
      `166,891 172,891 173,907 174,913 181,919 183,924 178,923
       170,918 170,924 164,926 164,920 159,923 160,917 164,910`),
    tree('southern-hushwood/west-pine',996,'needle',
      `572,885 575,894 581,900 578,902 586,910 582,910 590,918 587,920
       597,929 590,929 600,936 595,937 606,947 598,947 610,957 603,958
       608,967 600,964 597,971 591,968 587,976 580,970 575,981 570,972
       565,978 561,972 551,979 552,973 544,974 546,966 536,968 542,961
       532,963 539,955 534,956 539,950 535,948 545,940 540,942 545,934
       539,935 549,926 543,927 555,917 551,917 561,909 556,910 565,900
       562,900 569,893`,
      `569,969 574,971 579,968 578,979 581,984 574,987 571,991 569,989`),
    tree('southern-hushwood/small-pine',978,'needle',
      `633,886 636,897 642,904 638,905 647,912 643,913 652,923 647,922
       657,931 650,930 658,938 654,938 664,947 659,947 667,957 659,955
       655,960 649,958 646,964 640,960 635,968 629,963 624,967 618,961
       612,965 611,960 603,962 605,954 601,954 607,948 599,949 604,943
       599,942 608,933 603,934 612,925 608,925 616,915 613,915 621,906
       618,907 628,897 626,897`,
      `630,960 636,958 640,962 638,969 635,974 630,973`),
    tree('southern-hushwood/high-pine',959,'needle',
      `703,811 706,822 714,832 709,832 720,842 714,842 727,855 720,855
       734,867 728,866 738,877 731,877 744,889 739,888 748,901 740,900
       746,907 736,905 734,912 728,908 720,917 716,913 711,924 705,919
       699,929 695,921 686,930 684,923 674,930 675,922 665,923 672,914
       662,917 666,910 656,911 661,901 651,902 657,894 653,894 665,884
       661,884 674,873 666,875 677,864 673,864 685,852 679,852 689,842
       684,842 695,830 691,830 699,821`,
      `696,917 701,922 707,915 714,916 712,931 716,944 726,953 715,949
       709,944 711,952 706,948 706,961 702,957 700,947 696,954 686,959
       690,953 683,955 677,954 687,948 695,938`),
    tree('southern-hushwood/forked-bough',932,'leaf',
      `710,829 713,819 723,817 725,811 733,810 741,814 749,811 754,815
       759,811 768,815 770,821 777,821 782,827 781,834 786,838 784,845
       791,850 787,857 791,861 784,865 786,870 779,875 773,872 770,879
       764,877 760,886 753,883 749,889 743,883 739,888 733,883 731,876
       725,874 725,867 719,869 714,862 718,855 709,855 710,846 704,840`,
      `737,871 744,878 747,886 752,889 755,875 758,871 756,889 767,880
       773,877 767,888 758,898 756,908 758,918 765,926 760,925 755,921
       755,931 750,934 749,927 741,933 745,924 748,916 747,898 742,885`),
    tree('southern-hushwood/river-pine',898,'needle',
      `815,769 818,779 825,789 821,789 830,801 825,800 836,812 831,812
       843,823 837,822 847,832 842,832 855,845 848,846 856,858 847,857
       851,865 844,866 837,864 830,874 823,870 816,877 808,870 799,876
       796,869 788,872 792,864 781,867 783,859 775,860 782,850 776,850
       785,841 779,841 787,832 783,834 792,825 787,824 799,814 795,814
       801,807 797,806 806,795 801,798 809,788 804,790 811,780`,
      `809,867 814,872 822,867 820,876 821,885 826,892 834,897 825,895
       820,892 818,899 815,894 811,899 809,898 812,887 808,892 800,896
       803,890 808,883`),
    tree('east-bank-trees/west-pine',799,'needle',
      `1443,711 1446,722 1452,729 1448,729 1456,737 1451,737 1460,747
       1453,746 1462,755 1456,755 1467,765 1459,765 1468,776 1462,775
       1465,784 1459,783 1453,789 1449,785 1443,794 1438,789 1431,798
       1431,793 1425,800 1425,795 1417,800 1415,794 1407,797 1414,787
       1409,788 1415,779 1409,781 1420,770 1414,771 1423,761 1419,762
       1428,751 1422,753 1432,742 1428,742 1436,733 1433,733 1440,724`,
      '1438,785 1443,789 1447,783 1445,793 1441,798 1438,798'),
    tree('east-bank-trees/high-pine',777,'needle',
      `1488,678 1492,690 1498,697 1493,696 1502,705 1496,706 1507,718
       1501,717 1510,728 1505,727 1515,739 1508,737 1518,748 1513,749
       1521,758 1514,756 1516,763 1508,761 1507,766 1500,763 1496,770
       1490,765 1485,770 1482,764 1475,769 1474,764 1468,767 1469,761
       1461,764 1464,757 1455,761 1459,751 1453,753 1463,742 1456,744
       1468,732 1463,735 1472,724 1468,726 1480,714 1474,715 1481,705
       1476,706 1484,696 1481,697 1487,686`,
      '1484,763 1491,761 1494,765 1493,773 1490,777 1484,777'),
    tree('east-bank-trees/eastern-pine',816,'needle',
      `1529,717 1534,728 1535,730 1535,812 1531,809 1527,816 1523,808
       1519,814 1517,807 1510,810 1511,803 1505,805 1508,797 1500,800
       1503,793 1497,795 1505,785 1499,786 1507,776 1501,779 1511,767
       1504,770 1514,758 1508,760 1520,749 1515,749 1522,739 1518,740
       1526,729 1522,731`,
      '1525,802 1531,800 1533,809 1532,816 1526,816',
      // The closer bank tree conceals the lowest tier of this spruce.
      '1498,796 1509,796 1516,800 1520,798 1527,800 1534,805 1535,816 1498,816'),
    tree('east-bank-trees/bank-bough',928,'leaf',
      `1379,822 1385,815 1394,817 1397,810 1404,809 1410,813 1417,811
       1422,817 1429,812 1435,811 1437,803 1443,799 1450,801 1452,793
       1460,790 1465,792 1472,785 1479,788 1484,781 1490,784 1494,778
       1501,781 1504,790 1511,787 1517,793 1518,798 1525,799 1530,804
       1535,802 1535,855 1529,856 1528,863 1520,859 1516,865 1509,862
       1503,869 1497,863 1491,866 1485,859 1478,866 1474,860 1467,863
       1464,857 1459,862 1453,858 1451,864 1444,861 1440,868 1436,864
       1431,870 1424,864 1420,866 1416,857 1410,858 1408,851 1403,855
       1399,849 1392,853 1390,846 1382,846 1386,837 1380,836`,
      `1434,859 1447,868 1456,867 1451,857 1457,857 1464,869 1470,871
       1468,856 1473,853 1477,866 1481,872 1485,864 1485,852 1490,850
       1490,869 1498,866 1506,855 1511,855 1505,866 1519,860 1513,867
       1500,873 1493,881 1490,895 1492,903 1498,910 1505,914 1509,919 1503,919
       1497,917 1501,923 1497,926 1491,923 1488,919 1490,924 1485,925
       1481,919 1482,926 1479,927 1477,923 1473,931 1471,931 1473,923
       1468,929 1466,927 1470,919 1462,924 1457,924 1461,920 1453,921
       1455,917 1463,913 1471,903 1457,910 1460,905 1470,895 1474,883 1471,878
       1464,874 1455,871 1449,873 1442,869`),
    tree('east-bank-trees/meadow-spruce',979,'needle',
      `1529,864 1532,873 1535,877 1535,958 1530,955 1526,957 1524,950
       1522,955 1517,953 1518,948 1512,951 1510,948 1505,950 1508,944
       1504,946 1508,939 1502,941 1501,947 1496,947 1498,942 1494,946
       1490,945 1492,942 1487,944 1484,941 1485,938 1482,938 1483,934
       1491,930 1488,931 1492,927 1498,925 1495,925 1503,920 1506,917
       1501,921 1499,918 1501,916 1498,916 1504,912 1509,911 1518,903
       1515,905 1513,903 1518,898 1513,900 1512,897 1516,896 1514,895
       1518,891 1520,890 1522,885 1520,887 1521,882 1525,878`,
      '1524,951 1533,950 1530,962 1532,967 1525,973 1522,977 1524,968 1521,970')
  ];

  // Fill only the interior of a traced silhouette. Colour selection in each
  // scanline preserves the small painted holes between overlapping branches.
  function rasterize(t,raw,out,w,h,left,top){
    const stride=w+2,covered=new Uint8Array(stride*(h+2));
    function select(outline,kind){
      for(let row=0;row<h;row++){
        const y=top+row+.5,cuts=[];
        for(let i=0,j=outline.length-1;i<outline.length;j=i++){
          const a=outline[j],b=outline[i];
          if((a[1]>y)!==(b[1]>y))cuts.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
        }
        cuts.sort((a,b)=>a-b);
        for(let n=0;n<cuts.length;n+=2){
          const lo=Math.max(0,Math.ceil(cuts[n]-left-.5));
          const hi=Math.min(w,Math.ceil(cuts[n+1]-left-.5));
          for(let x=lo;x<hi;x++){
            const i=(row*w+x)*4,r=raw[i],g=raw[i+1],b=raw[i+2];
            if(kind==='gap'){covered[(row+1)*stride+x+1]=0;continue;}
            const visible=kind==='bark' ? r>=g-3 && r>=12
              : t.kind==='needle' ? g>18 && g>r+12 && b>r+16 && b>=g*.8
              : (g>23 && g>r+5 && g>b*.57 && b>r*.36) ||
                (t.kind==='mixed' && g>=10 && g>=r+8 && b>=g+14);
            if(visible)covered[(row+1)*stride+x+1]=1;
          }
        }
      }
    }
    select(t.leaves,'foliage');select(t.bark,'bark');
    if(t.gap)select(t.gap,'gap');
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const p=(y+1)*stride+x+1,alpha=(y*w+x)*4+3;
      if(!covered[p]){out[alpha]=0;continue;}
      const sides=covered[p-1]+covered[p+1]+covered[p-stride]+covered[p+stride];
      const corners=covered[p-stride-1]+covered[p-stride+1]+covered[p+stride-1]+covered[p+stride+1];
      out[alpha]=115+27*sides+8*corners;
    }
  }
  return {trees,rasterize};
});

;

/* village-2d/forest-exploration.js */
/* The woods are terrain, not walls. Their crowns provide cover while trunks,
   houses, fenced gardens, masonry and river remain under the world collision
   mask. Shared polygon data also selects forest-specific combat encounters. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereForest=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const zones=[
    {id:'western-thicket',polygon:[[73,497],[140,468],[186,487],[195,544],[163,608],[109,650],[68,628]]},
    {id:'north-pines',polygon:[[641,60],[759,55],[800,91],[790,159],[717,184],[663,152]]},
    {id:'southern-hushwood',polygon:[[465,864],[506,838],[572,837],[616,830],[674,839],[744,845],[830,866],[873,913],[855,966],[774,994],[645,999],[529,987],[463,953]]},
    {id:'east-bank-trees',polygon:[[1414,717],[1478,693],[1514,705],[1514,831],[1462,857],[1407,814]]}
  ];
  // Sampled on existing painted pine/broadleaf crowns. The actual visible
  // foreground is extracted from individual leaf/needle pixels, never a crop
  // of the grass, dirt, fences or river underneath them.
  const crowns=[
    {x:110,y:548,rx:55,ry:66,front:620},
    {x:165,y:578,rx:44,ry:59,front:642},
    {x:705,y:100,rx:49,ry:55,front:158},
    {x:756,y:108,rx:48,ry:58,front:167},
    {x:536,y:905,rx:44,ry:63,front:969},
    {x:600,y:917,rx:55,ry:71,front:987},
    {x:665,y:906,rx:58,ry:78,front:984},
    {x:735,y:903,rx:56,ry:75,front:974},
    {x:810,y:919,rx:50,ry:64,front:991},
    {x:1455,y:774,rx:47,ry:67,front:842}
  ];
  // Small contacts at the feet of the painted trees. The canopy can overlap a
  // walker from behind without making all the ground underneath it solid.
  const trunkFeet = [
    // Western thicket, from the pine above the path to the low broadleaf.
    [73,514,6,3], [104,586,5,3], [149,603,4,2],
    // North pines, from the back of the grove toward the sawtooth lane.
    [682,63,5,2], [722,87,7,3], [778,146,8,3],
    // Southern Hushwood, from the cottage path toward the river.
    [573,996,6,3], [634,978,5,3], [703,957,8,4], [752,933,8,3], [816,898,8,3],
    // East bank. The smaller spruce disappears into the low bushes.
    [1442,798,3,2], [1488,777,5,3], [1529,813,4,3], [1481,919,13,6]
  ];
  // Hushwood's rock shelf meets the bank above the broad river stroke.
  // Follow the land-facing sides of the boulders, keeping the mossy pocket
  // and the approach to the Listening Stones open on the inland side.
  const hushwoodShore = [
    [676,1024],[683,1014],[685,1004],[690,994],[700,990],[708,990],
    [712,979],[723,973],[733,973],[737,959],[748,950],[757,949],
    [764,943],[778,940],[792,943],[794,934],[799,929],[810,925],
    [816,925],[819,916],[826,911],[838,910],[848,911],[858,902],
    [868,892],[881,882],[899,872],[902,1024]
  ];
  // Dry grass from the eastern bridge landing to the pine roots, above the
  // gray bank stone. The broad river stroke originally covered this shoulder.
  const eastLandingGrass = [
    [1385,693],[1395,686],[1446,680],[1460,682],[1466,702],[1458,729],
    [1445,751],[1428,754],[1415,750],[1401,750],[1390,744],[1386,737],
    [1387,727],[1383,714]
  ];
  // The meadow curls around the roots of the bank oak. It ends at the
  // spruce and the tall grass, before the dense wood at the map edge.
  const eastMeadow = [[1433,818],[1465,810],[1490,827],[1498,850],[1496,865],
    [1507,882],[1513,897],[1515,911],[1513,922],[1507,932],[1495,942],
    [1481,950],[1467,948],[1457,939],[1453,917],[1455,898],[1442,889],
    [1434,871],[1427,848]];
  const hollow={x:709,y:943,radius:66};
  const campsite={x:534,y:921,radius:62};
  const crowNest={x:125,y:550,radius:58};
  function within(point,polygon){
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if((a[1]>point.y)!==(b[1]>point.y)&&point.x<(b[0]-a[0])*(point.y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  function zoneAt(point){return zones.find(z=>within(point,z.polygon))||null;}
  function canopyAt(point){
    if(!zoneAt(point))return null;
    return crowns.find(c=>point.y>=c.y-c.ry*.55&&point.y<=c.front&&
      Math.pow((point.x-c.x)/(c.rx+10),2)+Math.pow((point.y-c.y)/(c.ry+10),2)<1)||null;
  }
  function nearHollow(point){return Math.hypot(point.x-hollow.x,point.y-hollow.y)<hollow.radius;}
  function nearCampsite(point){return Math.hypot(point.x-campsite.x,point.y-campsite.y)<campsite.radius;}
  function nearCrowNest(point){return Math.hypot(point.x-crowNest.x,point.y-crowNest.y)<crowNest.radius;}
  // Level-one encounters remain survivable, while the larger revenant joins
  // the pool from level two. Encounters use the normal shared combat engine.
  function foeForLevel(level,random=Math.random){
    const pool=level>=2?['veilmoth','veilmoth','briar-revenant']:['veilmoth'];
    return pool[Math.min(pool.length-1,Math.floor(Math.max(0,random())*pool.length))];
  }
  return {zones,crowns,trunkFeet,hushwoodShore,eastLandingGrass,eastMeadow,hollow,campsite,crowNest,within,zoneAt,canopyAt,nearHollow,nearCampsite,nearCrowNest,foeForLevel};
});

;

/* village-2d/encounter-pacing.js */
/* Distance-based village encounters; the surrounding map owns safe terrain. */
(function(root){
  'use strict';
  const WIN_REST_MS=3500,DEFEAT_REST_MS=9000;
  const isEarly=s=>!s?.testKit&&!s?.story?.healerRescued;
  const count=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;
  // winCount already commits once per finished combat, even for a whole
  // rat pack. Older saves sometimes only have the wandering-battle counter.
  const battleWins=s=>s?.winCount!=null||s?.roamWins!=null
    ? Math.max(count(s?.winCount),count(s?.roamWins))
    : count(s?.streetWins)+count(s?.questWins);
  const witnessVisits=s=>count(s?.story?.nightWitnessVisits);
  const witnessUnlocked=s=>battleWins(s)>=6||witnessVisits(s)>0;
  const openingPractice=s=>isEarly(s)&&!witnessUnlocked(s);
  const starterRat=s=>!!s&&isEarly(s)&&!battleWins(s)&&!s.story?.firstBattleLootClaimed&&
    !s.inventory?.healerCottageMap&&!s.inventory?.lockpickTools&&(Number(s.level)||1)===1&&!jobTarget(s);
  function witnessPace(s,visit=witnessVisits(s)){
    if(visit>=1&&visit<=3)return .32;
    return s?.story?.tavernQuestComplete?1:.56;
  }
  function noteWitness(s){
    if(!witnessUnlocked(s))return 0;
    const story=s.story||(s.story={});
    return story.nightWitnessVisits=Math.min(4,witnessVisits(s)+1);
  }
  function nextDistance(s,random=Math.random){
    if(s?.testKit)return Infinity;
    if(starterRat(s))return 14;
    if(openingPractice(s))return !s?.story?.firstBattleLootClaimed&&!s?.inventory?.healerCottageMap
      ? 40+random()*12 : 54+random()*20;
    if(!isEarly(s))return 86+random()*44;
    if(!s?.story?.firstBattleLootClaimed&&!s?.inventory?.healerCottageMap)return 76+random()*20;
    return 98+random()*38;
  }
  function openingGrace(s,outcome){
    if(s?.testKit)return 0;
    if(outcome==='victory')return openingPractice(s)?2100:WIN_REST_MS;
    return outcome==='defeat'||outcome==='witness-altar'?DEFEAT_REST_MS:0;
  }
  function starterVictoryBonus(s,foe,source,eligible){
    return isEarly(s)&&Number(s?.level)===1&&source==='roam'&&eligible&&
      ['slime','rat','beetle','crow'].includes(foe)?16:0;
  }
  const jobTargets=['slime','rat','beetle'];
  function jobTarget(s){
    return Number.isInteger(s?.activeJob)&&s.activeJob===s.questStage?jobTargets[s.activeJob]:undefined;
  }
  // The river approaches favour toads, not extra battles. The map still
  // decides where an encounter is allowed (the bridge deck and swim entries
  // are safe). Weights keep the other ordinary foes in their usual ratios.
  function briarToadGround(x,y){
    return (x>=966&&x<=1080&&y>=542&&y<=746)||
      (x>=1120&&x<=1340&&y>=466&&y<=610)||
      (x>=1400&&x<=1540&&y>=610&&y<=726);
  }
  function ordinaryFoe(s,point,random=Math.random){
    const pool=['slime','rat','beetle','crow','crow'];
    if((Number(s?.level)||1)>=2)pool.push('hound');
    if(point&&briarToadGround(point.x,point.y))pool.push('slime','slime','slime');
    return pool[Math.floor(random()*pool.length)];
  }
  function canTrackRatPacks(s){
    return !s?.testKit&&!!(s?.story?.firstBattleLootClaimed||s?.story?.healerRescued||
      Number(s?.roamWins)>0||(s?.inventory?.healerCottageMap&&s.inventory.lockpickTools));
  }
  // Until the first pack is beaten, the western road offers a duo. An unfinished
  // contract for another species gets its ordinary target first, at its usual distance.
  function firstWesternPack(s){
    if(!canTrackRatPacks(s)||s?.shopOwned?.shortbow)return 0;
    const target=jobTarget(s);
    return target&&target!=='rat'&&!(Number(s.jobProgress)>=1)?1:2;
  }
  // The Workshop approach gets one reliable pack after Ilya's handoff.
  // Descending distance distinguishes approaching the house from leaving it.
  function workshopRoadPack(s,prior,next,door){
    if(!canTrackRatPacks(s)||!(Number(s.level)>=5)||!s.story?.cottageComplete||
      s.story.alchemistWorkshopComplete||s.story.alchemistRoadPackSeen)return 0;
    const distance=Math.hypot(next.x-door.x,next.y-door.y);
    return distance>=68&&distance<=370&&distance<Math.hypot(prior.x-door.x,prior.y-door.y)?4:0;
  }
  function lateRatGround(s,zone){
    return Number(s?.level)>=5&&(zone==='southern-hushwood'||zone==='east-bank-trees');
  }
  function trackedPackSize(s,zone,random=Math.random){
    if(!canTrackRatPacks(s))return 1;
    if(lateRatGround(s,zone))return random()<.30?3:4;
    if(Number(s.level)>=3&&s.shopOwned?.shortbow)return random()<.40?2:3;
    return 2;
  }
  // Only an eligible natural encounter or an explicit hunt spends a pack roll.
  function ratPackSize(s,foe,natural,random=Math.random,zone=''){
    if(!natural||!canTrackRatPacks(s))return 1;
    if(foe!=='rat'){
      if(foe!==jobTarget(s)||!foe)return 1;
      const roll=random();
      if(roll<.90)return 1;
      return Number(s.level)>=3&&roll>=.95?3:2;
    }
    const roll=random();
    if(lateRatGround(s,zone))return roll<.10?1:roll<.27?2:roll<.57?3:4;
    if(Number(s.level)>=5)return roll<.17?1:roll<.42?2:3;
    if(Number(s.level)>=3)return roll<.27?1:roll<.57?2:3;
    return roll<.60?1:2;
  }
  // Consume only the pack part of the village ticket. The existing adventure
  // proof still belongs to the victory/loot path. Refresh or Forward cannot
  // start the same pack again and pay out a second time.
  function takeRatPack(storage,saveKey,foe,token,size){
    if(foe!=='rat'||!token||!['2','3','4'].includes(size))return 0;
    try{
      const key='willowmere-first-battle-origin';
      const ticket=JSON.parse(storage.getItem(key));
      if(!Array.isArray(ticket)||ticket[0]!==saveKey||ticket[1]!==foe||
        ticket[2]!==token||ticket[3]!==true||ticket[4]!==Number(size))return 0;
      storage.setItem(key,JSON.stringify(ticket.slice(0,4)));
      return Number(size);
    }catch{return 0;}
  }
  function advanceDistance(walked,moved,eligible,weight=1){
    return eligible?walked+moved*weight:Math.max(0,walked-moved*2);
  }
  // Simulate the same distance rules for the optional western-lane guide.
  // It still walks the road, rather than starting a fight from the map.
  function patrolReach(start,points,walked,terrain){
    let prior=start,peak=walked;
    for(const next of points){
      const dist=Math.hypot(next.x-prior.x,next.y-prior.y);
      const steps=Math.ceil(dist/4);
      for(let i=1;i<=steps;i++){
        const t=i/steps,weight=terrain(prior.x+(next.x-prior.x)*t,prior.y+(next.y-prior.y)*t);
        walked=advanceDistance(walked,dist/steps,weight>0,weight);
        peak=Math.max(peak,walked);
      }
      prior=next;
    }
    return peak;
  }
  const api={isEarly,starterRat,battleWins,witnessVisits,witnessUnlocked,openingPractice,witnessPace,noteWitness,nextDistance,openingGrace,starterVictoryBonus,jobTarget,briarToadGround,ordinaryFoe,canTrackRatPacks,firstWesternPack,workshopRoadPack,lateRatGround,trackedPackSize,ratPackSize,takeRatPack,advanceDistance,patrolReach};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereEncounterPacing=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;
