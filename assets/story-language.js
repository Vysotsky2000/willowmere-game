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
    'You push between the pines and find a ring of mossy stones. Pale moths fly in patterns, three at a time, over a tiny silver-glass charm. The stones are marked with old numbers. Can you read the pattern without waking what sleeps beneath them?':'Ты пробираешься между соснами и видишь круг замшелых камней. Над крошечным талисманом из серебристого стекла мотыльки летают тройками. На камнях вырезаны старые числа. Сможешь разгадать узор и не разбудить того, кто спит под камнями?'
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
