/* East Village opens the same Pack and selects heroes through shared save keys. */
(() => {
  'use strict';
  function bind({beforeOpen}) {
    const profiles=window.WillowmereProfiles, campaign=window.WillowmereCampaign;
    const saves=document.getElementById('east-saves'), pack=document.getElementById('east-pack');
    const picker=document.getElementById('east-save-picker'), list=document.getElementById('east-save-list');
    const close=document.getElementById('east-saves-close'), status=document.getElementById('east-save-error');
    let owner='';
    const showError = line => {status.textContent=line;};
    function select(slot,key,button) {
      if(owner!==profiles.saveKey()||key!==profiles.saveKey(slot)) {
        showError('The save list changed. Close it and open Saves again.');
        return;
      }
      if(slot===profiles.activeSlot()) {picker.close();return;}
      const next=profiles.readSlot(slot);
      if(!next||!profiles.activate(slot)) {
        showError('Could not open this hero. Try again.');
        button.focus();
        return;
      }
      // A returning East hero gets only their own saved room. A hero who
      // hasn't been here continues from the usual village checkpoint.
      location.replace(next.eastVillagePosition?.room&&campaign.canEnter(next,'eastVillage')?
        '/east-village/':'/village-2d/');
    }
    function open() {
      if(!beforeOpen())return;
      owner=profiles.saveKey();
      const current=profiles.activeSlot(), rows=[];
      for(const slot of profiles.listSlots()) {
        const save=profiles.readSlot(slot);
        if(!save)continue;
        const key=profiles.saveKey(slot), row=document.createElement('li'), card=document.createElement('button');
        const name=document.createElement('strong'), detail=document.createElement('small');
        name.textContent=profiles.displayName(slot);
        detail.textContent='Slot '+slot+' · Level '+Math.max(1,Number(save.level)||1)+(slot===current?' · Playing now':'');
        card.type='button';
        if(slot===current)card.setAttribute('aria-current','true');
        card.append(name,detail);card.onclick=()=>select(slot,key,card);
        row.append(card);rows.push(row);
      }
      list.replaceChildren(...rows);
      showError('');
      picker.showModal();
      close.focus({preventScroll:true});
    }
    saves.addEventListener('click',open);
    // The shared inventory UI opens this button after our synchronous guard.
    pack.addEventListener('click',event=>{
      if(!beforeOpen()){event.preventDefault();event.stopImmediatePropagation();}
    },true);
    close.addEventListener('click',()=>picker.close());
    picker.addEventListener('close',()=>saves.focus({preventScroll:true}));
    document.getElementById('east-manage-saves').addEventListener('click',()=>{
      if(owner===profiles.saveKey())location.assign('/village-2d/?characters=1');
    });
  }
  window.WillowmereEastHUD=Object.freeze({bind});
})();
