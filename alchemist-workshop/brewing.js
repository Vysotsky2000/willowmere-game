/* The bench shares the room's slot-checked read/change boundary. */
(() => {
  'use strict';
  const A = window.WillowmereAlchemy;
  function open({key,read,change}){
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
    function menu(){
      const s = read();
      if (!A.trusted(s)){dialog.close();return;}
      if (!s.alchemy?.taught){mix('mending');return;}
      const page = frame('Brew a potion');
      for (const [id,r] of Object.entries(A.recipes)){
        const offer = A.batch(s,id), ingredient = A.ingredients[r.need], missing = A.unavailable(s,offer);
        const b = button(page,'',()=>mix(id),'brew-recipe');
        b.disabled = !!missing;
        b.innerHTML = '<img alt="" src="./chase-flask.svg" style="filter:hue-rotate('+r.hue+'deg)"><span><strong>'+r.name+'</strong><small>'+r.effect+(offer.bottles>1?' · Makes 2 bottles':'')+'</small><em><i class="brew-herb" aria-hidden="true" style="background-position:'+ingredient.tile*50+'% center"></i>'+(missing || '1 '+ingredient.name.toLowerCase())+'</em></span>';
      }
    }
    function measure(label,value,cls){
      return '<div class="brew-measure '+cls+'"><span class="brew-glass"><i></i></span><strong>'+value+'</strong><small>'+label+'</small></div>';
    }
    function mix(id){
      const b = A.batch(read(),id);
      if (!b || A.unavailable(read(),b)){menu();return;}
      const r = A.recipes[id], page = frame(r.name);
      let pouring = false;
      const active = () => dialog.open && page.isConnected;
      const words = b.guided?'“I’ll bring both extracts. You finish the vial.”':
        b.divided?'“An equal share for every vial.”':'“Bring the two extracts up to the mark.”';
      page.innerHTML = '<div class="brew-master"><img src="/assets/portrait-alchemist-quest-v1.webp" alt="The alchemist"><p>'+words+'</p></div>'+
        '<div class="brew-bench" data-stage="ready" style="--brew-hue:'+r.hue+'deg">'+
        measure(b.divided?'Extract':'First extract',(b.divided?b.target:b.first)+' mL','first')+
        (b.divided?'<div class="brew-measure"><span class="brew-set">'+ '<img alt="" src="./chase-flask.svg">'.repeat(b.first)+'</span><strong>'+b.first+'</strong><small>Equal vials</small></div>':measure('Your pour','? mL','second'))+
        '<div class="brew-finished"><span class="brew-output'+(b.bottles>1?' is-double':'')+'">'+
        '<span class="brew-bottle"><span class="brew-vial"><i></i></span><img src="./chase-flask.svg" alt=""></span>'+
        (b.bottles>1?'<img class="brew-extra-bottle" src="./chase-flask.svg" alt="">':'')+
        '</span><small class="brew-output-label">Your vial</small></div></div>'+
        '<p class="brew-question">'+(b.divided?'Share '+b.target+' mL among '+b.first+' vials. How much in each?':'Make '+b.target+' mL. How much more?')+'</p>'+
        '<div class="brew-amounts"></div><p class="brew-feedback" role="status">'+(b.guided?'First batch · on the house':'Choose your pour.')+'</p>';
      const bench = page.querySelector('.brew-bench'), feedback = page.querySelector('.brew-feedback');
      for (const n of b.choices) button(page.querySelector('.brew-amounts'),n+' mL',async()=>{
        if (pouring || !active()) return;
        if (n !== b.answer){
          bench.dataset.stage = 'miss';
          bench.getAnimations({subtree:true}).forEach(anim=>{anim.currentTime=0;});
          feedback.textContent = n>b.answer?'It foams over. Try a smaller pour.':'Below the mark. Try a larger pour.';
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
    }
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    menu();
    dialog.showModal();
  }
  window.WillowmereBrewing = {open};
})();
