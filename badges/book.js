/* Reusable badge book. Its practice panels change only badge progress. */
(function(root){
 'use strict';
 const P=root.WillowmereBadgeProgress;
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function icon(id,cls='badge-medal'){
  const src=root.WillowmereBadgeArt?.url(id);
  return src?'<img class="'+cls+'" src="'+escape(src)+'" alt="" width="44" height="44">':'';
 }
 function study(id){
  const at=P.catalog.findIndex(x=>x.id===id);
  const picture=P.catalog[at]?.picture;
  if(picture)return '<img class="badge-study badge-study-image" src="'+escape(picture)+'" alt="" width="44" height="44">';
  return '<span aria-hidden="true" class="badge-study" style="background-position:'+((at%3)*50)+'% '+(Math.floor(at/3)*50)+'%"></span>';
 }
 function pinnedMarkup(save){
  const id=P.describe(save).pinned;
  if(!id)return '';
  const label='Favorite badge: '+escape(P.catalog.find(b=>b.id===id).name);
  return '<span class="badge-favorite" role="img" aria-label="'+label+'" title="'+label+'">'+icon(id,'badge-pin-image')+'</span>';
 }
 function mount({root:host,read,write,onExit,onMap,onChange=()=>{},name='Hero'}){
  let justEarned=[],alive=true,practice=null,riddlePractice=null,echo=null,echoIndex=0,echoUntimed,notice='';
  const item=id=>P.catalog.find(x=>x.id===id);
  const saveError='Could not save your badge changes. Try again.';
  function commit(change,onFailure){
   const s=read();
   const before=P.describe(s).pending;
   if(change(s)){
    if(write(s)===false){
     justEarned=[];onFailure?.();return read();
    }
    onChange(s);
    justEarned=P.describe(s).pending.filter(id=>!before.includes(id));
   }
   return s;
  }
  function closeEcho(){if(echo){echoUntimed=echo.battle?.legacyUntimed;echo.battle=null;}echo=null;}
  function button(label,act,attrs=''){return '<button type="button" data-badge-action="'+act+'" '+attrs+'>'+label+'</button>';}
  function recommendation(save,items){
   if(save.testKit)return null;
   const story=save.story||{};
   const enable={
    'roadwarden':true,'table-explorer':true,'sevens-scout':true,
    'friend-of-moth':story.healerDoorOpen&&!story.healerCatFreed,
    'riddlekeeper':(story.healerDoorOpen||story.healerCatFreed)&&root.WillowmereMothDialogue,
    'garden-cartographer':story.cottageComplete&&!story.alchemistWorkshopComplete,
    'bellbreaker':story.cottageBellTuned||story.cottageShadeDefeated
   };
   const priority=['roadwarden','table-explorer','sevens-scout','riddlekeeper','friend-of-moth','bellbreaker','garden-cartographer'];
   return items.filter(x=>!x.earned&&enable[x.id]).sort((a,b)=>b.count/b.goal-a.count/a.goal||priority.indexOf(a.id)-priority.indexOf(b.id))[0]||null;
  }
  function suggestion(save,x){
   const story=save.story||{},remaining=x.goal-x.count;
   const clues={
    'roadwarden':'Defeat '+(remaining===1?'one more kind':remaining+' different kinds')+' of roaming creatures. '+(onMap?'Choose Battle now on the Village Map.':'Look for roaming foes.'),
    'friend-of-moth':'Drive out the shades in the Healer’s Cottage, then return to Moth.',
    'riddlekeeper':story.healerCatFreed?'Try a fresh riddle from Alden’s notes below.':'Choose Talk to Moth, then ask for a riddle.',
    'garden-cartographer':'Find the alchemist in his workshop.',
    'bellbreaker':story.cottageShadeDefeated?'Practise blocking another heavy strike with the echo below.':'Block the Bellwraith’s heavy strikes during the fight.'
   };
   const fact=P.missing(save,x.id)[0];
   return clues[x.id]||(fact?'Try '+fact[0]+' × '+fact[1]+' next. Practise now, or answer in a battle.':x.description);
  }
  function render(){
   if(!alive)return;closeEcho();
   const save=commit(P.sync),state=P.describe(save,true);
   const fresh=state.items.filter(x=>state.pending.includes(x.id));
   const reveal=fresh.length?'<section class="badge-reveal"><div class="badge-unlock-message" role="status"><span>'+
    (fresh.length===1?'Badge unlocked':'Badges unlocked')+'</span>'+fresh.map(x=>'<strong'+(justEarned.includes(x.id)?' class="badge-first"':'')+'>'+study(x.id)+escape(x.name)+'</strong>').join('')+
    '</div>'+button('Keep exploring','dismiss-earned')+'</section>':'';
   const title='<header class="badge-book-title"><h2>Badge Book</h2><p>'+escape(typeof name==='function'?name():name)+pinnedMarkup(save)+' · '+state.items.filter(x=>x.earned).length+' / '+state.items.length+' earned</p>'+(root.WillowmereInventoryUI?button('View my showcase','showcase'):'')+'</header>';
   let body;
   if(riddlePractice){
    const progress=state.items.find(x=>x.id==='riddlekeeper'),r=riddlePractice;
    const question=escape(r.question.text.replace(/^Moth: “|”$/g,''));
    const next=r.solved?button('Next riddle','riddle-next'):
      r.question.prompts.slice(2).map((label,index)=>button(escape(label),'riddle-answer-'+index)).join('');
    body='<section class="badge-practice"><h3>Moth’s riddles</h3><p>From Alden’s notes · '+progress.count+' / 3</p>'+
      '<p><strong>'+question+'</strong></p><div class="badge-riddle-answers">'+next+'</div>'+
      '<p role="status">'+escape(notice)+'</p>'+button('Back to badges','back')+'</section>';
   }else if(practice){
    const data=item(practice),fact=P.missing(save,practice)[0];
    if(!fact||state.items.find(x=>x.id===practice).earned){practice=null;render();return;}
    const [a,b]=fact,n=a*b,values=[n,n+a,n-b].sort((x,y)=>x-y);
    body='<section class="badge-practice"><h3>'+escape(data.name)+' practice</h3><p>No XP or streak to lose. Try one of the facts you haven’t collected.</p>'+
      '<div class="badge-fact">'+a+' × '+b+' = ?</div><div class="badge-answers">'+values.map(x=>button(x,'answer-'+x)).join('')+'</div>'+
      '<p role="status">'+escape(notice)+'</p>'+button('Back to badges','back')+'</section>';
   }else{
    const recommended=recommendation(save,state.items);
    const tryNow=recommended?.id==='roadwarden'&&onMap?button('Open Village Map','roadwarden-map'):
     recommended?.kind==='Math'?button('Practise now','practice-'+recommended.id):
     recommended?.id==='riddlekeeper'&&save.story?.healerCatFreed?button('Practise now','riddle-start'):
     recommended?.id==='bellbreaker'&&save.story?.cottageShadeDefeated?button('Practise now','echo'):'';
    const next=recommended?'<section class="badge-next" aria-label="Suggested next badge"><small>Next badge to try</small><strong tabindex="-1">'+escape(recommended.name)+
     '</strong><p>'+escape(suggestion(save,recommended))+'</p><div><progress value="'+recommended.count+'" max="'+recommended.goal+
     '" aria-label="'+escape(recommended.name)+' progress"></progress><span>'+recommended.count+' / '+recommended.goal+'</span></div>'+tryNow+'</section>':'';
    const rows=state.items.map(x=>{
      const practiceable=(x.kind==='Math'&&!x.earned&&!save.testKit);
      const riddleReplay=x.id==='riddlekeeper'&&!x.earned&&!save.testKit&&save.story?.healerCatFreed&&root.WillowmereMothDialogue;
      const replay=x.id==='bellbreaker'&&!save.testKit&&save.story?.cottageShadeDefeated;
      return '<li data-badge-id="'+x.id+'" class="'+(x.earned?'earned':'locked')+'">'+(x.earned?study(x.id):icon(x.id))+
       '<div><strong>'+escape(x.name)+'</strong><small>'+escape(x.kind)+' · '+(x.earned?'Earned':x.count+' / '+x.goal)+'</small><p>'+escape(x.description)+'</p>'+
       (x.id==='sevens-scout'&&!x.earned?'<p>Try next: '+P.missing(save,x.id).slice(0,5-x.count).map(([a,b])=>a+' × '+b).join(', ')+'</p>':'')+
       (practiceable?button('Practise missing facts','practice-'+x.id):'')+
       (riddleReplay?button('Try Moth’s riddles','riddle-start'):'')+
       (replay?button('Practise with Bellwraith’s echo','echo'):'')+
       (x.earned?button(state.pinned===x.id?'Unpin':'Pin as favorite','pin-'+x.id,'aria-pressed="'+(state.pinned===x.id)+'"'):'')+'</div></li>';
    }).join('');
    body=reveal+(notice?'<p class="badge-notice" role="status">'+escape(notice)+'</p>':'')+
      (save.testKit?'<p>Test Kit is on. Badges can be viewed and pinned, but no new progress is recorded.</p>':'')+
      next+'<ul class="badge-list">'+rows+'</ul>'+button('Back to hero','exit');
   }
   host.innerHTML=title+body;justEarned=[];
  }
  async function startEcho(){
   const s=read();
   if(s.testKit||!s.story?.cottageShadeDefeated||!root.WillowmereLegacyEncounters)return;
   host.innerHTML='<div class="badge-practice"><h2>Bellwraith’s echo</h2><p>Solve the math to block. No damage, XP or loot.</p>'+
     '<div data-badge-echo-prompt></div>'+button('Back to badges','back')+'</div>';
   const panel=host.querySelector('[data-badge-echo-prompt]'),battle={id:'bellwraith',legacyUntimed:echoUntimed};
   const facts=[[6,4],[8,3],[7,5],[9,4]], [a,b]=facts[echoIndex++%facts.length];
   echo={battle,battleDone:false,$:()=>panel,creatureQuestion:()=>({question:a+' × '+b+' = ?',answer:a*b}),esc:escape,numberChoices:n=>[n+a,n,n-b].sort((x,y)=>x-y)};
   const run=echo,result=await root.WillowmereLegacyEncounters.askShield(run,battle);
   if(!alive||echo!==run||result==='stale')return;
   if(result==='blocked'){
    if(P.describe(read()).items.find(x=>x.id==='bellbreaker')?.earned)notice='Shield holds!';
    else{
     commit(P.shield);
     notice='Shield holds. One block recorded for Bellbreaker.';
    }
   }else notice=result==='expired'?'Time ran out. Practise again whenever you like.':'The echo passes through. Nothing was lost.';
   render();
  }
  function action(e){
   const action=e.target.closest?.('[data-badge-action]')?.dataset.badgeAction;
   if(!alive||!action)return;
   if(action==='showcase'){
    root.WillowmereInventoryUI?.open('hero',()=>{if(alive){render();host.querySelector('[data-badge-action="showcase"]')?.focus();}});
    return;
   }
   if(action==='roadwarden-map'){if(onMap&&!read().testKit){destroy();onMap();}return;}
   if(action==='exit'){destroy();onExit?.();return;}
   if(action==='dismiss-earned'){
    notice='';
    commit(s=>{
     const state=P.describe(s);
     if(!state.nextReveal)return false;
     let changed=false;
     for(const badge of state.items)if(badge.earned)changed=P.reveal(s,badge.id)||changed;
     return changed;
    },()=>{notice=saveError;});
    render();host.querySelector(notice?'[data-badge-action="dismiss-earned"]':'.badge-next strong')?.focus?.();return;
   }
   if(action==='back'){practice=null;riddlePractice=null;notice='';render();return;}
   if(action==='riddle-start'){
    const s=read(),kit=root.WillowmereMothDialogue,milestone=P.describe(s).items.find(x=>x.id==='riddlekeeper');
    if(!kit||s.testKit||!s.story?.healerCatFreed||milestone.earned)return;
    const session=kit.createSession(s.story.mothRiddlesSolved);
    practice=null;riddlePractice={session,question:session.ask('Tell me a riddle'),solved:false};notice='';render();return;
   }
   if(action==='riddle-next'&&riddlePractice?.solved){
    riddlePractice.question=riddlePractice.session.ask('Tell me a riddle');riddlePractice.solved=false;notice='';render();return;
   }
   if(action.startsWith('riddle-answer-')&&riddlePractice&&!riddlePractice.solved&&!read().testKit){
    const r=riddlePractice,i=Number(action.slice('riddle-answer-'.length));
    const pick=r.question.prompts.slice(2)[i];if(!Number.isInteger(i)||!pick)return;
    const result=r.session.ask(pick);
    if(result?.riddleSolved){
     const s=commit(save=>P.riddle(save,result.riddleSolved));
     if(P.describe(s).items.find(x=>x.id==='riddlekeeper').earned){riddlePractice=null;notice='Riddlekeeper earned.';}
     else{r.solved=true;notice='Correct!';}
    }else if(pick==='Riddle hint')notice=result?.text.replace(/^Moth: “|”$/g,'')||'';
    else notice='Not quite. Try again.';
    render();return;
   }
   if(action==='echo'){startEcho();return;}
   if(action.startsWith('pin-')){
    const id=action.slice(4);
    notice='';
    commit(s=>P.pin(s,P.describe(s).pinned===id?null:id),()=>{notice=saveError;});
    render();host.querySelector('[data-badge-action="'+action+'"]')?.focus?.();return;
   }
   if(action.startsWith('practice-')&&!read().testKit){
    const id=action.slice(9);if(item(id)?.kind!=='Math')return;
    practice=id;notice='';render();return;
   }
   if(action.startsWith('answer-')&&practice){
    const save=read(),fact=P.missing(save,practice)[0];
    if(save.testKit||!fact)return;
    const [a,b]=fact;
    if(Number(action.slice(7))!==a*b){notice='Not quite. Try the same fact again.';render();return;}
    const id=practice;
    let saveFailed=false;
    const result=commit(s=>P.math(s,a,b),()=>{saveFailed=true;});
    if(saveFailed){
     notice='Correct, but it did not save. Tap the answer again.';
     render();host.querySelector('[data-badge-action="answer-'+(a*b)+'"]')?.focus();return;
    }
    notice='Correct: '+a+' × '+b+' = '+a*b+'.';
    if(P.describe(result).items.find(x=>x.id===id).earned)practice=null;
    render();
   }
  }
  function destroy(){if(!alive)return;alive=false;closeEcho();host.removeEventListener('click',action);}
  host.addEventListener('click',action);render();
  return {destroy};
 }
 root.WillowmereBadgeBook=Object.freeze({mount,pinnedMarkup,study});
})(window);
