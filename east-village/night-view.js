/* Illustrated beats, optional journal and hands-on supply work. */
(function(root){
  'use strict';
  const trail=root.WillowmerePipNight;
  const art=name=>'/east-village/art/'+name+'.svg';
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  function make(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  }
  function button(text,action,cls){
    const b=make('button',cls,text);
    b.type='button';
    b.onclick=()=>{if(b.isConnected&&!b.disabled)action();};
    return b;
  }
  function panel(name,cls){
    const d=make('dialog','pip-panel '+cls);
    d.setAttribute('aria-label',name);
    document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});
    d.showModal();
    return d;
  }
  function picture(name,alt){
    const img=make('img','pip-picture');
    img.src=art(name);img.alt=alt;
    return img;
  }
  // Use the real two-frame terrier at the actual door before cutting to the
  // hand-painted embrace. The candle scene leaves a gap between dog and man.
  function approach(d,id){
    const bakery=id==='homecoming',lost=id==='forgotten';
    const stage=make('div','pip-approach');
    stage.dataset.place=bakery?'bakery':'cottage';
    const man=picture('oren-standing','Oren waits at the door.');
    man.className='pip-keeper';
    const pup=make('span','pip-terrier');
    stage.append(man,pup);
    d.append(stage);
    const start=performance.now();
    function run(now){
      if(!d.open||!stage.isConnected)return;
      const t=Math.min(1,(now-start)/1320);
      const progress=1-(1-t)**2;
      const x=lost?2+32*progress:2+51*progress;
      pup.style.left=x+'%';
      pup.style.backgroundPositionX=t<.82&&Math.floor(t*11)%2?'100%':'0';
      if(t===1){
        if(lost)stage.classList.add('pip-waits');
        setTimeout(()=>stage.remove(),lost?850:220);
        return;
      }
      requestAnimationFrame(run);
    }
    requestAnimationFrame(run);
  }
  function scene(id,stolen=false,replay=false,{onHearth}={}){
    const scenes={
      homecoming:['pip-homecoming','Brina’s bakery','Oren','You brought him home. Thank you.','Oren kneels as Pip leans against him. Brina smiles in the doorway.'],
      forgotten:['pip-forgotten','Oren’s cottage','Oren','Why is there a dog in my house?','Pip looks up. Oren holds a candle beside the empty bed, lead and wet pawprints.'],
      glimpse:['culvert-glimpse','Blackwater Row','You',stolen?'I know that thread. It stole my memory of my sister’s face.':'A Memory Thief. It took Oren’s memory of Pip.','A pale thread leads to a long-fingered Shade under the arch.'],
      released:['pip-homecoming','A memory set free','You','There you are. Both of you.','The broken image of Pip and Oren is whole again.'],
      remembered:['pip-remembered','Oren’s cottage','Oren','Pip! You stayed.','Oren kneels and holds Pip in his blanket. Pip closes his eyes.']
    };
    const [file,place,who,line,alt]=scenes[id];
    const d=panel(place,'pip-scene');
    d.dataset.beat=id;
    const wrap=make('div','pip-painting');
    wrap.append(picture(file,alt));
    if(id==='released'&&!quiet.matches){
      for(let i=0;i<5;i++){
        const piece=picture(file,'');
        piece.style.setProperty('--sliver',i);
        piece.className='pip-sliver';
        wrap.append(piece);
      }
    }
    const foot=make('footer'),speaker=make('small','',who),words=make('p','',line);
    words.setAttribute('role','status');
    const actions=make('div','pip-responses');
    const close=()=>d.close();
    function next(person,text,label){
      d.querySelector('.pip-approach')?.remove();
      speaker.textContent=person;words.textContent=text;
      actions.replaceChildren(button(label,close));
    }
    const exit={homecoming:'Take Pip’s supper',forgotten:'Look around',remembered:'Stay a moment',released:'Return to Oren',glimpse:'Follow the thread'};
    if(id==='homecoming')actions.append(button('Talk to Brina',()=>next('Brina','Take this to Oren’s cottage tonight. Pip loves my stew.','Take Pip’s supper'),'pip-optional'));
    if(id==='glimpse'&&stolen)actions.append(button('What else?',()=>next('You','I still don’t know why I came here. But I can help Oren.','Follow the thread'),'pip-optional'));
    if(id==='remembered'&&!replay&&onHearth)actions.append(button('Sit with Pip',()=>{close();onHearth();}));
    actions.append(button(replay?'Close':id==='remembered'&&onHearth?'Continue':exit[id],close,onHearth?'pip-optional':undefined));
    foot.append(speaker,words,actions);
    d.append(wrap,make('header','',place),foot);
    if(!quiet.matches&&!replay&&['homecoming','forgotten','remembered'].includes(id))approach(d,id);
    if(id==='glimpse'||id==='forgotten')wrap.append(make('i','pip-wisp'));
    if(replay)d.append(button('Skip',close,'pip-skip'));
    actions.lastChild.focus({preventScroll:true});
  }
  function hearth(pick,keep){
    const d=panel('By Oren’s fire','pip-scene');
    d.dataset.beat='hearth';
    const wrap=make('div','pip-painting');
    wrap.append(picture('homes/pip-asleep','Pip rests safely by the hearth.'));
    const foot=make('footer'),speaker=make('small','','Oren'),words=make('p');
    const actions=make('div','pip-responses');
    words.setAttribute('role','status');
    const close=()=>d.close();
    const lines={
      blanket:'His old blanket. He kept my place warm, even when I didn’t know him.',
      hand:'He knows your hand now, too. I’m glad he has you to remember.'
    };
    function ending(id){
      words.textContent=lines[id];
      actions.replaceChildren(button('Continue',close));
      actions.firstChild.focus({preventScroll:true});
    }
    function choose(id){
      if(!keep(id)){words.textContent='That moment couldn’t be saved. Try again.';return;}
      ending(id);
    }
    foot.append(speaker,words,actions);d.append(wrap,make('header','','By Oren’s fire'),foot);
    if(pick){ending(pick);return;}
    words.textContent='When I’d forgotten his name, he still slept by my boots.';
    actions.append(button('Set out his blanket',()=>choose('blanket')),button('Hold out your hand',()=>choose('hand')));
    foot.append(button('Maybe later',close,'pip-optional'));
    actions.firstChild.focus({preventScroll:true});
  }
  function journal(save,room,next){
    const d=panel('Journal','pip-book');
    const guide=trail.guidance(save,room)||next;
    d.append(make('small','','Journal'),make('h2','',trail.title));
    if(guide)d.append(make('strong','',guide.goal+' '+guide.objective));
    const notes=make('ol');
    const lines=trail.notes(save);
    if(trail.reached(save,'sella')){
      const pick=save.story.pipNight?.hearth;
      if(pick==='blanket')lines.push('I put Pip’s blanket by the fire. Oren said Pip had kept his place warm.');
      if(pick==='hand')lines.push('I held out my hand. Pip nudged it, then settled by Oren’s boots.');
    }
    for(const line of lines.reverse())notes.append(make('li','',line));
    d.append(notes);
    const actions=make('div','pip-responses');
    for(const [phase,id,title] of [['supper','homecoming','Bakery'],['inspect','forgotten','Candle'],['oil','glimpse','Culvert'],['sella','remembered','Pip']]){
      if(trail.reached(save,phase))actions.append(button(title,()=>scene(id,save.story.compassMemoryTaken,true),'pip-optional'));
    }
    d.append(make('small','','See the memories again'),actions,button('Close journal',()=>d.close()));
  }
  function ledger(){
    const d=panel('Lamplighter’s ledger','pip-book pip-ledger');
    const img=make('img');
    img.src='/shop/compass-girl-memory-v1.svg';img.alt='The girl and the hinged brass compass.';
    d.append(img,make('small','','Lamplighter’s ledger'),make('h2','','14 Frostfall'),
      make('p','','“Mended one lamp for the girl with the brass compass. She asked me to light the well steps.”'));
    const note=button('Turn the page',()=>{
      d.querySelector('p').textContent='“I left her tuning fork with Sella at the Bell workshop.”';
      note.replaceWith(button('Keep the page',()=>d.close()));
    });
    d.append(note);
  }
  function supplies(id,work,saveWork,finish,after){
    const oil=id==='oil',title=oil?'Seven cold lanterns':'The flooded walk';
    const d=panel(title,'pip-book pip-work');
    const instruction=make('p'),field=make('div','pip-material'),picks=make('div','pip-numbers');
    const status=make('p','pip-status');
    status.setAttribute('role','status');
    const exit=button('Step back',()=>d.close(),'pip-optional');
    d.append(make('small','','Blackwater Row'),make('h2','',title),instruction,field,status,picks,exit);
    let selected=work?.used?.slice()||[];
    const stock=oil?[0,0,5,8,8,8,8]:[7,9,5,6];
    const total=oil?37:18;
    const missing=()=>total-selected.reduce((sum,i)=>sum+stock[i],0);
    function answer(){
      instruction.textContent=oil?'Each lamp takes 8 measures of oil. We have 19. How many more?':
        'Six spans, 7 feet each. 24 feet are dry. How many feet need boards?';
      const still=picture(oil?'bend/base':'bend/ferrySteps',oil?'An unlit lamp by the culvert.':'The steps beyond the flood.');
      field.append(still,make('strong','',oil?'7 × 8 − 19':'6 × 7 − 24'));
      status.textContent=oil?'Choose the missing oil.':'Choose the missing length.';
      for(const n of oil?[27,37,45]:[28,16,18]){
        picks.append(button(String(n),()=>{
          if(n!==total){status.textContent=oil?'First find 7 × 8. Take 19 away.':'First find 6 × 7. Take 24 away.';return;}
          if(saveWork([]))arrange();
          else status.textContent='Couldn’t save. Try again.';
        }));
      }
    }
    function place(i){
      if(!stock[i]||selected.includes(i)||!d.open)return;
      const remaining=missing()-stock[i];
      if(remaining<0||(!oil&&remaining>0&&remaining<5)){
        status.textContent='That leaves a gap. Try a different set of three.';
        return;
      }
      if(remaining===0){
        if(!finish()){status.textContent='Couldn’t save. Try again.';return;}
        d.close();after();return;
      }
      const updated=selected.concat(i);
      if(!saveWork(updated)){status.textContent='Couldn’t save. Try again.';return;}
      selected=updated;arrange();
    }
    function arrange(){
      field.replaceChildren();picks.replaceChildren();
      field.className='pip-material '+(oil?'pip-oil':'pip-planks');
      instruction.textContent=oil?'Tap each cold lamp to pour from the can.':'Lay three planks. Tap each one to fit it across the water.';
      status.textContent=missing()+(oil?' measures left':' feet still open');
      stock.forEach((n,i)=>{
        const full=!n||selected.includes(i);
        const el=button(oil?(full?'Full':n===5?'3 / 8':'0 / 8'):n+' ft',()=>place(i));
        el.disabled=full;
        el.setAttribute('aria-label',oil?'Lamp '+(i+1)+(full?' full':' pour '+n):'Lay '+n+' feet');
        field.append(el);
      });
      if(!oil){
        const meter=make('div','pip-span');
        for(const i of selected){
          const board=make('span','',stock[i]+' ft');
          board.style.width=100*stock[i]/total+'%';meter.append(board);
        }
        field.prepend(meter);
        picks.append(button('Lift planks',()=>{if(saveWork([])){selected=[];arrange();}},'pip-optional'));
      }
    }
    if(work)arrange();else answer();
  }
  root.WillowmereNightView={scene,hearth,journal,ledger,supplies};
})(window);
