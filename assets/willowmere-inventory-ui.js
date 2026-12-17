/* Shared inventory and hero cabinet. Read the current slot on each interaction.
 * Browsing is read-only; explicit equipment, pin and acknowledgement actions save.
 */
(function(){
  'use strict';
  const I=window.WillowmereInventory,profiles=window.WillowmereProfiles;
  if(!I||!profiles||!document.body)return;
  const hostButton=document.querySelector('[data-wmi-open]');
  const anchor=document.querySelector('#character')||document.querySelector('#trade')||document.querySelector('.top-actions [data-action="sheet"]');
  const workshop = document.querySelector('#brew-potion');
  if ((!hostButton && !anchor && !workshop) || (workshop && new URLSearchParams(location.search).get('replay')==='1')) return;
  let tab='hero',previousFocus=null,notice='',faceIndex=0,previewFrame=0,previewRaf=0,lastPreviewPaint=0;
  let cabinet, loading, openKey='', afterClose=null, selected=null, returnScroll=0, returnFocus=null;
  let dressingRoom, dressingLoad, dressingRetry='', dressingFrom='hero';
  const dressingButton='<button type="button" data-wmi-tab="dressing">Dressing Room</button>';
  const inVillage=!!document.querySelector('#village-map');
  let cabinetAttempt=0;
  async function loadCabinet(){
    // A failed import stays failed at the same URL for this page session.
    const extra=cabinetAttempt ? 'pack-retry='+Date.now()+'-'+cabinetAttempt : '';
    const load=url=>import(url+(extra?(url.includes('?')?'&':'?')+extra:''));
    try{
      const [view]=await Promise.all([load('./collection-view.mjs?v=alchemy-rank1'),
        window.WillowmereAlchemy || load('./alchemy.js?v=venom-treatment1'),
        window.WillowmereClarity || load('./clarity-potion.js'),
        window.WillowmereLetters || load('../village-2d/letters.js'),
        window.WillowmereBadgeProgress || load('../badges/progress.js?v=trail-rider1')]);
      cabinet=view;
    }catch(error){cabinetAttempt++;loading=null;throw error;}
  }
  async function showCabinet(retry=false){
    if(!cabinet){
      if(retry)veil.querySelector('.wmi-close').focus({preventScroll:true});
      content.textContent='Opening your collection…';
      try{await (loading||=loadCabinet());}
      catch{
        if(!veil.hidden){
          content.innerHTML='<p role="status">Your collection could not load.</p><button class="wc-back" type="button" data-wmi-action="retry-pack">Try again</button>';
          if(retry)content.querySelector('button').focus({preventScroll:true});
        }
        return;
      }
    }
    if(!veil.hidden)navigate(tab);
  }
  const faces=[{id:'down',label:'Front'},{id:'right',label:'Right'},{id:'up',label:'Back'},{id:'left',label:'Left'}];
  let fallback;
  function previewFallback(){
    if(!fallback){fallback=new Image();fallback.decoding='async';fallback.src='/assets/hero-walk-painterly-v1.webp';}
    return fallback;
  }
  if(!inVillage&&!document.currentScript?.hasAttribute('data-defer-pack-preview'))previewFallback();
  const button=hostButton||document.createElement('button');button.type='button';button.className='wmi-open';button.textContent='Pack';button.setAttribute('aria-label','Open hero collection and equipment');
  if(!hostButton)(anchor || document.querySelector('#leave')).after(button);
  const veil=document.createElement('div');veil.className='wmi-veil';veil.hidden=true;
  veil.innerHTML='<section class="wmi-panel" role="dialog" aria-modal="true" aria-label="Hero collection and equipment"><header class="wmi-header"><div><small>WILLOWMERE</small><h2>Hero collection</h2></div><button class="wmi-close" type="button" data-wmi-action="close" aria-label="Close inventory">✕</button></header><p class="wmi-summary" id="wmi-summary"></p><nav class="wmi-tabs" aria-label="Inventory sections"><button type="button" data-wmi-tab="hero">Hero</button><button type="button" data-wmi-tab="bag">Gear</button><button type="button" data-wmi-tab="potions">Potions</button><button type="button" data-wmi-tab="keepsakes">Finds</button><button type="button" data-wmi-tab="badges">Badges</button></nav><div class="wmi-scroll" id="wmi-content"></div><p class="wmi-notice" role="status" aria-live="polite" id="wmi-notice"></p></section>';
  document.body.append(veil);
  const content=veil.querySelector('#wmi-content'),summary=veil.querySelector('#wmi-summary'),noticeElement=veil.querySelector('#wmi-notice');
  function read(){try{return JSON.parse(localStorage.getItem(profiles.saveKey())||'{}')||{};}catch(e){return {};}}
  function esc(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function isFighting(){const battle=document.querySelector('#battle');return !!document.querySelector('#ac-combat') || !!(battle&&!battle.classList.contains('hidden'));}
  function write(s){
    try{localStorage.setItem(profiles.saveKey(),JSON.stringify(s));}catch(e){notice='Could not save this change on this device.';return false;}
    // Combat keeps the same save in memory; avoid its next victory overwriting equipment.
    if(window.MQ){window.MQ.s=s;if(typeof window.MQ.hud==='function')window.MQ.hud();}
    if(window.WillowmereAppearance&&typeof window.WillowmereAppearance.invalidate==='function')window.WillowmereAppearance.invalidate();
    window.dispatchEvent(new Event('willowmere:inventory-change'));
    return true;
  }
  function canUseAntidoteHere(key){
    const combat=window.MQ;
    return !isFighting() || (combat?.KEY===key && combat.battle?.poisonEligible && !combat.battleDone && combat.s.hp>0);
  }
  function drinkAntidote(key){
    const A=window.WillowmereAlchemy;
    return A.transaction(key,()=>{
      if(key!==profiles.saveKey() || !canUseAntidoteHere(key))return false;
      const s=read();
      if(!A.drink(s,'antidote'))return false;
      try{localStorage.setItem(key,JSON.stringify(s));}
      catch{notice='Could not save this change on this device.';return false;}
      // Combat owns its live HP and round. Synchronize just the cure and dose.
      const combat=window.MQ;
      if(combat?.KEY===key){
        delete combat.s.poisonTurns;
        const alchemy=combat.s.alchemy ||= {};
        (alchemy.bottles ||= {}).antidote=A.count(s,'antidote');
        combat.battleHearts?.();
      }
      window.dispatchEvent(new Event('willowmere:inventory-change'));
      return true;
    });
  }
  function saveDisplayChoice(seen){
    const key=profiles.saveKey(),stored=profiles.readSlot(profiles.activeSlot());
    if(!stored){notice='Choose a saved hero first.';return false;}
    const P=window.WillowmereBadgeProgress;
    // Combat can hold a newer roll or HP value in memory. Patch only the display fields.
    const live=window.MQ?.KEY===key ? window.MQ.s : null;
    const sample=live ? JSON.parse(JSON.stringify(live)) : {...stored};
    const changed=seen ? selected.kind==='badge'&&P.describe(sample).pending.includes(selected.id)&&P.reveal(sample,selected.id) :
      cabinet.togglePin(sample,selected.kind,selected.id,I,window.WillowmereLetters,P);
    if(!changed)return false;
    const fields=selected.kind==='badge'?['badgeBook','millGatekeeperBadge','westTrailRiderBadge']:['collectionPins'];
    const patch=Object.fromEntries(fields.filter(field=>Object.hasOwn(sample,field)).map(field=>[field,sample[field]]));
    try{localStorage.setItem(key,JSON.stringify({...stored,...patch}));}
    catch{notice='Could not save this change on this device.';return false;}
    if(live)Object.assign(live,patch);
    window.dispatchEvent(new Event('willowmere:inventory-change'));
    return true;
  }
  function nameFor(s){let n='';try{n=profiles.displayName(profiles.activeSlot());}catch(e){}return n||s.className||'Adventurer';}
  function slotRow(s,slot){
    const id=I.wornId(s,slot.id),item=id&&I.itemById(id),equipped=item?esc(item.name):'Nothing equipped';
    const empty=slot.id!=='weapon'&&slot.id!=='torso'&&id;
    return '<article class="wmi-slot"><span class="wmi-symbol" aria-hidden="true">'+slot.symbol+'</span><div><small>'+esc(slot.name)+'</small><strong>'+equipped+'</strong></div>'+(empty?'<button type="button" data-wmi-unequip="'+esc(slot.id)+'">Remove</button>':'')+'</article>';
  }
  function gearRow(item,s,c){
    const badge=item.equipped?(item.slot==='shield'?'<button type="button" data-wmi-unequip="shield">Remove</button>':''):
      '<button type="button" data-wmi-equip="'+esc(item.id)+'">Equip</button>';
    return '<article class="wmi-item wc-gear-row">'+cabinet.tile(item,c.shelf)+badge+(item.slot==='shield'?'<small class="wmi-tradeoff">'+esc(item.detail)+'</small>':'')+'</article>';
  }
  function portrait(s){
    const weapon=I.itemById(I.wornId(s,'weapon'))?.name||'Wooden sword';
    const armour=I.itemById(I.wornId(s,'torso'))?.name||'Travel clothes';
    return '<canvas id="wmi-hero-canvas" role="img" aria-label="Adventurer wearing '+esc(armour)+' and carrying '+esc(weapon)+'" width="180" height="180">Your adventurer.</canvas>';
  }
  function previewMarkup(s){
    const weapon=I.itemById(I.wornId(s,'weapon'))?.name||'Wooden sword';
    const armour=I.itemById(I.wornId(s,'torso'))?.name||'Travel clothes';
    const direction=faces[faceIndex].label;
    return '<section class="wmi-preview" aria-label="Your character wearing the equipped gear">'+
      '<div class="wmi-preview-scene">'+portrait(s)+'</div>'+
      '<div class="wmi-preview-bar"><button type="button" data-wmi-turn="-1" aria-label="Turn hero left">↶</button><span>VIEW · <strong>'+direction+'</strong></span><button type="button" data-wmi-turn="1" aria-label="Turn hero right">↷</button></div>'+
      '<p class="wmi-preview-caption">'+esc(weapon)+' · '+esc(armour)+'</p></section>';
  }
  function paintPreview(){
    if(veil.hidden||selected||(tab!=='equipped'&&tab!=='hero'))return;
    const canvas=content.querySelector('#wmi-hero-canvas'),appearance=window.WillowmereAppearance;
    if(!canvas)return;
    const w=Math.max(1,Math.round(canvas.clientWidth||360)),h=Math.max(1,Math.round(canvas.clientHeight||250));
    const ratio=Math.min(2,window.devicePixelRatio||1),pixelW=Math.round(w*ratio),pixelH=Math.round(h*ratio);
    if(canvas.width!==pixelW||canvas.height!==pixelH){canvas.width=pixelW;canvas.height=pixelH;}
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const face=faces[faceIndex].id,row=face==='down'?0:face==='up'?2:1;
    const backup=previewFallback();
    if(!appearance){if(backup.naturalWidth)ctx.drawImage(backup,0,0,backup.naturalWidth/4,backup.naturalHeight/3,(w-h)/2,0,h,h);return;}
    appearance.draw(ctx,{x:w/2,y:h-9,face,row,frame:previewFrame,height:Math.min(220,h-17),fallback:backup,shadow:true});
  }
  function animatePreview(time){
    if(veil.hidden||selected||(tab!=='equipped'&&tab!=='hero')){previewRaf=0;return;}
    if(time-lastPreviewPaint>=90){
      lastPreviewPaint=time;
      // A slow shift of weight gives life without playing the running animation.
      previewFrame=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?1:(Math.floor(time/1600)%2?1:0);
      paintPreview();
    }
    previewRaf=requestAnimationFrame(animatePreview);
  }
  function entries(c){return {gear:c.gear,find:c.finds,letter:c.letters,badge:c.badges};}
  function render(){
    if(veil.hidden||!cabinet)return;
    const s=read(),P=window.WillowmereBadgeProgress,L=window.WillowmereLetters;
    const c=cabinet.collection(s,I,L,P),owned=c.gear;
    summary.textContent=nameFor(s)+' · '+Math.floor(Number(s.gold)||0)+' gold'+(Number(s.silver)>0?' · '+Math.floor(s.silver)+' silver':'')+(Number(s.copper)>0?' · '+Math.floor(s.copper)+' copper':'');
    veil.querySelector('.wmi-header h2').textContent=tab==='dressing'?'Dressing Room':'Hero collection';
    const group=tab==='dressing'?dressingFrom:tab==='letters'?'keepsakes':tab==='equipped'?'bag':tab;
    for(const b of veil.querySelectorAll('.wmi-tabs button')){
      b.setAttribute('aria-pressed',String(b.dataset.wmiTab===group));
      b.classList.toggle('wmi-selected',b.dataset.wmiTab===group);
      if(b.dataset.wmiTab==='badges')b.textContent=c.badgeBook.nextReveal?'Badges •':'Badges';
    }
    const item=selected&&entries(c)[selected.kind]?.find(x=>x.id===selected.id);
    if(item){
      content.innerHTML=cabinet.detail(item,c.shelf,item.kind==='badge'&&c.badgeBook.pending.includes(item.id),s.testKit);
    }else if(tab==='dressing'){
      if(dressingRoom)dressingRoom.show(content,s,I,nameFor(s),dressingFrom);
      else{
        content.textContent='Opening the Dressing Room…';
        if(!dressingLoad){
          const suffix=dressingRetry?'&retry='+dressingRetry:'';
          dressingLoad=import('./dressing-room/view.mjs?v=cold-iron2'+suffix).then(module=>{
            dressingRoom=module;
            if(!veil.hidden&&tab==='dressing')render();
          }).catch(()=>{
            // The browser keeps failed imports in this document's module map.
            // A stable URL is fine normally; after a fault request a fresh URL.
            dressingRetry=String(Date.now());
            dressingLoad=null;
            if(!veil.hidden&&tab==='dressing')content.innerHTML='<p role="status">The portrait could not load.</p><button data-wmi-tab="dressing">Try again</button> <button data-wmi-tab="bag">Open Gear</button>';
          });
        }
      }
    }else if(tab==='hero'){
      content.innerHTML=cabinet.heroView(s,(profiles.classes[s.className]||profiles.classes.Fighter).skills,c,inVillage,portrait(s));
      content.querySelector('.wc-hero p').insertAdjacentHTML('afterend',dressingButton);
      paintPreview();
    }else if(tab==='equipped'){
      content.innerHTML='<button class="wc-back" data-wmi-tab="bag">‹ Gear</button>'+previewMarkup(s)+'<div class="wmi-slots">'+I.SLOTS.map(slot=>slotRow(s,slot)).join('')+'</div>';
      paintPreview();
    }else if(tab==='bag'){
      const sections=I.SLOTS.map(slot=>{
        const items=owned.filter(item=>item.slot===slot.id);
        if(!items.length)return slot.id==='shield'?'<h3>Shield</h3>'+slotRow(s,slot)+'<p class="wmi-shield-help">Equip to block attacks with math.</p>':'';
        return '<h3>'+esc(slot.name)+'</h3>'+items.map(item=>gearRow(item,s,c)).join('')+(slot.id==='shield'?'<p class="wmi-shield-help">Equip to block attacks with math.</p>':'');
      }).join('');
      content.innerHTML='<div class="wmi-bag-banner"><p class="wmi-intro">'+owned.length+' owned items.</p>'+dressingButton+'<button type="button" data-wmi-tab="equipped">View equipped gear</button></div>'+sections+'<p class="wmi-foot">Visit Torren at the Worn Shield for more secondhand equipment.</p>';
    }else if(tab==='potions'){
      const A=window.WillowmereAlchemy, clarity=window.WillowmereClarity.status(s);
      const turns=A.poisonTurns(s);
      const poison=turns?'<p role="status">Poisoned · '+turns+' combat '+(turns===1?'turn':'turns')+' left. Lose up to ¼ heart per turn.</p>':'';
      const recipes=Object.entries(A.recipes);
      if(turns)recipes.sort(([a],[b])=>Number(b==='antidote')-Number(a==='antidote'));
      content.innerHTML='<h3>Potions</h3>'+poison+recipes.map(([id,r])=>{
        const count=A.count(s,id);
        if(id==='antidote'&&!turns&&!count&&s.alchemy?.antidoteQuest!=='learned')return '';
        if(r.forest&&!count&&!s.alchemy?.[id]&&A.forestStage(s,id)!=='learned')return '';
        const active=r.forest?(s.alchemy?.[id]?(id==='bitterroot'?'Ready for one poison bite.':'Ready for one physical hit.'):''):id==='clarity'?(clarity.primed?'Ready for your next Dusk Crow fight.':clarity.active && window.MQ?.battle?.clarityToken===clarity.active?'Active in this Dusk Crow fight.':''):
          id==='frostward'&&s.alchemy?.frostward?'Active until one magic hit.':'';
        const full=id==='mending'&&s.hp>=s.maxHp;
        const disabled=!count || !!active || full || (id==='bitterroot'&&turns>0) || (id==='antidote'?!turns||!canUseAntidoteHere(openKey):isFighting()) || s.testKit;
        const label=id==='antidote'?'Drink Antidote':full?'Health full':'Drink';
        return '<article class="wmi-potion"><img alt="" src="/alchemist-workshop/chase-flask.svg" style="filter:hue-rotate('+r.hue+'deg)"><div><strong>'+r.name+'</strong><small>'+r.effect+'</small><b>'+count+(count===1?' dose':' doses')+'</b></div>'+
          (active?'<p>'+active+'</p>':'')+(count?'<button data-wmi-drink="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>':'')+'</article>';
      }).join('');
    }else if(tab==='badges'){
      content.innerHTML=cabinet.badgeView(c,inVillage);
    }else{
      content.innerHTML=cabinet.findsView(c,tab==='letters');
    }
    noticeElement.textContent=notice;
  }
  function navigate(next){
    if(next==='dressing'&&(tab==='hero'||tab==='bag'))dressingFrom=tab;
    tab=next; selected=null; returnFocus=null; notice=''; content.scrollTop=0; render();
    if((tab==='equipped'||tab==='hero')&&!previewRaf)previewRaf=requestAnimationFrame(animatePreview);
  }
  async function open(initial='hero',onReturn=null){
    afterClose=onReturn;openKey=profiles.saveKey();
    previousFocus=document.activeElement;selected=null;tab=typeof initial==='string'?initial:'hero';notice='';faceIndex=0;
    veil.hidden=false;veil.querySelector('.wmi-close').focus();
    await showCabinet();
  }
  function close(){veil.hidden=true;notice='';if(previewRaf){cancelAnimationFrame(previewRaf);previewRaf=0;}if(previousFocus?.isConnected)previousFocus.focus();const callback=afterClose;afterClose=null;callback?.();}
  button.addEventListener('click',open);
  veil.addEventListener('click',event=>{
    if(event.target===veil){close();return;}
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.wmiAction==='close'){close();return;}
    if(target.dataset.wmiAction==='retry-pack'){showCabinet(true);return;}
    if(openKey!==profiles.saveKey()){openKey=profiles.saveKey();navigate('hero');return;}
    if(target.dataset.wmiDrink){
      const id=target.dataset.wmiDrink,key=openKey,A=window.WillowmereAlchemy;
      if(target.disabled) return;
      if(id==='antidote'){
        target.disabled=true;
        drinkAntidote(key).then(cured=>{
          if(veil.hidden || key!==profiles.saveKey())return;
          if(cured)notice='The poison clears.';
          render();
        });
        return;
      }
      if(isFighting())return;
      target.disabled=true;
      A.transaction(key,()=>{
        if(key!==profiles.saveKey() || veil.hidden || isFighting()) return;
        const s=read(),before=s.hp;
        if(!A.drink(s,id)){render();return;}
        notice=id==='mending'?'Restored '+(s.hp-before===2?'½':'¼')+' heart.':
          id==='clarity'?'Clarity ready for your next Dusk Crow fight.':id==='bitterroot'?'Ready to stop one venomous bite.':
          id==='barkskin'?'Ready to soften one physical hit.':'Frostward ready for one magic hit.';
        if(write(s)){
          content.innerHTML='<h3>'+esc(A.recipes[id].name)+'</h3><p>'+esc(notice)+'</p><button data-wmi-tab="potions">Back to Potions</button>';
          noticeElement.textContent='';
          content.querySelector('button').focus();
        }else render();
      });
      return;
    }
    if(target.dataset.wmiTab){
      navigate(target.dataset.wmiTab);
      if(!target.isConnected)content.querySelector('button')?.focus({preventScroll:true});
      return;
    }
    if(target.hasAttribute('data-wc-level')||target.hasAttribute('data-wc-book')){
      if(!inVillage)return;
      const destination=target.hasAttribute('data-wc-level')?'level':'show-badge-book';
      close();document.querySelector('#character')?.click();
      document.querySelector('#sheet-content [data-sheet-action="'+destination+'"]')?.click();
      return;
    }
    if(target.dataset.wcKind){
      returnScroll=content.scrollTop;returnFocus={kind:target.dataset.wcKind,id:target.dataset.wcId};
      selected=returnFocus;notice='';render();content.scrollTop=0;content.querySelector('[data-wc-back]')?.focus({preventScroll:true});return;
    }
    if(target.hasAttribute('data-wc-back')){
      selected=null;notice='';render();
      if(tab==='hero'&&!previewRaf)previewRaf=requestAnimationFrame(animatePreview);
      Array.from(content.querySelectorAll('[data-wc-kind]')).find(b=>b.dataset.wcKind===returnFocus?.kind&&b.dataset.wcId===returnFocus?.id)?.focus({preventScroll:true});
      content.scrollTop=returnScroll;return;
    }
    if(selected&&(target.hasAttribute('data-wc-pin')||target.hasAttribute('data-wc-seen'))){
      const seen=target.hasAttribute('data-wc-seen');
      notice='';
      if(saveDisplayChoice(seen))notice=seen?'Badge filed.':target.getAttribute('aria-pressed')==='true'?'Removed from your showcase.':'Pinned to your showcase.';
      render();content.querySelector('[data-wc-pin]')?.focus({preventScroll:true});return;
    }
    if(target.dataset.wmiTurn){const turn=target.dataset.wmiTurn;faceIndex=(faceIndex+Number(turn)+faces.length)%faces.length;render();content.querySelector('[data-wmi-turn="'+turn+'"]')?.focus();return;}
    const id=target.dataset.wmiEquip,slot=target.dataset.wmiUnequip;
    if(!id&&!slot)return;
    if(isFighting()){notice='Finish this battle before changing equipment.';render();return;}
    const s=read(),ok=id?I.equip(s,id):I.unequip(s,slot);
    if(!ok){notice='You do not own that item.';render();return;}
    notice=id?'Equipped '+I.itemById(id).name+'.':'Item removed. Your equipment is safely stored.';
    write(s);render();
    if(tab==='dressing'){content.scrollTop=0;content.querySelector('[data-dress-toggle]')?.focus({preventScroll:true});}
  });
  document.addEventListener('keydown',event=>{
    if(veil.hidden)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}
    // Do not let walking controls or dialogue shortcuts operate behind the bag.
    if(event.key===' '&&event.target.closest('button,summary')){event.stopImmediatePropagation();return;}
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D',' '].includes(event.key)){
      event.preventDefault();event.stopImmediatePropagation();return;
    }
    // Keep keyboard focus inside the modal; works with external game shortcuts.
    if(event.key==='Tab'){
      const controls=Array.from(veil.querySelectorAll('button:not(:disabled),summary')).filter(control=>control.getClientRects().length);
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  },true);
  window.addEventListener('willowmere:inventory-change',()=>{if(!veil.hidden)render();});
  window.addEventListener('storage',event=>{
    if(veil.hidden)return;
    if(openKey!==profiles.saveKey()){openKey=profiles.saveKey();navigate('hero');}
    else if(event.key===openKey||event.key===null)render();
  });
  window.WillowmereInventoryUI={open,close,render,drinkAntidote,isOpen:()=>!veil.hidden};
})();
