/* The bench shares the room's slot-checked read/change boundary. */
(() => {
  'use strict';
  const A = window.WillowmereAlchemy;
  const alchemistPortrait = '/assets/portrait-alchemist-quest-v1.webp';
  let warmPortrait;
  function preparePortrait(){
    if (warmPortrait && (!warmPortrait.complete || warmPortrait.naturalWidth)) return;
    warmPortrait = new Image();
    warmPortrait.src = alchemistPortrait;
  }
  function open({key,read,change},recipe){
    if (!A.trusted(read()) || document.querySelector('.brew-book')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'brew-book';
    dialog.setAttribute('aria-labelledby','brew-title');
    document.body.append(dialog);
    function frame(title){
      dialog.innerHTML = '<header><h2 id="brew-title"></h2><button aria-label="Close brewing" class="brew-close">×</button></header><main></main>';
      dialog.querySelector('h2').textContent = title;
      dialog.querySelector('.brew-close').onclick = () => dialog.close();
      return dialog.querySelector('main');
    }
    function button(container,label,fn,cls){
      const b = document.createElement('button');
      b.textContent = label;
      if (cls) b.className = cls;
      b.onclick = fn;
      container.append(b);
      return b;
    }
    function herb(id){
      const item=A.ingredients[id];
      if(item.symbol)return '<i class="brew-herb brew-symbol" aria-hidden="true">'+item.symbol+'</i>';
      return '<i class="brew-herb" aria-hidden="true" style="background-position:'+item.tile*50+'% center"></i>';
    }
    function antidoteQuest(){
      const s = read(), stage = s.alchemy?.antidoteQuest;
      if (!A.trusted(s)){dialog.close();return;}
      if (stage === 'learned'){
        const batch = A.batch(s,'antidote');
        if (!A.unavailable(s,batch)){mix('antidote');return;}
      }
      const page = frame('Antidote recipe'), ready = A.hasAntidoteHerbs(s);
      page.innerHTML = '<div class="brew-master"><img src="'+alchemistPortrait+'" alt="The alchemist"><p>“A rat bite? Bring me mint and chamomile.”</p></div>'+
        '<figure class="brew-camp"><img src="/assets/forest-battle-clearing-v1.svg" alt="A clearing among the forest firs"><figcaption>Search the campsite in the southern woods.</figcaption></figure>'+
        '<div class="brew-samples">'+['wildMint','chamomile'].map(id=>{
          const held = window.WillowmereInventory.ingredientCount(s,id) > 0;
          return '<span>'+herb(id)+'<strong>'+A.ingredients[id].name+'</strong><b>'+Number(held)+'/1</b></span>';
        }).join('')+'</div>';
      if (!stage){
        button(page,'Gather the herbs',()=>{
          if (change(A.requestAntidote)) antidoteQuest();
        },'brew-primary');
      } else if (stage === 'gathering' && ready){
        button(page,'Show him the herbs',()=>{
          if (change(A.learnAntidote)) mix('antidote',true);
          else antidoteQuest();
        },'brew-primary');
      } else {
        const hint = document.createElement('p');
        hint.textContent = 'Bring one of each back to this bench.';
        page.append(hint);
        button(page,'Leave the bench',()=>dialog.close());
      }
    }
    function forestJobs(){
      const s=read(),page=frame('Forest ingredients');
      for(const [id,r] of Object.entries(A.recipes).filter(([,v])=>v.forest)){
        const item=A.ingredients[r.need],card=document.createElement('section'),stage=A.forestStage(s,id);
        const held=window.WillowmereInventory.ingredientCount(s,r.need);
        card.className='brew-forest-job';
        card.innerHTML='<div class="brew-master"><img src="'+alchemistPortrait+'" alt=""><p>“'+r.ask+'”</p></div>'+
          '<div class="brew-samples"><span>'+herb(r.need)+'<strong>'+item.name+'</strong><b>'+Math.min(1,held)+'/1</b></span></div>';
        const hint=document.createElement('p');
        hint.textContent=stage==='learned'?r.learned:item.clue;
        card.append(hint);
        if(stage==='learned'){
          const b=button(card,'Brew '+r.name,()=>mix(id), 'brew-recipe');
          b.disabled=!held;
        }else if(!stage){
          button(card,'Take request: '+item.name,()=>{
            if(change(draft=>A.askForest(draft,id)))forestJobs();
            else hint.textContent='Couldn’t save the request. Try again.';
          },'brew-primary');
        }else if(held){
          button(card,'Show him the '+item.name.toLowerCase(),()=>{
            if(change(draft=>A.teachForest(draft,id))){
              const learned=frame('Recipe learned');
              learned.innerHTML='<div class="brew-master"><img src="'+alchemistPortrait+'" alt=""><p>“'+r.learned+'”</p></div>';
              const now=read();
              if(!A.unavailable(now,A.batch(now,id)))button(learned,'Brew '+r.name,()=>mix(id),'brew-primary');
              button(learned,'Back to forest ingredients',forestJobs,'brew-return');
            }else hint.textContent='Couldn’t save the recipe. Try again.';
          },'brew-primary');
        }
        page.append(card);
      }
      button(page,'‹ Recipes',menu,'brew-return');
    }
    function menu(){
      const s = read();
      if (!A.trusted(s)){dialog.close();return;}
      if (!s.alchemy?.taught){mix('mending');return;}
      preparePortrait();
      const page = frame('Brew a potion');
      button(page,'Ask about forest ingredients',forestJobs,'brew-primary');
      for (const [id,r] of Object.entries(A.recipes)){
        if(r.forest&&A.forestStage(s,id)!=='learned')continue;
        if (id === 'antidote' && s.alchemy?.antidoteQuest !== 'learned'){
          button(page,s.alchemy?.antidoteQuest?'Antidote · Show the herbs':'Ask about an antidote',antidoteQuest,'brew-recipe');
          continue;
        }
        const offer = A.batch(s,id), ingredient = A.ingredients[r.need], missing = A.unavailable(s,offer);
        const b = button(page,'',()=>mix(id),'brew-recipe');
        b.disabled = !!missing;
        const herbList = r.second ? ingredient.name+' + '+A.ingredients[r.second].name.toLowerCase() : '1 '+ingredient.name.toLowerCase();
        b.innerHTML = '<img alt="" src="./chase-flask.svg" style="filter:hue-rotate('+r.hue+'deg)"><span><strong>'+r.name+'</strong><small>'+r.effect+(offer.bottles>1?' · Makes 2 bottles':'')+'</small><em>'+herb(r.need)+(missing || herbList)+'</em></span>';
      }
    }
    function measure(label,value,cls){
      return '<div class="brew-measure '+cls+'"><span class="brew-glass"><i></i></span><strong>'+value+'</strong><small>'+label+'</small></div>';
    }
    function mix(id,justLearned=false){
      const b = A.batch(read(),id);
      if (!b || A.unavailable(read(),b)){menu();return;}
      const r = A.recipes[id], page = frame(r.name);
      const antidote = id === 'antidote';
      let pouring = false;
      const active = () => dialog.open && page.isConnected;
      const words = antidote?'“Pour mint into the chamomile, up to the mark.”':b.guided?'“I’ll bring both extracts. You finish the vial.”':
        b.divided?'“An equal share for every vial.”':'“Bring the two extracts up to the mark.”';
      page.innerHTML = '<div class="brew-master"><img src="'+alchemistPortrait+'" alt="The alchemist"><p>'+words+'</p></div>'+
        '<div class="brew-bench'+(antidote?' brew-antidote':'')+'" data-stage="ready" style="--brew-hue:'+r.hue+'deg;--first-level:'+(b.first/b.target*100)+'%">'+
        measure(antidote?'Chamomile':b.divided?'Extract':'First extract',(b.divided?b.target:b.first)+' mL','first')+
        (b.divided?'<div class="brew-measure"><span class="brew-set">'+ '<img alt="" src="./chase-flask.svg">'.repeat(b.first)+'</span><strong>'+b.first+'</strong><small>Equal vials</small></div>':measure(antidote?'Wild mint':'Your pour','? mL','second'))+
        '<div class="brew-finished"><span class="brew-output'+(b.bottles>1?' is-double':'')+'">'+
        '<span class="brew-bottle"><span class="brew-vial"><i></i></span><img src="./chase-flask.svg" alt=""></span>'+
        (b.bottles>1?'<img class="brew-extra-bottle" src="./chase-flask.svg" alt="">':'')+
        '</span><small class="brew-output-label">'+(antidote?'64 mL mark':'Your vial')+'</small></div></div>'+
        '<p class="brew-question">'+(b.divided?'Share '+b.target+' mL among '+b.first+' vials. How much in each?':'Make '+b.target+' mL. How much more?')+'</p>'+
        '<div class="brew-amounts"></div><p class="brew-feedback" role="status">'+(justLearned?'Antidote recipe learned.':b.guided?'First batch · on the house':'Choose your pour.')+'</p>';
      const bench = page.querySelector('.brew-bench'), feedback = page.querySelector('.brew-feedback');
      for (const n of b.choices) button(page.querySelector('.brew-amounts'),n+' mL',async()=>{
        if (pouring || !active()) return;
        if (n !== b.answer){
          const high = n>b.answer;
          bench.dataset.stage = high?'over':'under';
          if(!b.divided)page.querySelector('.second strong').textContent = n+' mL';
          bench.getAnimations({subtree:true}).forEach(anim=>{anim.currentTime=0;});
          feedback.textContent = b.divided
            ? high?'Too much in each vial. Try a smaller share.':'Too little in each vial. Try a larger share.'
            : high?'It foams over. Try a smaller pour.':'Below the mark. Try a larger pour.';
          return;
        }
        pouring = true;
        let saved;
        try { saved = await A.transaction(key,()=>active() && change(s=>A.brew(s,b,n))); }
        finally { pouring = false; }
        if (!active()) return;
        if (!saved){menu();const status=dialog.querySelector('main');if(status)status.append('The batch changed or could not be saved. Check your recipe.');return;}
        bench.dataset.stage = 'filled';
        if (!b.divided) page.querySelector('.second strong').textContent = n+' mL';
        if (b.bottles>1) bench.querySelector('.brew-output-label').textContent = '2 bottles';
        feedback.textContent = r.name+' bottled. '+(b.bottles>1?'Two doses':'One dose')+' in Pack.';
        page.querySelector('.brew-amounts').replaceChildren();
        page.querySelector('.brew-return')?.remove();
        button(page.querySelector('.brew-amounts'),'Open Pack · Potions',()=>{
          dialog.close();
          window.WillowmereInventoryUI.open('potions');
        },'brew-primary').focus({preventScroll:true});
        button(page.querySelector('.brew-amounts'),'Back to recipes',menu);
      });
      if (!b.guided) button(page,'‹ Recipes',menu,'brew-return');
      else {
        button(page,read().alchemy?.antidoteQuest === 'learned'?'Brew Antidote':'Antidote recipe',antidoteQuest,'brew-return');
        button(page,'Ask about forest ingredients',forestJobs,'brew-return');
      }
    }
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    if (recipe === 'antidote') antidoteQuest(); else menu();
    dialog.showModal();
  }
  window.WillowmereBrewing = {open};
})();
