/* A single mobile-friendly inventory for the overworld, every house and combat.
 * Reads the active profile on every open. Never writes until equipment changes.
 */
(function(){
  'use strict';
  const I=window.WillowmereInventory,profiles=window.WillowmereProfiles;
  if(!I||!profiles||!document.body)return;
  const anchor=document.querySelector('#character')||document.querySelector('#trade')||document.querySelector('.top-actions [data-action="sheet"]');
  if(!anchor)return;
  let tab='equipped',previousFocus=null,notice='',faceIndex=0,previewFrame=0,previewRaf=0,lastPreviewPaint=0;
  const faces=[{id:'down',label:'Front'},{id:'right',label:'Right'},{id:'up',label:'Back'},{id:'left',label:'Left'}];
  const testingLink=new URLSearchParams(location.search);
  const qaAccess=testingLink.get('qa')==='1'||testingLink.has('debug');
  const fallback=new Image();fallback.decoding='async';fallback.src='/assets/hero-walk-painterly-v1.webp';
  const button=document.createElement('button');button.type='button';button.className='wmi-open';button.textContent='▣ Bag';button.setAttribute('aria-label','Open inventory and equipment');
  anchor.after(button);
  const veil=document.createElement('div');veil.className='wmi-veil';veil.hidden=true;
  veil.innerHTML='<section class="wmi-panel" role="dialog" aria-modal="true" aria-label="Inventory and equipment"><header class="wmi-header"><div><small>WILLOWMERE · ADVENTURER</small><h2>Pack & Equipment</h2></div><button class="wmi-close" type="button" data-wmi-action="close" aria-label="Close inventory">✕</button></header><p class="wmi-summary" id="wmi-summary"></p><nav class="wmi-tabs" aria-label="Inventory sections"><button type="button" data-wmi-tab="equipped">Equipped</button><button type="button" data-wmi-tab="bag">Bag</button><button type="button" data-wmi-tab="keepsakes">Finds</button></nav><div class="wmi-scroll" id="wmi-content"></div><p class="wmi-notice" role="status" aria-live="polite" id="wmi-notice"></p></section>';
  document.body.append(veil);
  const content=veil.querySelector('#wmi-content'),summary=veil.querySelector('#wmi-summary'),noticeElement=veil.querySelector('#wmi-notice');
  function read(){try{return JSON.parse(localStorage.getItem(profiles.saveKey())||'{}')||{};}catch(e){return {};}}
  function esc(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function isFighting(){const battle=document.querySelector('#battle');return !!(battle&&!battle.classList.contains('hidden'));}
  function write(s){
    try{localStorage.setItem(profiles.saveKey(),JSON.stringify(s));}catch(e){notice='Could not save the equipment change on this device.';return false;}
    // Combat keeps the same save in memory; avoid its next victory overwriting equipment.
    if(window.MQ){window.MQ.s=s;if(typeof window.MQ.hud==='function')window.MQ.hud();}
    if(window.WillowmereAppearance&&typeof window.WillowmereAppearance.invalidate==='function')window.WillowmereAppearance.invalidate();
    window.dispatchEvent(new Event('willowmere:inventory-change'));
    return true;
  }
  function nameFor(s){let n='';try{n=profiles.displayName(profiles.activeSlot());}catch(e){}return n||s.className||'Adventurer';}
  function slotRow(s,slot){
    const id=I.wornId(s,slot.id),item=id&&I.itemById(id),equipped=item?esc(item.name):'Nothing equipped';
    const empty=slot.id!=='weapon'&&slot.id!=='torso'&&id;
    return '<article class="wmi-slot"><span class="wmi-symbol" aria-hidden="true">'+slot.symbol+'</span><div><small>'+esc(slot.name)+'</small><strong>'+equipped+'</strong></div>'+(empty?'<button type="button" data-wmi-unequip="'+esc(slot.id)+'">Remove</button>':'')+'</article>';
  }
  function gearRow(item,s){
    const detail=item.detail||'',badge=item.equipped?'<span class="wmi-tag">Equipped</span>':
      (s.testKit&&item.slot==='weapon'?'<span class="wmi-tag">After Test Kit</span>':'<button type="button" data-wmi-equip="'+esc(item.id)+'">Equip</button>');
    return '<article class="wmi-item"><div><strong>'+esc(item.name)+'</strong><small>'+esc(detail)+'</small></div>'+badge+'</article>';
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
  function previewMarkup(s){
    const weapon=I.itemById(I.wornId(s,'weapon'))?.name||'Wooden sword';
    const armour=I.itemById(I.wornId(s,'torso'))?.name||'Travel clothes';
    const direction=faces[faceIndex].label;
    return '<section class="wmi-preview" aria-label="Your character wearing the equipped gear">'+
      '<div class="wmi-preview-scene"><canvas id="wmi-hero-canvas" role="img" aria-label="Painted adventurer wearing '+esc(armour)+' and carrying '+esc(weapon)+'" width="360" height="250">A full-length portrait of your character.</canvas></div>'+
      '<div class="wmi-preview-bar"><button type="button" data-wmi-turn="-1" aria-label="Turn hero left">↶</button><span>VIEW · <strong>'+direction+'</strong></span><button type="button" data-wmi-turn="1" aria-label="Turn hero right">↷</button></div>'+
      '<p class="wmi-preview-caption">'+esc(weapon)+' · '+esc(armour)+'</p></section>';
  }
  function paintPreview(){
    if(veil.hidden||tab!=='equipped')return;
    const canvas=content.querySelector('#wmi-hero-canvas'),appearance=window.WillowmereAppearance;
    if(!canvas||!appearance||typeof appearance.draw!=='function')return;
    const w=Math.max(1,Math.round(canvas.clientWidth||360)),h=Math.max(1,Math.round(canvas.clientHeight||250));
    const ratio=Math.min(2,window.devicePixelRatio||1),pixelW=Math.round(w*ratio),pixelH=Math.round(h*ratio);
    if(canvas.width!==pixelW||canvas.height!==pixelH){canvas.width=pixelW;canvas.height=pixelH;}
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const face=faces[faceIndex].id,row=face==='down'?0:face==='up'?2:1;
    appearance.draw(ctx,{x:w/2,y:h-9,face,row,frame:previewFrame,height:Math.min(220,h-17),fallback,shadow:true});
  }
  function animatePreview(time){
    if(veil.hidden||tab!=='equipped'){previewRaf=0;return;}
    if(time-lastPreviewPaint>=90){
      lastPreviewPaint=time;
      // A slow shift of weight gives life without playing the running animation.
      previewFrame=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?1:(Math.floor(time/1600)%2?1:0);
      paintPreview();
    }
    previewRaf=requestAnimationFrame(animatePreview);
  }
  function findRow(item){
    if(item.picture)return '<details class="wmi-moth-find"><summary><img alt="" src="'+esc(item.picture)+'"><strong>'+esc(item.name)+'</strong></summary><p>'+esc(item.detail)+'</p></details>';
    return '<article class="wmi-item wmi-find"><span class="wmi-symbol" aria-hidden="true">'+esc(item.symbol)+'</span><div><strong>'+esc(item.name)+'</strong><small>'+esc(item.detail)+'</small></div></article>';
  }
  function render(){
    const s=read(),owned=I.ownedGear(s),finds=I.keepsakes(s);
    summary.textContent=nameFor(s)+' · Level '+(Number(s.level)||1)+' · '+Math.floor(Number(s.gold)||0)+' gold'+(Number(s.silver)>0?' · '+Math.floor(Number(s.silver))+' silver':'')+(Number(s.copper)>0?' · '+Math.floor(s.copper)+' copper':'');
    for(const b of veil.querySelectorAll('[data-wmi-tab]')){b.setAttribute('aria-selected',String(b.dataset.wmiTab===tab));b.classList.toggle('wmi-selected',b.dataset.wmiTab===tab);}
    if(tab==='equipped'){
      content.innerHTML=testingPanel(s)+previewMarkup(s)+'<p class="wmi-intro">Your equipment appears on the adventurer. Open <b>Bag</b> to change owned gear.</p><div class="wmi-slots">'+I.SLOTS.map(slot=>slotRow(s,slot)).join('')+'</div><p class="wmi-foot">Removing armour or a weapon returns you to your starting clothes or wooden sword. Your better gear stays in your bag.</p>';
      paintPreview();
    }else if(tab==='bag'){
      const sections=I.SLOTS.map(slot=>{
        const items=owned.filter(item=>item.slot===slot.id);
        if(!items.length)return '';
        return '<h3>'+esc(slot.name)+'</h3>'+items.map(item=>gearRow(item,s)).join('')+
          (slot.id==='weapon'&&!s.testKit?testSwordOffer():'');
      }).join('');
      content.innerHTML=testingPanel(s)+'<div class="wmi-bag-banner"><p class="wmi-intro">'+owned.length+' available items · Equipment stays yours when you change it.</p><button type="button" data-wmi-tab="equipped">See on hero ↗</button></div>'+sections+'<p class="wmi-foot">Visit Torren at the Worn Shield for more secondhand equipment.</p>';
    }else{
      content.innerHTML=finds.length?'<p class="wmi-intro">Discoveries and quest objects in your pack. Some give a benefit simply by being carried.</p>'+finds.map(findRow).join(''):'<p class="wmi-empty">Your pack holds no discoveries yet. Follow the whispers beyond the road.</p>';
    }
    noticeElement.textContent=notice;
  }
  function open(){previousFocus=document.activeElement;tab='equipped';notice='';faceIndex=0;veil.hidden=false;render();if(!previewRaf)previewRaf=requestAnimationFrame(animatePreview);veil.querySelector('.wmi-close').focus();}
  function close(){veil.hidden=true;notice='';if(previewRaf){cancelAnimationFrame(previewRaf);previewRaf=0;}if(previousFocus&&typeof previousFocus.focus==='function')previousFocus.focus();}
  button.addEventListener('click',open);
  veil.addEventListener('click',event=>{
    if(event.target===veil){close();return;}
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.wmiAction==='close'){close();return;}
    if(target.dataset.wmiTab){tab=target.dataset.wmiTab;notice='';render();if(tab==='equipped'&&!previewRaf)previewRaf=requestAnimationFrame(animatePreview);return;}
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
  });
  document.addEventListener('keydown',event=>{
    if(veil.hidden)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}
    // Do not let walking controls or dialogue shortcuts operate behind the bag.
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D',' '].includes(event.key)){
      event.preventDefault();event.stopImmediatePropagation();return;
    }
    // Keep keyboard focus inside the modal; works with external game shortcuts.
    if(event.key==='Tab'){
      const controls=Array.from(veil.querySelectorAll('button:not(:disabled),summary'));
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  },true);
  window.addEventListener('willowmere:inventory-change',()=>{if(!veil.hidden)render();});
  window.WillowmereInventoryUI={open,close,render};
})();
