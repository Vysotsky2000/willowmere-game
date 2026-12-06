/* Retained authored mechanics, with the same timed shield interaction shared
 * by equipped shields. These interactions never write saves or change damage. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereLegacyEncounters=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const SHIELD_MS=11000,SCURRY_MS=245;
  function applies(id,source,testKit){
    if(testKit)return null;
    if(id==='cellar-rats'&&source==='tavern')return 'mice';
    if(id==='bellwraith'&&source==='cottage')return 'shield';
    return null;
  }
  function ringAttack(b){
    b.legacyCounter=(b.legacyCounter||0)+1;
    return (b.legacyCounter-1)%3===0;
  }
  const reduced=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function makeMouseRound(answer,options,baseTime){
    const offered=new Set(options);
    let tagged=false,finished=false,tapTime=0,tagAt=0;
    const bitten=new Set();
    return (value,now,still=false)=>{
      if(finished||!offered.has(value)||bitten.has(value))return {kind:'ignore'};
      if(value!==answer){bitten.add(value);return {kind:'nibble'};}
      if(!tagged){tagged=true;tagAt=now;tapTime=Math.max(0,now-baseTime);return {kind:'scurry'};}
      if(!still&&now-tagAt<SCURRY_MS)return {kind:'ignore'};
      finished=true;return {kind:'strike',responseMs:tapTime};
    };
  }
  function mountRats(M,host,exercise){
    const b=M.battle, options=M.numberChoices(exercise.answer);
    if(!Number.isInteger(b.legacyCheese))b.legacyCheese=3;
    if(typeof b.legacyStill!=='boolean')b.legacyStill=reduced();
    host.insertAdjacentHTML('beforeend','<div class="legacy-rats">'+
      '<p class="legacy-instructions" role="status" data-rat-status>Tag the right number, then catch that rat again.</p>'+
      '<div class="legacy-rat-lanes">'+options.map((n,i)=>
        '<div class="legacy-rat-lane" style="--rat-delay:-'+(i*.47)+'s"><button type="button" data-rat-value="'+n+'" aria-label="'+n+'">'+
        '<span class="legacy-rat-body" aria-hidden="true"></span><strong>'+n+'</strong></button></div>').join('')+'</div>'+
      '<div class="legacy-settings"><span data-rat-cheese></span><button type="button" aria-label="Keep rats still" data-rat-still></button></div></div>');
    const panel=host.querySelector('.legacy-rats'),status=panel.querySelector('[data-rat-status]');
    const cheese=panel.querySelector('[data-rat-cheese]'),toggle=panel.querySelector('[data-rat-still]');
    const choose=makeMouseRound(exercise.answer,options,root.performance.now());
    const live=()=>M.battle===b&&!b.busy&&!M.battleDone&&panel.parentNode===host;
    function render(){
      panel.classList.toggle('legacy-rats-still',b.legacyStill);
      cheese.textContent='Cheese: '+b.legacyCheese+' / 3 bites left';
      toggle.textContent=b.legacyStill?'Let rats move':'Keep rats still';
      toggle.setAttribute('aria-pressed',String(b.legacyStill));
    }
    toggle.addEventListener('click',()=>{if(live()){b.legacyStill=!b.legacyStill;render();}});
    for(const button of panel.querySelectorAll('[data-rat-value]'))button.addEventListener('click',()=>{
      if(!live())return;
      const result=choose(Number(button.dataset.ratValue),root.performance.now(),b.legacyStill);
      if(result.kind==='nibble'){
        const hadCheese=b.legacyCheese>0;
        b.legacyCheese=Math.max(0,b.legacyCheese-1);
        button.classList.add('legacy-nibbling');button.disabled=true;render();
        status.textContent=hadCheese?'That rat nibbled the cheese. Try another number.':'There’s no cheese left. Try another number.';
      }
      if(result.kind==='scurry'){
        button.classList.add('legacy-scurry');
        status.textContent='Right number. Catch the same rat once more!';
      }
      if(result.kind==='strike')M.answerCombat(button.dataset.ratValue,{responseMs:result.responseMs});
    });
    render();
  }
  function defenseQuestion(random=Math.random){
    const tens=1+Math.floor(random()*9);
    const ones=3+Math.floor(random()*7);
    const a=10*tens+ones, b=2+Math.floor(random()*(ones-1));
    return {a,b,question:a+' − '+b+' = ?',answer:a-b,kind:'Subtraction'};
  }
  function askShield(M,b,options={}){
    const host=M.$('combat-question'),exercise=options.exercise||defenseQuestion();
    const regular=options.regular===true;
    const defense=options.dodge?'dodge':'block';
    const paceLabel=options.attack?'defense':'shield';
    const limit=regular ? (options.limit || SHIELD_MS) : SHIELD_MS;
    if(typeof b.legacyUntimed!=='boolean')b.legacyUntimed=reduced();
    const choices=M.numberChoices(exercise.answer);
    host.innerHTML='<div class="legacy-shield'+(regular?' regular-shield':'')+'" data-defense="'+defense+'" data-attack="'+(options.attack||'')+'" aria-label="'+(regular?(options.dodge?'Dodge the attack':'Block the attack'):'Bellwraith shield challenge')+'">'+
      '<div class="legacy-shield-frame"><strong>'+(regular?M.esc(options.name || 'Block!'):'Raise your shield')+'</strong><p>'+M.esc(exercise.question)+'</p></div>'+
      (regular?'':'<p class="legacy-instructions" role="status">Answer correctly to block the Bellwraith’s strike.</p>')+
      '<div class="legacy-shield-answers">'+choices.map(n=>'<button type="button" data-shield-value="'+n+'">'+n+'</button>').join('')+'</div>'+
      '<div class="legacy-settings"><span aria-hidden="true" data-shield-clock></span><button type="button" data-shield-untimed>Untimed '+paceLabel+'</button></div>'+
      (regular?'<div class="shield-countdown" aria-hidden="true"><i data-shield-time></i></div>':'')+'</div>';
    const panel=host.querySelector('.legacy-shield'),clock=panel.querySelector('[data-shield-clock]'),toggle=panel.querySelector('[data-shield-untimed]');
    const track=regular?panel.querySelector('[data-shield-time]'):null;
    const buttons=[...panel.querySelectorAll('[data-shield-value]')];
    return new Promise(resolve=>{
      let last=root.performance.now(),remaining=limit,elapsed=0,done=false,timer;
      const active=()=>M.battle===b&&!M.battleDone&&panel.parentNode===host;
      function finish(result){
        if(done)return;
        done=true;root.clearInterval(timer);root.document.removeEventListener('visibilitychange',visibility);
        if(regular){
          panel.dataset.result=result;
          if(result==='blocked')options.onBlock?.(elapsed);
          if(result==='wrong'||result==='expired')options.onMiss?.(exercise.question.replace('?',String(exercise.answer)));
        }
        buttons.forEach(x=>x.disabled=true);toggle.disabled=true;resolve(result);
      }
      function display(){
        const seconds=Math.max(0,remaining)/1000;
        const urgent=regular&&!b.legacyUntimed&&remaining<=3000;
        clock.textContent=b.legacyUntimed?'No time limit':(urgent?(Math.ceil(seconds*10)/10).toFixed(1):Math.ceil(seconds))+'s remaining';
        if(regular)panel.dataset.urgent=String(urgent);
        toggle.textContent=(b.legacyUntimed?'Timed ':'Untimed ')+paceLabel;
        toggle.setAttribute('aria-label','Untimed '+paceLabel);
        toggle.setAttribute('aria-pressed',String(b.legacyUntimed));
        if(track){track.style.transform='scaleX('+(b.legacyUntimed?1:Math.max(0,remaining)/limit)+')';track.parentNode.hidden=b.legacyUntimed;}
      }
      function tick(){
        if(!active()){finish('stale');return;}
        const now=root.performance.now();
        if(!root.document.hidden){const dt=Math.max(0,now-last);elapsed+=dt;if(!b.legacyUntimed)remaining-=dt;}
        last=now;display();
        if(remaining<=0&&!b.legacyUntimed)finish('expired');
      }
      function visibility(){last=root.performance.now();}
      for(const button of buttons)button.addEventListener('click',()=>{
        if(done||root.document.hidden)return;
        tick();if(done)return;
        finish(Number(button.dataset.shieldValue)===exercise.answer?'blocked':'wrong');
      });
      toggle.addEventListener('click',()=>{
        if(done)return;
        tick();if(done)return;
        b.legacyUntimed=!b.legacyUntimed;remaining=limit;options.onPace?.(b.legacyUntimed);display();
      });
      root.document.addEventListener('visibilitychange',visibility);
      timer=root.setInterval(tick,regular?100:125);
      display();
    });
  }
  return Object.freeze({applies,ringAttack,makeMouseRound,mountRats,defenseQuestion,askShield,SHIELD_MS,SCURRY_MS});
});
