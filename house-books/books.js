/* House of Books close-ups. Campaign progress stays in the room's save handlers. */
(function(root){
'use strict';

const beats=[
 {rows:4,marks:6,scraps:[18,24,30]},
 {rows:5,marks:7,scraps:[35,28,42]}
];
const chronicleArt='./chronicle-table-v1.svg';
const chainedArt='./chained-spread-v1.svg';
const coverArt='./chained-cover-v1.svg';

function coverSound(){
 try{if(localStorage.getItem('willowmere-ambient-audio-v1')==='0')return;}catch{}
 root.WillowmereBattleMusic?.effect((audio,bus)=>{
  const now=audio.currentTime;
  const impact=audio.createOscillator(),body=audio.createGain();
  impact.type='triangle';
  impact.frequency.setValueAtTime(154,now);
  impact.frequency.exponentialRampToValueAtTime(47,now+.11);
  body.gain.setValueAtTime(.19,now);
  body.gain.exponentialRampToValueAtTime(.001,now+.17);
  impact.connect(body).connect(bus);
  impact.start(now);impact.stop(now+.18);

  const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.09),audio.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=(2*Math.random()-1)*(1-i/samples.length)**3;
  const paper=audio.createBufferSource(),edge=audio.createBiquadFilter(),snap=audio.createGain();
  paper.buffer=buffer;
  edge.type='bandpass';edge.frequency.value=2350;edge.Q.value=.7;
  snap.gain.value=.36;
  paper.connect(edge).connect(snap).connect(bus);
  paper.start(now);
 });
}

function create(panel,{recordScrap,recordPage,showLore,onChainedComplete}){
 const motion=root.matchMedia('(prefers-reduced-motion: reduce)');
 let timer=0,shutting=false,seals=0;
 const chainedImages=new Map();
 function prepareChained(){
  for(const src of [chainedArt,coverArt,'./chained-desk-v1.svg']){
   const prior=chainedImages.get(src);
   if(prior&&(!prior.complete||prior.naturalWidth))continue;
   const art=new root.Image();
   art.src=src;chainedImages.set(src,art);
  }
 }

 const at=selector=>panel.querySelector(selector);
 function close(){
  clearTimeout(timer);shutting=false;seals=0;panel.close();
 }
 panel.addEventListener('cancel',event=>{
  event.preventDefault();
  if(!shutting)close();
 });

 function open(title,content){
  panel.innerHTML='<header><h2 id="book-title" tabindex="-1"></h2><button type="button" class="book-close" aria-label="Close the book">×</button></header>'+content;
  at('#book-title').textContent=title;
  at('.book-close').onclick=close;
  panel.showModal();
  at('#book-title').focus({preventScroll:true});
 }

 function chronicle(firstScrapPlaced=false){
  open('Find the torn page',
   '<p class="book-instruction">Multiply rows by marks. Pick a scrap.</p>'+
   '<div class="book-stage chronicle-stage"><img src="'+chronicleArt+'" alt="">'+
   '<div class="ink-groups" role="img"></div><div class="scrap-slot" aria-hidden="true"></div></div>'+
   '<p class="book-feedback" role="status"></p><div class="scraps" aria-label="Page scraps"></div>');
  let step=firstScrapPlaced?1:0;
  const groups=at('.ink-groups'),slot=at('.scrap-slot'),feedback=at('.book-feedback'),scraps=at('.scraps');
  function layOut(focusChoice=false){
   const beat=beats[step];
   groups.replaceChildren();slot.replaceChildren();scraps.replaceChildren();
   groups.classList.remove('recount');
   groups.setAttribute('aria-label',beat.rows+' rows of '+beat.marks+' marks');
   for(let row=0;row<beat.rows;row++){
    const strip=document.createElement('div');strip.className='ink-row';strip.setAttribute('aria-hidden','true');
    for(let mark=0;mark<beat.marks;mark++)strip.append(document.createElement('i'));
    groups.append(strip);
   }
   for(const count of beat.scraps){
    const scrap=document.createElement('button');
    scrap.type='button';scrap.className='scrap';scrap.textContent=count;
    scrap.setAttribute('aria-label',count+' marks');
    scrap.onclick=()=>choose(scrap,count,beat);
    scraps.append(scrap);
   }
   if(focusChoice)scraps.firstElementChild.focus({preventScroll:true});
  }

  function choose(scrap,count,beat){
   if(count!==beat.rows*beat.marks){
    groups.classList.add('recount');
    scrap.classList.add('wrong');
    feedback.textContent='Try again. Each row is the same size.';
    return;
   }
   const xp=step===0?recordScrap():recordPage();
   if(xp===null){feedback.textContent='Could not save. Tap the scrap again.';return;}
   const from=scrap.getBoundingClientRect(),paper=document.createElement('span');
   paper.className='scrap';paper.textContent=count;
   slot.replaceChildren(paper);
   const to=paper.getBoundingClientRect();
   scraps.querySelectorAll('button').forEach(button=>button.disabled=true);
   scrap.classList.add('placed');
   groups.classList.remove('recount');
   feedback.textContent='The scrap fits.';
   if(!motion.matches){
    paper.animate([
     {transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) rotate(-9deg)'},
     {transform:'translate(0,0)'}
    ],{duration:290,easing:'cubic-bezier(.25,.75,.25,1)'});
   }
   timer=setTimeout(()=>{
    if(step===0){
     step++;feedback.textContent='Match one more scrap.';layOut(true);return;
    }
    at('.book-instruction').textContent='The lamp still burned. A silver line carried its light down into a black root.';
    groups.hidden=true;
    slot.classList.add('torn-page');
    paper.remove();
    feedback.textContent=xp?'+'+xp+' XP':'';
    scraps.replaceChildren();
    scraps.className='book-end';
    for(const [label,action] of [['Got it',close],['Read the torn page',()=>{close();showLore();}]]){
     const button=document.createElement('button');
     button.type='button';button.textContent=label;button.onclick=action;scraps.append(button);
    }
    scraps.firstElementChild.focus({preventScroll:true});
   },motion.matches?120:370);
  }
  if(firstScrapPlaced)feedback.textContent='Match one more scrap.';
  layOut();
 }

 function chained(){
  prepareChained();
  open('Chained book',
   '<div class="book-stage chained-stage"><div class="chained-desk"></div>'+
   '<img class="chained-spread" src="'+chainedArt+'" alt="">'+
   '<img class="chained-cover" src="'+coverArt+'" alt=""></div>'+
   '<div class="book-seals" aria-label="0 of 5 seals open"></div>'+
   '<p class="book-feedback" role="status">Break five seals.</p>'+
   '<form id="curse-form"><label id="curse-question" for="curse-answer"></label>'+
   '<input id="curse-answer" inputmode="numeric" autocomplete="off" type="text" maxlength="2">'+
   '<button type="submit">Read the next line</button></form>');
  const scene=at('.chained-stage'),form=at('#curse-form'),field=at('#curse-answer'),feedback=at('.book-feedback'),row=at('.book-seals');
  for(let i=0;i<5;i++)row.append(document.createElement('i'));
  let a,b;
  function nextSeal(){
   a=3+Math.floor(Math.random()*7);b=3+Math.floor(Math.random()*7);
   at('#curse-question').textContent=a+' × '+b+' =';
   field.value='';
  }
  form.onsubmit=event=>{
   event.preventDefault();
   if(shutting||!/^\d+$/.test(field.value.trim()))return;
   if(Number(field.value)!==a*b){
    feedback.textContent='This seal holds. '+a+' × '+b+' = '+a*b+'.';
    nextSeal();field.focus();return;
   }
   seals++;
   row.children[seals-1].classList.add('broken');
   row.setAttribute('aria-label',seals+' of 5 seals open');
   if(seals<5){
    feedback.textContent=['','A page turns behind you.','Something moves by the shelves.','It is closer.','One seal left.'][seals];
    nextSeal();field.focus();return;
   }

   shutting=true;form.inert=true;form.classList.add('spent');at('.book-close').disabled=true;
   at('#book-title').focus({preventScroll:true});
   if(!motion.matches)scene.classList.add('shutting');
   timer=setTimeout(()=>{
    scene.classList.add('closed');
    feedback.textContent='The book slams shut.';
    coverSound();
    timer=setTimeout(()=>{
     close();onChainedComplete();
    },900);
   },motion.matches?0:380);
  };
  nextSeal();
 }

 return {chronicle,chained,prepareChained,get active(){return panel.open;},get seals(){return seals;}};
}

root.WillowmereLibraryBooks={create};
})(window);
