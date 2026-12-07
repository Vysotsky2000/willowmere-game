/* Each completed plan spends the carried wood once, together with the room change. */
(function(root){
  'use strict';
  const plans=[
    {id:'platform',name:'Pip’s raised bed',cost:2,need:'My wet boots drip on Pip’s bed. Let’s lift it.',prompt:'Pip’s frame needs 7 beams. Each beam takes 4 wooden pins. How many pins in all?',alt:'A bed frame beside a close-up of one long beam and one short wooden pin (a peg). The plan needs 7 beams with 4 pins per beam.',answers:[24,28,32],right:28,done:'Pip’s bed is up off the floor.',art:'oren-platform'},
    {id:'shelf',name:'Rope and bucket rack',cost:3,need:'Wet ropes need to hang where they can dry.',prompt:'How much weight must Oren’s rack hold?',alt:'Two buckets weigh 9 lb and 8 lb, and a wet rope weighs 7 lb.',answers:[17,21,24],right:24,done:'The ropes can dry above the floor now.',art:'oren-shelf'},
    {id:'bench',name:'Tool chest bench',cost:4,need:'A chest for my tools. And somewhere to sit.',prompt:'How many little squares of wood cover the lid?',alt:'A top view of the chest lid shows a rectangle 8 units long by 7 units wide. A single square illustrates one square unit.',answers:[48,56,60],right:56,done:'The tools stay dry in the chest. Oren has a seat for his wet boots.',art:'oren-bench'}
  ];
  const positive=v=>Number.isSafeInteger(v)&&v>0?v:0;
  const built=(save,id)=>save.story?.eastHouses?.woodwork?.[id]===true;
  const next=save=>plans.find(p=>!built(save,p.id));
  const carried=save=>Object.hasOwn(save.inventory||{},'eastRootwood')?
    positive(save.inventory.eastRootwood):Math.min(3,positive(save.story?.eastStreetWins));
  function grant(save,amount){
    if(!Number.isInteger(amount)||amount<1||amount>2)return false;
    (save.inventory||={}).eastRootwood=carried(save)+amount;
    return true;
  }
  function finish(save,id,answer){
    const p=next(save), count=carried(save);
    if(!p||id!==p.id||p.right!==answer||count<p.cost)return false;
    const work=(save.story.eastHouses||={}).woodwork||={};
    work.started=true;work[id]=true;
    (save.inventory||={}).eastRootwood=count-p.cost;
    return true;
  }
  // These are measuring diagrams, not scene art. Use the same painted
  // objects as the room, with just one example pin/square instead of a tally.
  const sceneArt=(name,x,y,w,h)=>
    '<image href="/east-village/art/'+name+'.svg" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
  const diagrams={
    platform:`${sceneArt('oren-platform',7,17,125,61)}
      <text class="plan-note" x="11" y="106">Bed frame</text>
      <path d="M118 59 L147 50" class="plan-line" stroke-dasharray="3 3"/>
      <rect x="144" y="12" width="132" height="111" rx="8" class="plan-inset"/>
      <path d="M155 51l14-10h94l-12 10v15h-96z" fill="#94664b" stroke="#d7a983"/>
      <path d="M156 51h95l12-10M251 51v15M163 57h78M178 44h67" stroke="#392a25" fill="none"/>
      <text x="155" y="33">Beam · long wood</text>
      <path d="M161 92l1-17q5-4 9 0v17q-5 5-10 0z" fill="#d0a578" stroke="#f0c797"/>
      <path d="M171 86h12" class="plan-line"/>
      <text x="187" y="90">Pin (peg)</text>
      <text class="plan-note" x="154" y="112">Short wood fastener</text>
      <text x="11" y="134">7 beams  ·  4 pins each</text>`,
    shelf:`${sceneArt('oren-shelf',8,4,91,124)}
      <path d="M97 30h18m-18 40h18m-18 40h18" class="plan-line"/>
      <rect x="113" y="12" width="164" height="111" rx="8" class="plan-inset"/>
      <g fill="#a5a59b" stroke="#d0cfc0"><path d="M125 30h22l-3 15h-16z"/><path d="M125 65h22l-3 15h-16z"/></g>
      <g stroke="#d0a578" stroke-width="2" fill="none"><ellipse cx="136" cy="104" rx="12" ry="5"/><path d="M124 104v6q12 8 24 0v-6m-20 1q8-5 16 0"/></g>
      <text x="157" y="41">Bucket · 9 lb</text>
      <text x="157" y="76">Bucket · 8 lb</text>
      <text x="157" y="112">Wet rope · 7 lb</text>
      <text class="plan-note" x="120" y="143">lb = pounds</text>`,
    bench:`${sceneArt('oren-bench',8,58,98,65)}
      <text class="plan-note" x="12" y="139">Chest bench</text>
      <rect x="126" y="37" width="107" height="79" rx="4" fill="#79553c" stroke="#d7a983"/>
      <path d="M134 56h91m-91 21h91m-91 21h91" fill="none" stroke="#b48158" opacity=".65"/>
      <path d="M126 30h107m-107-4v8m107-8v8m10 3v79m-4-79h9m-9 79h9" class="plan-line"/>
      <text x="151" y="24">8 units</text><text x="252" y="89" transform="rotate(-90 252 89)">7 units</text>
      <rect x="132" y="43" width="13.375" height="11.285" fill="#e1ae77" stroke="#f7d8aa"/>
      <path d="M138 53v71h36" class="plan-line" stroke-dasharray="3 3"/>
      <text class="plan-note" x="175" y="137">1 square</text>
      <path d="M105 75h14" class="plan-line" stroke-dasharray="3 3"/>`
  };
  function makeDiagram(plan){
    const card=document.createElement('div');
    card.className='rootwood-plan';
    card.dataset.buildingPuzzle='true';
    const drawing=document.createElementNS('http://www.w3.org/2000/svg','svg');
    drawing.setAttribute('viewBox','0 0 286 151');
    drawing.setAttribute('role','img');
    drawing.setAttribute('aria-label',plan.alt);
    drawing.dataset.plan=plan.id;
    drawing.innerHTML=diagrams[plan.id];
    card.append(drawing);
    return card;
  }
  function bind({read,write,world,routeTarget}){
    const art=p=>'/east-village/art/'+p.art+'.svg';
    const say=(text,p,choices,opts={})=>world.speak(text,art(p),choices,p.name,{speaker:'oren',...opts});
    function ask(){
      const s=read(), p=next(s), count=carried(s);
      if(!p)return say('“Dry ropes, dry paws, and no more standing to take my boots off.”',plans[2],[]);
      const choices=count>=p.cost?[['Lay out the pieces',()=>build(p)]]:[];
      if(!s.story.eastHouses?.woodwork?.started&&count<p.cost){
        choices.push(['I’ll bring wood',()=>{
          if(write(f=>{((f.story.eastHouses||={}).woodwork||={}).started=true;})){
            world.refresh();ask();
          }
        }]);
      }
      choices.push(['Not now',()=>world.hush()]);
      const supply=count>=p.cost?count+' pieces carried. This needs '+p.cost+'.':
        count+'/'+p.cost+' pieces. The roots in the lane drop usable wood.';
      say(p.need+' '+supply,p,choices);
    }
    function build(p){
      const controls=makeDiagram(p), answers=document.createElement('div'), hint=document.createElement('span');
      answers.className='house-stones';
      controls.append(answers);
      hint.className='house-puzzle-hint';hint.setAttribute('role','status');
      hint.textContent='Tap an answer. Wrong guesses cost no wood.';
      answers.append(hint);
      for(const value of p.answers){
        const button=document.createElement('button');button.type='button';button.textContent=String(value);
        button.onclick=()=>{
          if(value!==p.right){hint.textContent='That won’t fit the plan. Try another measurement.';return;}
          if(!write(f=>finish(f,p.id,value)))return;
          world.refresh();
          say(p.done,p,[['See it in the room',()=>world.showFurniture(p.id)]]);
        };
        answers.append(button);
      }
      world.speak(p.prompt,null,[],p.name,{speaker:'oren',controls});
    }
    function sides(room){
      const s=read(),p=next(s);
      if(!p||!s.story.eastHouses?.woodwork?.started)return [];
      const count=carried(s);
      return [{target:count>=p.cost?routeTarget(room,'orenHome','oren'):routeTarget(room,'street',null),
        text:count>=p.cost?'Optional: Take the wood to Oren in his cottage.':'Optional: Defeat roots in the lane for wood ('+count+'/'+p.cost+').'}];
    }
    return {offer:id=>id==='oren'?['Build with rootwood',ask]:null,sides};
  }
  root.WillowmereRootwood=Object.freeze({carried,grant,finish,built,bind});
})(globalThis);
