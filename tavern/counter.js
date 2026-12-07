/* A single dialog owns a visit. All coins on the tray are provisional. */
(function(root){
  'use strict';
  const L=root.MaraLedger,B=root.WillowmereInventory;
  const money=[['copper',1,9],['silver',10,10],['gold',100,11]];
  const meal=root.WillowmereHeartyMeal;
  const heartyAdvice='+2 on your next 3 Constitution saves';
  const art=i=>i==='beef'||i==='fish'?'<span aria-hidden="true" class="mc-art" data-soup="'+i+'"></span>':
    '<span aria-hidden="true" class="mc-art" style="--col:'+i%4+';--row:'+Math.floor(i/4)+'"></span>';
  const price=n=>L.amount(n).replaceAll(' copper','c').replaceAll(' silver','s').replaceAll(' gold','g').replaceAll(' + ',' ');
  const button=(act,name,cls='')=>'<button type="button" data-do="'+act+'" class="'+cls+'">'+name+'</button>';
  function open({read,save,key,getKey,back}){
    const dialog=document.querySelector('#mara-counter');
    if(dialog.open)return;
    let servicePaint;
    let tab='Cook',offer=null,counts=[0,0,0],busy=false,timer=0,revision,watch=0;
    const music=root.WillowmereBattleMusic;
    dialog.innerHTML='<div class="mc-frame"><header>'+button('leave','‹ Tavern')+'<span>The Lantern Tavern</span>'+button('sound','♪','mc-sound')+'</header>'+
      '<div class="mc-scene"><div class="mc-paint"></div><div class="mc-glow"></div><div class="mc-steam"><i></i><i></i><i></i></div><img class="mc-swat" src="./mara-hand.svg" alt=""><div class="mc-caption"><small></small><h1></h1></div></div>'+
      '<div class="mc-purse"></div><main class="mc-main"></main></div>';
    const get=s=>dialog.querySelector(s),main=get('main');
    const live=()=>dialog.open&&getKey()===key;
    const name=(kind,id)=>kind==='sell'?L.ingredients[id][0]:L.recipes[id].name;
    function soundLabel(){
      const on=music?.status().enabled;
      get('.mc-sound').textContent=on?'♫ On':'♫ Off';
      get('.mc-sound').setAttribute('aria-label',on?'Mute music':'Play music');
    }
    function title(text,scene='counter',kicker='Mara Vell',tile=null){
      dialog.classList.remove('mc-slapped');
      dialog.dataset.scene=scene;
      get('h1').textContent=text;get('small').textContent=kicker;
      const paint=get('.mc-paint');
      // Keep the already loaded counter behind the serving painting on slow connections.
      paint.style.backgroundImage='url("./mara-'+scene+'.svg")'+(scene==='service'?', url("./mara-counter.svg")':'');
      paint.style.backgroundSize=tile===null?'cover':'300% 200%';
      paint.style.backgroundPosition=tile===null?'50% 41%':(tile%3*50)+'% '+(Math.floor(tile/3)*100)+'%';
      const s=read(),wallet=L.coins(L.wealth(s));
      get('.mc-purse').innerHTML='<span aria-label="Health">♥ '+(Number.isFinite(s.hp)?s.hp:4)+' / '+(Number(s.maxHp)||4)+'</span><span>Purse &nbsp; <b>'+wallet.gold+'g</b> · '+wallet.silver+'s · '+wallet.copper+'c</span>';
      main.scrollTop=0;soundLabel();
    }
    function menu(message=''){
      clearTimeout(timer);offer=null;watch++;title('Mara’s counter');
      const s=read();revision=L.revision(s);
      const tabs='<nav aria-label="Counter menu">'+['Cook','Brew','Sell'].map(t=>'<button data-do="tab-'+t+'" aria-pressed="'+(t===tab)+'">'+t+'</button>').join('')+'</nav>';
      let rows='';
      if(tab==='Sell'){
        for(const [key,[label,value]] of Object.entries(L.ingredients)){
          const n=B.ingredientCount(s,key);
          if(n)rows+=button('sell-'+key,'<span>'+label+'<small>'+n+' in your bag</small></span><em>'+price(value)+' ›</em>','mc-row mc-sell');
        }
        if(!rows)rows='<p class="mc-note">Bring me a perch from the fishing bank.</p>';
      }else{
        for(const [id,r] of Object.entries(L.recipes)){
          if(Boolean(r.drink)!==(tab==='Brew')||(id==='pie'&&!B.ingredientCount(s,'crowMeat')&&!s.maraCounter?.recipes?.pie&&!L.serving(s,id)))continue;
          const detail=r.hearty?heartyAdvice:r.needs.map(k=>L.ingredients[k][0]).join(' + ')+' · '+
            (r.hp?'♥ '+Math.min(r.hp,Math.max(0,(s.maxHp||4)-2)):'Delivery');
          rows+=button('cook-'+id,art(r.art)+'<span>'+r.name+'<small>'+detail+'</small></span><em>'+price(r.price)+' ›</em>','mc-row');
        }
      }
      const ready=Object.entries(L.recipes).filter(([id])=>L.serving(s,id)).map(([id,r])=>button('ready-'+id,(r.drink?'Sip ':'Eat ')+r.name+' · '+L.serving(s,id),'mc-serving')).join('');
      const left=meal.remaining(s);
      main.innerHTML=tabs+(message?'<p role="status" class="mc-note">'+message+'</p>':'')+
        (left?'<p class="mc-hearty">Fortified · '+left+' Constitution '+(left===1?'save':'saves')+' left at +2</p>':'')+
        (s.testKit?'<p class="mc-note">Trading needs normal equipment.</p>'+button('kit','Turn off Test Kit','mc-wide'):'')+
        (ready?'<div class="mc-ready"><small>KEPT WARM</small>'+ready+'</div>':'')+'<div class="mc-list">'+rows+'</div>';
    }
    function select(kind,id){
      const s=read(),why=L.reason(s,kind,id);
      if(why){menu(why);return;}
      if(kind!=='sell'&&!servicePaint){
        servicePaint=new Image();
        servicePaint.src='./mara-service.svg';
      }
      offer=L.quote(s,kind,id);counts=[0,0,0];tray();
    }
    function tray(){
      const q=offer;if(!q)return;
      title(name(q.kind,q.id),'counter',q.kind==='sell'?'Sell to Mara':L.recipes[q.id].drink?'At the kettle':'At the hearth');
      const prompt=q.change?'You paid 1 gold. '+(L.recipes[q.id].drink?'Your drink':'Dinner')+' cost '+L.amount(q.price)+'. Take your change.':
        (q.kind==='sell'?'Mara offers '+L.amount(q.price)+'. Take your pay.':'Pay '+L.amount(q.price)+' for '+(L.recipes[q.id].drink?'the brew.':'the cooking.'));
      main.innerHTML='<div class="mc-trade"><h2>'+prompt+'</h2><p class="mc-rule">100 copper = 10 silver = 1 gold</p>'+
        '<div class="mc-bank">'+money.map(([label,v,i],j)=>'<button data-do="add-'+j+'" aria-label="Add one '+label+'">'+art(i)+'<span>'+label+'</span></button>').join('')+'</div>'+
        '<div class="mc-tray" aria-label="Coin tray"><small>YOUR TRAY</small><div class="mc-counts"></div></div>'+
        '<p class="mc-instruction">Tap a coin to add it. Tap the tray coin to return it.</p>'+
        '<div class="mc-actions">'+button('menu','Back')+button('confirm',q.change?'Confirm change':'Confirm amount','mc-primary')+'</div></div>';
      drawCoins();
    }
    function drawCoins(){
      const slot=get('.mc-counts');
      const hasCoins=counts.some(Boolean);
      get('[data-do="confirm"]').disabled=!hasCoins&&offer.target>0;
      if(!hasCoins){
        if(!slot.querySelector('.mc-empty'))slot.innerHTML='<span class="mc-empty">Empty tray</span>';
        return;
      }
      slot.querySelector('.mc-empty')?.remove();
      // Update each coin stack in place. Replacing the tray would drop
      // keyboard focus on every subtraction, even while that stack remains.
      for(const [j,[label,,i]] of money.entries()){
        let coin=slot.querySelector('[data-do="remove-'+j+'"]');
        if(!counts[j]){coin?.remove();continue;}
        if(!coin){
          coin=document.createElement('button');
          coin.type='button';coin.dataset.do='remove-'+j;
          coin.setAttribute('aria-label','Return one '+label);
          coin.innerHTML=art(i)+'<b></b>';
          const after=Array.from(slot.children).find(other=>Number(other.dataset.do.split('-')[1])>j);
          slot.insertBefore(coin,after||null);
        }
        const total='×'+counts[j];
        if(coin.lastElementChild.textContent!==total)coin.lastElementChild.textContent=total;
      }
    }
    function prepared(id,animate){
      const r=L.recipes[id],visit=++watch;
      offer=null;revision=L.revision(read());
      const served=()=>{
        if(!live()||visit!==watch)return;
        title(r.name,'service','Mara’s counter');
        main.innerHTML='<div class="mc-result"><div class="mc-plate">'+art(r.art)+'</div><p>'+(id==='soup'?'Wrapped for Alden, Nell or Ilya.':r.hearty?heartyAdvice+'.':'“While it’s warm.”')+'</p>'+
          (id==='soup'?button('menu','Back to menu','mc-primary'):button('eat-'+id,r.drink?'Sip the brew':r.hearty?'Eat the soup':'Eat the meal','mc-primary')+button('menu','Keep it warm','mc-text'))+'</div>';
      };
      if(!animate){served();return;}
      const tile=['salmon','stew','roast','pie','soup','brew'].indexOf(id);
      title(r.name,tile>=0?'preparation':r.drink?'kettle':'pan',r.drink?'Brewing':'Cooking',tile>=0?tile:null);
      main.innerHTML='<div class="mc-result mc-preparing"><div class="mc-plate">'+art(r.art)+'</div><p>'+r.action+'</p></div>';
      timer=setTimeout(served,2100);
    }
    async function commit(q,tender){
      if(busy||!q)return;
      busy=true;
      const visit=watch;
      const apply=()=>{
        if(!live()||visit!==watch)return {status:'cancelled'};
        const result=L.settle(read(),q,tender);
        if(result.save&&!save(result.save))return {status:'storage'};
        return result;
      };
      try{
        const result=navigator.locks?await navigator.locks.request('mara-'+key,apply):apply();
        if(!live()||visit!==watch)return;
        offer=null;
        if(result.status==='refused'){
          title('“Count again!”','counter','Deal refused');
          dialog.classList.add('mc-slapped');
          main.innerHTML='<div class="mc-result"><h2>Mara snaps her palm across your cheek.</h2><p>'+ (result.loss?'−'+result.loss+' health. ':'')+'Your purse and ingredients are safe.</p>'+button('menu','Back to menu','mc-primary')+'</div>';
        }else if(result.status==='sold'){
          title('“Fair trade.”','counter','Ingredient sold');
          main.innerHTML='<div class="mc-result"><h2>'+name('sell',q.id)+'</h2><p>Received '+L.amount(q.price)+'.</p>'+button('menu','Back to menu','mc-primary')+'</div>';
        }else if(result.status==='cooked')prepared(q.id,true);
        else if(result.status==='eaten')menu(result.hearty?'Well fed. '+heartyAdvice+'.':'Restored '+result.gain+' health.');
        else menu(result.status==='storage'?'Couldn’t save. Try again.':'The order has changed. Choose again.');
      }finally{busy=false;}
    }
    function leave(){
      if(!dialog.open)return;
      watch++;clearTimeout(timer);offer=null;dialog.close();music?.start('tavern');back();
    }
    dialog.oncancel=e=>{e.preventDefault();leave();};
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.onclick=e=>{
      const b=e.target.closest('button[data-do]');if(!b||!live())return;
      const [act,id]=b.dataset.do.split('-');
      if(act==='leave'){leave();return;}
      if(busy)return;
      if(act==='sound'){document.querySelector('#battle-music-button')?.click();soundLabel();return;}
      if(act==='kit'){const s=read();s.testKit=false;menu(save(s)?'':'Couldn’t save.');return;}
      if(act==='tab'){tab=id;menu();return;}
      if(act==='menu'){menu();return;}
      if(act==='ready'){prepared(id,false);return;}
      if(act==='eat'){
        const s=read(),q=L.quote(s,'eat',id);
        if(q&&q.revision===revision)void commit(q,0);else menu(L.reason(s,'eat',id)||'Choose your serving again.');
        return;
      }
      if(act==='cook'||act==='sell'){select(act,id);return;}
      if(!offer)return;
      if(act==='add'||act==='remove'){
        const start=b.querySelector('.mc-art').getBoundingClientRect();
        const next=Math.min(100,Math.max(0,counts[id]+(act==='add'?1:-1)));
        if(next===counts[id])return;
        const restoreBank=act==='remove'&&next===0&&b===document.activeElement;
        counts[id]=next;drawCoins();
        const destination=get('[data-do="'+(act==='add'?'remove':'add')+'-'+id+'"]');
        if(restoreBank)destination.focus({preventScroll:true});
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const to=destination.querySelector('.mc-art').getBoundingClientRect();
          const flight=document.createElement('span');
          flight.innerHTML=art(money[id][2]);flight.className='mc-flying';
          dialog.append(flight);
          const box=dialog.getBoundingClientRect();
          flight.style.left=(start.x-box.x)+'px';flight.style.top=(start.y-box.y)+'px';
          flight.firstChild.style.width=start.width+'px';
          flight.animate([{transform:'translate(0,0)'},{transform:'translate('+(to.x-start.x)+'px,'+(to.y-start.y)+'px) scale('+to.width/start.width+') rotate(12deg)'}],{duration:210,easing:'ease-out'}).onfinish=()=>flight.remove();
        }
        return;
      }
      if(act==='confirm'&&!b.disabled)void commit(offer,counts.reduce((sum,n,j)=>sum+n*money[j][1],0));
    };
    dialog.classList.remove('mc-slapped');dialog.showModal();music?.start('mara-counter');menu();
  }
  root.MaraCounter={open};
})(window);
