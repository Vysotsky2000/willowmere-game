/* The village and battle rewards share this one local, resumable level-up. */
(function(root){
  'use strict';
  function install(M){
    const training=root.WillowmereTraining, dialog=M.$('dialog');
    let busy=false;
    const canLeave=()=>new URLSearchParams(location.search).has('villageLevel')&&!history.state?.aldenRescueFor&&!history.state?.victoryFor;
    const later=()=>canLeave()?'<button class="lt-later" data-training-later aria-label="Finish training later">Later</button>':'';

    function option(row,level){
      const value=row.value==null?M.frac(M.s.maxHp)+' → '+M.frac(M.s.maxHp+4):row.value+' → '+(row.value+1);
      const mod=row.mod===undefined?'':row.mod===row.nextMod?'Modifier stays '+training.signed(row.mod):
        'Modifier '+training.signed(row.mod)+' → '+training.signed(row.nextMod);
      const check=row.bonus==null?'':'Check '+training.signed(row.bonus)+' → '+training.signed(row.bonus+1);
      return '<button class="lt-choice" data-training-choice="'+M.esc(row.id)+'" data-training-level="'+level+'">'+
        '<strong>'+M.esc(row.name)+(row.key?' <small>'+row.key+'</small>':'')+'</strong><b>'+value+'</b>'+
        '<span>'+M.esc(row.help)+'</span>'+((mod||check)?'<em>'+M.esc(mod||check)+'</em>':'')+'</button>';
    }
    function render(s){
      const kind=training.award(s), next=training.schedule(s)[1], receipt=s.pendingLevel;
      const rows=training.choices(s);
      const list=group=>'<div class="lt-list">'+group.map(row=>option(row,s.level)).join('')+'</div>';
      const ordinary=list(rows.filter(row=>!row.special));
      const extra=list(rows.filter(row=>row.special));
      const title=kind==='attribute'?'Raise an attribute':kind==='skill'?'Train a skill':'Finish your saved level';
      const prompt=kind==='attribute'?'Choose one score to raise by 1.':kind==='skill'?'Choose one skill to raise by 1 rank.':'Choose one of your original rewards.';
      M.open('<section class="level-training lt-'+kind+'" aria-labelledby="lt-heading"><header><div><p>Level '+s.level+' · '+M.esc(s.className)+'</p><h2 id="lt-heading">'+title+'</h2></div>'+later()+'</header>'+
        '<div class="lt-next">Next · '+next+'</div><div class="lt-health"><img src="/assets/carved-d20-still.webp" alt="" width="40" height="40"><div><strong>+'+
        M.frac(Number(receipt.gain))+'</strong><span>d'+Number(receipt.die)+' rolled '+Number(receipt.roll)+' · Constitution '+training.signed(receipt.con)+'</span></div></div>'+
        '<p class="lt-prompt">'+prompt+'</p>'+
        (kind==='legacy'?extra+'<details><summary>Train a skill</summary>'+ordinary+'</details>':ordinary+
          (kind==='skill'?'<details><summary>Health and combat training</summary>'+extra+'</details>':''))+
        '</section>',false);
      dialog.scrollTop=0;
    }
    // Receipts and points are committed together in the active slot. The lock
    // also serializes two Willowmere tabs when the browser supports Web Locks.
    function transact(work){
      if(busy)return;
      busy=true;
      const run=()=>{
        if(root.WillowmereProfiles.saveKey()!==M.KEY){location.replace('/village-2d/');return;}
        const raw=JSON.parse(localStorage.getItem(M.KEY));
        if(!raw?.started){location.replace('/village-2d/');return;}
        if(work(raw))localStorage.setItem(M.KEY,JSON.stringify(raw));
        M.s=M.load();
        M.hud();
        if(M.s.pendingLevel)render(M.s);
        else M.finishLevel();
      };
      const failure=()=>{
        M.open('<section class="level-training"><h2>Couldn’t save training</h2><p>Make room on this device and try again. Your last saved level will reopen.</p><button class="lt-choice" data-training-retry>Try again</button>'+later()+'</section>',false);
      };
      if(root.navigator?.locks){
        root.navigator.locks.request('willowmere-training/'+M.KEY,run).catch(failure).finally(()=>{busy=false;});
      }else{
        try{run();}catch(err){failure();}finally{busy=false;}
      }
    }
    M.maybeLevel=function(){
      if(M.levelling||M.battle||!M.s.started||(!M.s.pendingLevel&&M.s.xp<M.xpTarget()))return;
      M.levelling=true;
      transact(s=>training.start(s,M.CLASSES[s.className].hitDie,M.dice));
    };
    M.finishLevel=function(){
      M.levelling=false;M.close();
      if(M.s.xp>=M.xpTarget())setTimeout(M.maybeLevel,450);
      else M.toast('Level '+M.s.level+' reached!');
    };
    dialog.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button||!M.levelling)return;
      if(button.hasAttribute('data-training-later')&&canLeave()){location.replace('/village-2d/');return;}
      if(button.hasAttribute('data-training-retry')){M.levelling=false;M.maybeLevel();return;}
      if(button.dataset.trainingChoice)transact(s=>training.spend(s,Number(button.dataset.trainingLevel),button.dataset.trainingChoice));
    });
  }
  root.WillowmereLevelTraining={install};
})(window);
