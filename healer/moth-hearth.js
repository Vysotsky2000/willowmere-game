/* Cured Moth at Alden's hearth. A visit and a hunt live only for this opening. */
(() => {
  'use strict';
  const gifts=['mothHearthBell','mothMoonButton','mothHearthDrawing'];
  const symbols={
    scratch:'<path d="M6 19c-2-3-3-7-1-8s3 4 4 4V6q0-3 2-2l1 8 1-9q2-2 3 1v8l2-7q2-1 2 2l-1 8c0 5-4 7-8 7z"/>',
    thread:'<path d="M2 17c6 8 11-16 17-12 5 4-6 12-10 9-3-2 1-8 5-7 6 1 3 12 9 11"/>',
    quiet:'<path d="M20 14A9 9 0 0 1 9 3a9 9 0 1 0 11 11Z"/><path d="m17 3 .6 2.4L20 6l-2.4.6L17 9l-.6-2.4L14 6l2.4-.6Z"/>',
    fish:'<path d="M2 12q8-10 15-1l5-4-1 10-4-4q-7 9-15-1z"/><circle cx="7.5" cy="11.5" r=".8"/>'
  };
  const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.4">'+symbols[id]+'</svg>';
  const scratchPoints=[[18,25],[50,22],[82,26],[14,45],[86,47],
    [13,65],[87,67],[19,87],[50,91],[82,86]];
  const scratchNumbers={
    3:[[12,18,24,33,39,45,48,54],[13,17,25,32,38,44,47,55]],
    4:[[12,20,28,32,36,44,48,56],[13,19,27,34,37,43,47,55]]
  };
  function shuffled(items){
    const deck=[...items];
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  // Also catch a number crossed between two sparsely sampled touch events.
  function crossing(x1,y1,x2,y2,box){
    const cx=box.left+box.width/2,cy=box.top+box.height/2,dx=x2-x1,dy=y2-y1;
    const length=dx*dx+dy*dy;
    const t=length?Math.max(0,Math.min(1,((cx-x1)*dx+(cy-y1)*dy)/length)):0;
    return Math.hypot(x1+dx*t-cx,y1+dy*t-cy)<=box.width/2?t:null;
  }
  let active=false,previousTable=4;

  function open({read,save,onLeave}) {
    if(active||!read().story?.healerCatFreed)return;
    active=true;
    const inv=window.WillowmereInventory, fish=window.WillowmereFishing;
    const salvage=window.WillowmereMothSalvage, badges=window.WillowmereBadgeProgress;
    const paint=window.WillowmereHearthArt, score=window.WillowmereBattleMusic;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dialog=document.createElement('dialog');
    dialog.id='moth-hearth';dialog.setAttribute('aria-labelledby','mh-title');
    dialog.innerHTML=`<div class="mh-room">
      <div class="mh-stage">
        <div class="mh-paint"></div><div class="mh-embers"></div>
        <canvas class="mh-cat" aria-hidden="true"></canvas>
        <button class="mh-touch" type="button" aria-label="Touch Moth"></button>
        <header class="mh-head"><div><small>Healer’s Cottage</small><h1 id="mh-title">Moth</h1></div>
          <div class="mh-tools"><button type="button" data-action="sound"></button><button data-action="leave" type="button" aria-label="Return to the cottage">×</button></div>
        </header>

      </div>
      <div class="mh-panel"><div class="mh-caption"><p class="mh-bubble" aria-live="polite" aria-atomic="true"></p></div>
        <div class="mh-awards" role="status"></div>
        <div class="mh-actions"></div><div class="mh-foot"></div>
      </div>
    </div>`;
    const $=s=>dialog.querySelector(s), stage=$('.mh-stage'), cat=$('.mh-cat'), touch=$('.mh-touch');
    const title=$('#mh-title'),bubble=$('.mh-bubble');
    const actions=$('.mh-actions'),foot=$('.mh-foot'),awards=$('.mh-awards');
    document.body.append(dialog);dialog.showModal();
    const art=paint.mount(stage,cat,reduced);
    let asleep=!!(read().inventory?.mothHearthDrawing||read().story.mothKeepsakesReturned)&&Math.random()<.5;
    let pose=asleep?'sleep':'sit',busy=false,hunt=null,pet=null,drag=null,run=0,timers=[];
    let visibleGift=null;
    function later(fn,ms){
      const token=run;
      timers.push(setTimeout(()=>{if(token===run&&dialog.open)fn();},reduced?Math.min(ms,180):ms));
    }
    function clearBeats(){run++;timers.forEach(clearTimeout);timers=[];}
    function say(text){bubble.textContent=text;}
    function act(p,m=''){pose=p;art.act(p,m);touch.setAttribute('aria-label',p==='sleep'?'Touch Moth’s ear':'Touch Moth');}
    function button(parent,id,label,{glyph='',note='',disabled=false}={}){
      const b=document.createElement('button');b.type='button';b.dataset.action=id;b.disabled=disabled;
      if(glyph)b.innerHTML=icon(glyph);
      const span=document.createElement('span');span.textContent=label;
      if(note){const small=document.createElement('small');small.textContent=note;span.append(small);}
      b.append(span);parent.append(b);return b;
    }
    function setSoundLabel(){const b=$('[data-action="sound"]'),enabled=!!score?.status().enabled;
      b.textContent=enabled?'Sound on':'Sound off';b.setAttribute('aria-pressed',String(enabled));}
    function resetAwards(){visibleGift=null;awards.replaceChildren();}
    function commit(change){
      const next=structuredClone(read());
      if(!next.story.healerCatFreed||!change(next))return false;
      if(save(next))return true;
      say('Your pack couldn’t be saved. Try again.');return false;
    }
    function home(){
      closeHunt();closePet();busy=false;
      title.textContent='Moth';touch.hidden=false;
      actions.replaceChildren();foot.replaceChildren();
      button(actions,'scratch','Pet Moth',{glyph:'scratch'});
      button(actions,'thread','Play with thread',{glyph:'thread'});
      button(actions,'quiet','Sit beside him',{glyph:'quiet'});
      const s=read(),count=fish.count(s);
      button(actions,'fish',s.story.mothFishGift?'He’s had his fish':'Offer 1 river perch',
        {glyph:'fish',note:s.story.mothFishGift?'A clean plate':count?count+' in your pack':'Catch one at the river',disabled:!fish.canGift(s)});
      if(salvage.stage(s.story)!=='done')button(foot,'collar','Look at his collar');
    }
    function earn(id,badge=false){
      const s=read(),wasNew=!s.inventory?.[id],win=badge&&!s.story.mothThreadHuntWon;
      if(s.testKit||(!wasNew&&!win))return null;
      const ok=commit(next=>{
        if(win){next.story.mothThreadHuntWon=true;badges.story(next,'thread-hunter');}
        (next.inventory||={})[id]=true;return true;
      });
      return ok?{id,wasNew,win}:{failed:true};
    }
    function reveal(result){
      if(!result)return;
      if(result.failed){say('Your pack couldn’t be saved. Try again.');return;}
      const {id,wasNew,win}=result;
      if(wasNew){
        visibleGift=id;const item=inv.KEEPSAKES[id];art.gift(gifts.indexOf(id));
        const card=button(awards,'inspect',item.name,{note:'Keepsake found'});
        const img=new Image();img.alt='';img.src=item.picture;card.prepend(img);
        card.setAttribute('aria-label','Keepsake found. Inspect '+item.name);
      }
      if(win){const label=document.createElement('strong');label.className='mh-badge';
        label.textContent='✦  Badge earned · Thread Hunter';awards.append(label);}
    }
    function inspect(){
      const item=inv.KEEPSAKES[visibleGift];if(!item)return;
      const box=document.createElement('dialog');box.className='mh-find-dialog';
      const img=new Image();img.src=item.picture;img.alt=item.name;
      const label=document.createElement('small');label.textContent='Pack / Finds';
      const name=document.createElement('h2');name.textContent=item.name;
      const p=document.createElement('p');p.textContent=item.detail;
      const b=button(box,'back','Back to Moth');box.prepend(img,label,name,p);dialog.append(box);
      b.onclick=e=>{e.stopPropagation();box.close();};box.onclose=()=>box.remove();
      box.showModal();b.focus();
    }
    function react(id){
      clearBeats();resetAwards();busy=true;say('');
      if(id==='ear'&&asleep){
        act('sleep','ear');later(()=>{say('…mrr.');busy=false;},520);return;
      }
      if(id==='fish'){
        if(!commit(s=>fish.giveFish(s))){busy=false;home();return;}
        home();busy=true;asleep=false;act('track');paint.sound('paw');
        later(()=>act('land'),350);
        later(()=>{act('chin');paint.sound('purr');say('Mrrrp.');busy=false;},790);
        const label=document.createElement('small');label.textContent='Given · 1 river perch';awards.append(label);return;
      }
      if(id==='quiet'){
        asleep=true;act('stretch');paint.sound('paw');
        if(!read().inventory?.mothHearthDrawing&&!read().testKit){
          later(()=>act('track','dig'),440);
          later(()=>paint.sound('paw'),1150);later(()=>paint.sound('paw'),1470);
          later(()=>{act('sleep');paint.sound('purr');say('It was warm under there.');reveal(earn(gifts[2]));busy=false;},2520);return;
        }
        later(()=>act('land'),620);
        later(()=>{act('sleep');paint.sound('purr');},950);
        later(()=>{say('Stay a little.');reveal(earn(gifts[2]));busy=false;},1470);return;
      }
    }
    function closePet(){
      if(!pet)return;
      clearTimeout(pet.settle);
      pet.pad.remove();pet=null;drag=null;
      dialog.classList.remove('mh-petting');
    }
    function startPet(){
      clearBeats();resetAwards();asleep=false;touch.hidden=true;
      dialog.classList.add('mh-petting');
      title.textContent='Pet Moth';act('chin','settle');
      const table=previousTable=previousTable===3?4:3;
      const [good,other]=scratchNumbers[table];
      const values=shuffled([...shuffled(good).slice(0,5),...shuffled(other).slice(0,5)]);
      const pad=document.createElement('div');pad.className='mh-scratch-field';
      pad.setAttribute('role','group');pad.setAttribute('aria-label','Scratch spots: multiples of '+table);
      pad.innerHTML='<svg class="mh-scratch-trail" aria-hidden="true"><line /></svg><span class="mh-scratch-mood" aria-hidden="true"></span>';
      const trail=pad.querySelector('line'),mood=pad.querySelector('.mh-scratch-mood');
      const spots=values.map((value,i)=>{
        const b=button(pad,'pet-number',String(value));
        b.className='mh-scratch-spot';b.dataset.value=value;
        b.style.left=scratchPoints[i][0]+'%';b.style.top=scratchPoints[i][1]+'%';
        return b;
      });
      stage.append(pad);
      pet={table,done:0,pad,spots,mood,used:new Set(),phase:'rub',settle:null,lastSound:-Infinity};
      say('Scratch back and forth over multiples of '+table+'.');
      actions.replaceChildren();foot.replaceChildren();
      const count=document.createElement('p');count.className='mh-scratch-count';
      count.setAttribute('role','status');
      pet.count=count;actions.append(count);petCount();
      button(foot,'back','Back to Moth');
      spots[0].focus({preventScroll:true});
      const stop=e=>{
        if(e.pointerId!==drag?.id)return;
        drag=null;pad.classList.remove('mh-scratch-drag');trail.removeAttribute('x1');
      };
      const sweep=e=>{
        const current=drag;
        if(!current||current.id!==e.pointerId||pet?.phase!=='rub')return;
        const x=e.clientX,y=e.clientY;
        const hits=[];
        let at=null;
        for(const [b,box] of current.boxes){
          if(crossing(x,y,x,y,box)!==null)at=b;
          const time=crossing(current.x,current.y,x,y,box);
          if(time!==null&&current.at!==b)hits.push([time,b]);
        }
        const {left,top}=current.bounds;
        for(const [name,value] of Object.entries({x1:current.x-left,y1:current.y-top,x2:x-left,y2:y-top})){
          trail.setAttribute(name,value);
        }
        current.x=x;current.y=y;current.at=at;
        for(const [,b] of hits.sort((a,b)=>a[0]-b[0]))touchNumber(b);
      };
      pad.addEventListener('pointerdown',e=>{
        if(pet?.phase!=='rub'||drag||e.button!==0||!e.isPrimary)return;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:null,bounds:pad.getBoundingClientRect(),
          boxes:spots.map(b=>[b,b.getBoundingClientRect()])};
        pad.setPointerCapture?.(e.pointerId);pad.classList.add('mh-scratch-drag');sweep(e);
      });
      pad.addEventListener('pointermove',sweep);
      pad.addEventListener('lostpointercapture',stop);
      pad.addEventListener('pointerup',stop);
      pad.addEventListener('pointercancel',stop);
    }
    function petCount(){pet.count.textContent=pet.done+' / 5 good scratches';}
    function touchNumber(b){
      if(pet?.phase!=='rub'||pet.used.has(b))return;
      const visit=pet,good=Number(b.dataset.value)%pet.table===0;
      clearTimeout(pet.settle);
      for(const spot of pet.spots)if(spot.dataset.reaction==='wince')delete spot.dataset.reaction;
      pet.pad.dataset.reaction=good?'purr':'wince';
      pet.mood.textContent=good?'Purrr…':'Mrr!';
      if(!good){
        b.dataset.reaction='wince';act('track','wince');
        say(b.dataset.value+' isn’t a multiple of '+pet.table+'.');
        if(performance.now()-pet.lastSound>400){paint.sound('paw');pet.lastSound=performance.now();}
        pet.settle=setTimeout(()=>{
          if(pet!==visit)return;
          delete b.dataset.reaction;delete pet.pad.dataset.reaction;pet.mood.textContent='';
          act('chin');say('Scratch over multiples of '+pet.table+'.');
        },800);
        return;
      }
      pet.used.add(b);b.dataset.reaction='purr';b.setAttribute('aria-disabled','true');pet.done++;
      act('chin','rub');petCount();say('Nice! Keep scratching multiples of '+pet.table+'.');
      if(pet.done<5){
        if(performance.now()-pet.lastSound>600){paint.sound('purr');pet.lastSound=performance.now();}
        return;
      }
      pet.phase='done';drag=null;pet.pad.classList.remove('mh-scratch-drag');
      paint.sound('purr');say('Purrrr.');
      // The final scratch earns the bell; only its reveal waits for the purr.
      const reward=earn(gifts[0]);
      later(()=>{home();asleep=true;act('sleep');say('Moth purrs and curls up.');reveal(reward);actions.querySelector('[data-action="scratch"]').focus({preventScroll:true});},760);
    }
    function collar(){
      resetAwards();actions.replaceChildren();foot.replaceChildren();act('sit');touch.hidden=true;
      const state=salvage.stage(read().story);
      if(state==='offer'){say('My bell used to hang here.');button(actions,'accept','Look for the ribbon and bell');}
      else if(state==='collect'){const missing=salvage.missing(read().story);
        say(missing.length===2?'Try the journal and the medicine chest.':missing[0].name+' '+missing[0].clue+'.');}
      else if(state==='ready'){say('That’s my bell.');button(actions,'return','Give back his ribbon and bell');}
      button(foot,'back','Back to Moth');
    }
    function closeHunt(){
      if(!hunt)return;
      art.setHunt(null);hunt.close();hunt=null;
      dialog.classList.remove('mh-playing');
    }
    function startHunt(){
      clearBeats();resetAwards();asleep=false;touch.hidden=true;
      say('');title.textContent='Thread Hunt';
      actions.replaceChildren();foot.replaceChildren();button(foot,'back','Put down the thread');
      dialog.classList.add('mh-playing');
      hunt=window.WillowmereThreadHunt.start({
        stage,cat,reduced,sound:paint.sound,
        onWin:()=>earn(gifts[1],true),
        onFinish(reward){home();act('bat');paint.sound('purr');say('Caught it.');reveal(reward);}
      });
      art.setHunt(hunt);
    }
    function leave(){
      clearBeats();closeHunt();closePet();art.close();dialog.close();dialog.remove();active=false;onLeave();
    }
    dialog.addEventListener('cancel',e=>{if(e.target===dialog){e.preventDefault();leave();}});
    dialog.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      const id=b.dataset.action;
      if(id==='leave'){leave();return;}
      if(id==='sound'){score?.setEnabled(!score.status().enabled);setSoundLabel();return;}
      if(id==='back'){clearBeats();resetAwards();act('sit','settle');asleep=false;home();say('Mrrp.');return;}
      if(id==='inspect'){inspect();return;}
      if(busy)return;
      if(b===touch){if(asleep)react('ear');else startPet();return;}
      if(id==='scratch'){startPet();return;}
      if(id==='pet-number'){if(e.detail===0)touchNumber(b);return;}
      if(id==='collar'){collar();return;}
      if(id==='accept'){if(commit(s=>salvage.accept(s.story)))collar();return;}
      if(id==='return'){
        if(commit(s=>salvage.turnIn(s))){home();say('My old bell.');awards.textContent='Ribbon and bell returned · +'+salvage.rewardXP+' XP';}
        return;
      }
      if(id==='thread'){startHunt();return;}
      if(['quiet','fish'].includes(id))react(id);
    });
    setSoundLabel();home();act(pose);say(asleep?'Zzz…':'Mrrp.');touch.focus({preventScroll:true});
  }
  window.WillowmereMothHearth={open};
})();
