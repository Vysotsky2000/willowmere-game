/* Cured Moth at Alden's hearth. A visit and a hunt live only for this opening. */
(() => {
  'use strict';
  const gifts=['mothHearthBell','mothMoonButton','mothHearthDrawing'];
  const hidingPlaces=['Wicker basket','Stool legs','Sewing basket'];
  const paths=[
    {steps:[4,8,12],choices:[16,14,20],answer:16},
    {steps:[15,12,9],choices:[3,12,6],answer:6},
    {steps:[3,6,12],choices:[18,24,15],answer:24}
  ];
  const paw='<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor"><ellipse cx="6" cy="13" rx="3" ry="4" transform="rotate(-22 6 13)"/><ellipse cx="12" cy="7" rx="3" ry="4.5"/><ellipse cx="20" cy="7" rx="3" ry="4.5"/><ellipse cx="26" cy="13" rx="3" ry="4" transform="rotate(22 26 13)"/><path d="M6 24q0-4 6-10 4-4 8 0t6 10q0 5-6 3-4-2-8 0-6 2-6-3"/></g></svg>';
  const symbols={
    scratch:'<path d="M6 19c-2-3-3-7-1-8s3 4 4 4V6q0-3 2-2l1 8 1-9q2-2 3 1v8l2-7q2-1 2 2l-1 8c0 5-4 7-8 7z"/>',
    thread:'<path d="M2 17c6 8 11-16 17-12 5 4-6 12-10 9-3-2 1-8 5-7 6 1 3 12 9 11"/>',
    quiet:'<path d="M20 14A9 9 0 0 1 9 3a9 9 0 1 0 11 11Z"/><path d="m17 3 .6 2.4L20 6l-2.4.6L17 9l-.6-2.4L14 6l2.4-.6Z"/>',
    fish:'<path d="M2 12q8-10 15-1l5-4-1 10-4-4q-7 9-15-1z"/><circle cx="7.5" cy="11.5" r=".8"/>'
  };
  const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.4">'+symbols[id]+'</svg>';
  let active=false;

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
        <div class="mh-targets" hidden></div>
      </div>
      <div class="mh-panel"><div class="mh-caption"><p class="mh-bubble" aria-live="polite" aria-atomic="true"></p></div>
        <div class="mh-trail" hidden></div><div class="mh-awards" role="status"></div>
        <div class="mh-actions"></div><div class="mh-foot"></div>
      </div>
    </div>`;
    const $=s=>dialog.querySelector(s), stage=$('.mh-stage'), cat=$('.mh-cat'), touch=$('.mh-touch');
    const title=$('#mh-title'),bubble=$('.mh-bubble'),targets=$('.mh-targets'),trail=$('.mh-trail');
    const actions=$('.mh-actions'),foot=$('.mh-foot'),awards=$('.mh-awards');
    document.body.append(dialog);dialog.showModal();
    const art=paint.mount(stage,cat,targets,reduced);
    let asleep=!!(read().inventory?.mothHearthDrawing||read().story.mothKeepsakesReturned)&&Math.random()<.5;
    let pose=asleep?'sleep':'sit',mode='visit',busy=false,round=0,scratches=0,run=0,timers=[];
    let visibleGift=null;
    function later(fn,ms){
      const token=run;
      timers.push(setTimeout(()=>{if(token===run&&dialog.open)fn();},reduced?Math.min(ms,180):ms));
    }
    function clearBeats(){run++;timers.forEach(clearTimeout);timers=[];}
    function say(text){bubble.textContent=text;}
    function act(p,m='',place){pose=p;art.act(p,m,place);touch.setAttribute('aria-label',p==='sleep'?'Touch Moth’s ear':'Touch Moth');}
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
      mode='visit';busy=false;round=0;
      title.textContent='Moth';targets.hidden=true;trail.hidden=true;touch.hidden=false;
      actions.replaceChildren();foot.replaceChildren();
      button(actions,'scratch','Scratch his chin',{glyph:'scratch'});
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
      asleep=false;scratches++;act('chin');paint.sound('purr');
      later(()=>{say(scratches%2?'A little to the left.':'There.');},410);
      later(()=>{act('bat');paint.sound('paw');},850);
      later(()=>{reveal(earn(gifts[0]));busy=false;},1160);
    }
    function collar(){
      mode='collar';resetAwards();actions.replaceChildren();foot.replaceChildren();act('sit');touch.hidden=true;
      const state=salvage.stage(read().story);
      if(state==='offer'){say('My bell used to hang here.');button(actions,'accept','Look for the ribbon and bell');}
      else if(state==='collect'){const missing=salvage.missing(read().story);
        say(missing.length===2?'Try the journal and the medicine chest.':missing[0].name+' '+missing[0].clue+'.');}
      else if(state==='ready'){say('That’s my bell.');button(actions,'return','Give back his ribbon and bell');}
      button(foot,'back','Back to Moth');
    }
    function showRound(){
      clearBeats();busy=true;mode='hunt';touch.hidden=true;title.textContent='Thread Hunt';
      actions.replaceChildren();foot.replaceChildren();button(foot,'back','Put down the thread');
      targets.replaceChildren();targets.hidden=false;trail.hidden=false;trail.replaceChildren();
      const path=paths[round];
      const name=document.createElement('small');name.textContent='Trail '+(round+1)+' of '+paths.length;trail.append(name);
      const prints=document.createElement('div');prints.className='mh-prints';prints.setAttribute('aria-label','Pattern '+path.steps.join(', '));trail.append(prints);
      for(const [i,n] of [...path.steps,'?'].entries()){
        const step=document.createElement('span');step.innerHTML=paw;step.append(String(n));step.style.setProperty('--hop',i);prints.append(step);
      }
      path.choices.forEach((n,i)=>{
        const b=button(targets,'pick',String(n));b.dataset.place=i;
        b.setAttribute('aria-label',hidingPlaces[i]+', '+n);
      });
      say('Where will the thread come out?');act('bat','hunt',paint.places[(round+1)%3]);paint.sound('thread');
      later(()=>{busy=false;},760);
    }
    function pick(i){
      const path=paths[round];if(mode!=='hunt'||busy||!path)return;
      clearBeats();busy=true;say('');
      const correct=path.choices[i]===path.answer;
      if(!correct){
        act('sit','look');later(()=>{say('Look at the pawprints again.');busy=false;},390);return;
      }
      const reward=round===paths.length-1?earn(gifts[1],true):null;
      targets.hidden=true;act('track','pounce',paint.places[i]);paint.sound('thread');
      later(()=>paint.sound('paw'),635);
      later(()=>{
        if(++round<paths.length){showRound();return;}
        act('bat','settle');paint.sound('purr');
        later(()=>{home();act('bat');say('Caught it.');reveal(reward);},440);
      },1250);
    }
    function leave(){
      clearBeats();art.close();dialog.close();dialog.remove();active=false;onLeave();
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
      if(b===touch){react(asleep?'ear':'scratch');return;}
      if(id==='pick'){pick(+b.dataset.place);return;}
      if(id==='collar'){collar();return;}
      if(id==='accept'){if(commit(s=>salvage.accept(s.story)))collar();return;}
      if(id==='return'){
        if(commit(s=>salvage.turnIn(s))){home();say('My old bell.');awards.textContent='Ribbon and bell returned · +'+salvage.rewardXP+' XP';}
        return;
      }
      if(id==='thread'){resetAwards();asleep=false;round=0;showRound();return;}
      if(['scratch','quiet','fish'].includes(id))react(id);
    });
    setSoundLabel();home();act(pose);say(asleep?'Zzz…':'Mrrp.');touch.focus({preventScroll:true});
  }
  window.WillowmereMothHearth={open};
})();
