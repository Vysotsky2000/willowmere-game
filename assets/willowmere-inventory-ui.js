/* A single mobile-friendly inventory for the overworld, every house and combat.
 * Reads the active profile on every open. Never writes until equipment changes.
 */
(function(){
  'use strict';
  const I=window.WillowmereInventory,profiles=window.WillowmereProfiles;
  if(!I||!profiles||!document.body)return;
  const anchor=document.querySelector('#character')||document.querySelector('#trade')||document.querySelector('.top-actions [data-action="sheet"]');
  if(!anchor)return;
  let tab='equipped',previousFocus=null,notice='';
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
  function gearRow(item){
    const detail=item.detail||'',badge=item.equipped?'<span class="wmi-tag">Equipped</span>':'<button type="button" data-wmi-equip="'+esc(item.id)+'">Equip</button>';
    return '<article class="wmi-item"><div><strong>'+esc(item.name)+'</strong><small>'+esc(detail)+'</small></div>'+badge+'</article>';
  }
  function render(){
    const s=read(),owned=I.ownedGear(s),finds=I.keepsakes(s);
    summary.textContent=nameFor(s)+' · Level '+(Number(s.level)||1)+' · '+Math.floor(Number(s.gold)||0)+' gold';
    for(const b of veil.querySelectorAll('[data-wmi-tab]')){b.setAttribute('aria-selected',String(b.dataset.wmiTab===tab));b.classList.toggle('wmi-selected',b.dataset.wmiTab===tab);}
    if(tab==='equipped'){
      content.innerHTML='<p class="wmi-intro">What you wear affects your battles. Switch to <b>Bag</b> to equip another owned item.</p><div class="wmi-slots">'+I.SLOTS.map(slot=>slotRow(s,slot)).join('')+'</div><p class="wmi-foot">Removing armour or a weapon returns you to your starting clothes or wooden sword. Your better gear stays in your bag.</p>';
    }else if(tab==='bag'){
      const sections=I.SLOTS.map(slot=>{
        const items=owned.filter(item=>item.slot===slot.id);
        if(!items.length)return '';
        return '<h3>'+esc(slot.name)+'</h3>'+items.map(gearRow).join('');
      }).join('');
      content.innerHTML='<p class="wmi-intro">'+owned.length+' owned items · Equipment stays yours when you change it.</p>'+sections+'<p class="wmi-foot">Visit Torren at the Worn Shield for more secondhand equipment.</p>';
    }else{
      content.innerHTML=finds.length?'<p class="wmi-intro">Discoveries and quest objects in your pack. Some give a benefit simply by being carried.</p>'+finds.map(item=>'<article class="wmi-item wmi-find"><span class="wmi-symbol" aria-hidden="true">'+esc(item.symbol)+'</span><div><strong>'+esc(item.name)+'</strong><small>'+esc(item.detail)+'</small></div></article>').join(''):'<p class="wmi-empty">Your pack holds no discoveries yet. Follow the whispers beyond the road.</p>';
    }
    noticeElement.textContent=notice;
  }
  function open(){previousFocus=document.activeElement;tab='equipped';notice='';render();veil.hidden=false;veil.querySelector('.wmi-close').focus();}
  function close(){veil.hidden=true;notice='';if(previousFocus&&typeof previousFocus.focus==='function')previousFocus.focus();}
  button.addEventListener('click',open);
  veil.addEventListener('click',event=>{
    if(event.target===veil){close();return;}
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.wmiAction==='close'){close();return;}
    if(target.dataset.wmiTab){tab=target.dataset.wmiTab;notice='';render();return;}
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
    if(event.key==='Escape'){event.preventDefault();close();}
    // Keep keyboard focus inside the modal; works with external game shortcuts.
    if(event.key==='Tab'){
      const controls=Array.from(veil.querySelectorAll('button:not(:disabled)'));
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  },true);
  window.addEventListener('willowmere:inventory-change',()=>{if(!veil.hidden)render();});
  window.WillowmereInventoryUI={open,close,render};
})();
