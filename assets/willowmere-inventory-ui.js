/* Shared inventory and hero cabinet. Read the current slot on each interaction.
 * Browsing is read-only; explicit equipment, pin and acknowledgement actions save.
 */
(function(){
  'use strict';
  const I=window.WillowmereInventory,profiles=window.WillowmereProfiles;
  if(!I||!profiles||!document.body)return;
  const anchor=document.querySelector('#character')||document.querySelector('#trade')||document.querySelector('.top-actions [data-action="sheet"]');
  if(!anchor)return;
  let tab='hero',previousFocus=null,notice='',faceIndex=0,previewFrame=0,previewRaf=0,lastPreviewPaint=0;
  let cabinet, loading, openKey='', afterClose=null, selected=null, returnScroll=0, returnFocus=null;
  let dressingRoom, dressingLoad, dressingFrom='hero';
  const dressingButton='<button type="button" data-wmi-tab="dressing">Dressing Room</button>';
  const inVillage=!!document.querySelector('#village-map');
  async function loadCabinet(){
    const [view]=await Promise.all([import('./collection-view.mjs'),
      window.WillowmereLetters || import('../village-2d/letters.js'),
      window.WillowmereBadgeProgress || import('../badges/progress.js?v=trail-rider1')]);
    cabinet=view;
  }
  const faces=[{id:'down',label:'Front'},{id:'right',label:'Right'},{id:'up',label:'Back'},{id:'left',label:'Left'}];
  const testingLink=new URLSearchParams(location.search);
  const qaAccess=testingLink.get('qa')==='1'||testingLink.has('debug');
  const fallback=new Image();fallback.decoding='async';fallback.src='/assets/hero-walk-painterly-v1.webp';
  const button=document.createElement('button');button.type='button';button.className='wmi-open';button.textContent='Pack';button.setAttribute('aria-label','Open hero collection and equipment');
  anchor.after(button);
  const veil=document.createElement('div');veil.className='wmi-veil';veil.hidden=true;
  veil.innerHTML='<section class="wmi-panel" role="dialog" aria-modal="true" aria-label="Hero collection and equipment"><header class="wmi-header"><div><small>WILLOWMERE</small><h2>Hero collection</h2></div><button class="wmi-close" type="button" data-wmi-action="close" aria-label="Close inventory">✕</button></header><p class="wmi-summary" id="wmi-summary"></p><nav class="wmi-tabs" aria-label="Inventory sections"><button type="button" data-wmi-tab="hero">Hero</button><button type="button" data-wmi-tab="bag">Gear</button><button type="button" data-wmi-tab="keepsakes">Finds</button><button type="button" data-wmi-tab="badges">Badges</button></nav><div class="wmi-scroll" id="wmi-content"></div><p class="wmi-notice" role="status" aria-live="polite" id="wmi-notice"></p></section>';
  document.body.append(veil);
  const content=veil.querySelector('#wmi-content'),summary=veil.querySelector('#wmi-summary'),noticeElement=veil.querySelector('#wmi-notice');
  function read(){try{return JSON.parse(localStorage.getItem(profiles.saveKey())||'{}')||{};}catch(e){return {};}}
  function esc(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function isFighting(){const battle=document.querySelector('#battle');return !!(battle&&!battle.classList.contains('hidden'));}
  function write(s){
    try{localStorage.setItem(profiles.saveKey(),JSON.stringify(s));}catch(e){notice='Could not save this change on this device.';return false;}
    // Combat keeps the same save in memory; avoid its next victory overwriting equipment.
    if(window.MQ){window.MQ.s=s;if(typeof window.MQ.hud==='function')window.MQ.hud();}
    if(window.WillowmereAppearance&&typeof window.WillowmereAppearance.invalidate==='function')window.WillowmereAppearance.invalidate();
    window.dispatchEvent(new Event('willowmere:inventory-change'));
    return true;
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
    const badge=item.equipped?'':
      (s.testKit&&item.slot==='weapon'?'<span class="wmi-tag">After Test Kit</span>':'<button type="button" data-wmi-equip="'+esc(item.id)+'">Equip</button>');
    return '<article class="wmi-item wc-gear-row">'+cabinet.tile(item,c.shelf)+badge+'</article>';
  }
  function testSwordOffer(){
    return '<article class="wmi-item wmi-tester-offer"><div><strong>⚔ Tester’s One-Hit Sword</strong>'+
      '<small>Testing only. One correct answer defeats any enemy; Test Kit also opens some quest doors. Your real equipment is kept safe.</small></div>'+
      '<button type="button" data-wmi-testkit="toggle">Equip</button></article>';
  }
  function testingPanel(s){
    if(!qaAccess&&!s.testKit)return '';
    return '<section class="wmi-testing"><strong>⚔ '+(s.testKit?'Tester’s Sword equipped':'One-hit testing sword')+'</strong>'+
      '<p>'+(s.testKit?'One correct math answer defeats any enemy. Your real sword is safely remembered. Test Kit also bypasses some locked-quest requirements.':
        'Temporarily use a one-hit sword to explore quests quickly. Test Kit also unlocks some doors; turn it off when finished.')+'</p>'+
      '<button type="button" data-wmi-testkit="toggle">'+(s.testKit?'Turn off Test Kit':'Equip one-hit Test Sword')+'</button></section>';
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
    if(!appearance){if(fallback.naturalWidth)ctx.drawImage(fallback,0,0,fallback.naturalWidth/4,fallback.naturalHeight/3,(w-h)/2,0,h,h);return;}
    appearance.draw(ctx,{x:w/2,y:h-9,face,row,frame:previewFrame,height:Math.min(220,h-17),fallback,shadow:true});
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
        if(!dressingLoad)dressingLoad=import('./dressing-room/view.mjs').then(module=>{
          dressingRoom=module;
          if(!veil.hidden&&tab==='dressing')render();
        }).catch(()=>{
          dressingLoad=null;
          if(!veil.hidden&&tab==='dressing')content.innerHTML='<p>The portrait could not load.</p><button data-wmi-tab="dressing">Try again</button> <button data-wmi-tab="bag">Open Gear</button>';
        });
      }
    }else if(tab==='hero'){
      content.innerHTML=cabinet.heroView(s,(profiles.classes[s.className]||profiles.classes.Fighter).skills,c,inVillage,portrait(s));
      content.querySelector('.wc-hero p').insertAdjacentHTML('afterend',dressingButton);
      paintPreview();
    }else if(tab==='equipped'){
      content.innerHTML='<button class="wc-back" data-wmi-tab="bag">‹ Gear</button>'+previewMarkup(s)+'<div class="wmi-slots">'+I.SLOTS.map(slot=>slotRow(s,slot)).join('')+'</div>'+testingPanel(s);
      paintPreview();
    }else if(tab==='bag'){
      const sections=I.SLOTS.map(slot=>{
        const items=owned.filter(item=>item.slot===slot.id);
        if(!items.length)return '';
        return '<h3>'+esc(slot.name)+'</h3>'+items.map(item=>gearRow(item,s,c)).join('')+
          (slot.id==='weapon'&&!s.testKit?testSwordOffer():'');
      }).join('');
      content.innerHTML='<div class="wmi-bag-banner"><p class="wmi-intro">'+owned.length+' owned items.</p>'+dressingButton+'<button type="button" data-wmi-tab="equipped">Worn gear</button></div>'+sections+'<p class="wmi-foot">Visit Torren at the Worn Shield for more secondhand equipment.</p>'+testingPanel(s);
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
    if(!cabinet){
      content.textContent='Opening your collection…';
      try{await (loading||=loadCabinet());}
      catch{loading=null;content.textContent='Your collection could not load. Close the pack and try again.';return;}
    }
    if(!veil.hidden)navigate(tab);
  }
  function close(){veil.hidden=true;notice='';if(previewRaf){cancelAnimationFrame(previewRaf);previewRaf=0;}if(previousFocus?.isConnected)previousFocus.focus();const callback=afterClose;afterClose=null;callback?.();}
  button.addEventListener('click',open);
  veil.addEventListener('click',event=>{
    if(event.target===veil){close();return;}
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.wmiAction==='close'){close();return;}
    if(openKey!==profiles.saveKey()){openKey=profiles.saveKey();navigate('hero');return;}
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
    if(target.dataset.wmiTestkit==='toggle'){
      if(isFighting()){notice='Finish this battle before changing testing equipment.';render();return;}
      const s=read();
      s.testKit=!s.testKit;
      notice=s.testKit?'Tester’s Sword ready. One correct answer defeats any enemy.':'Test Kit disabled. Your real equipment is restored.';
      write(s);render();return;
    }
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
  window.WillowmereInventoryUI={open,close,render};
})();
