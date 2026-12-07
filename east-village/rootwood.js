/* Each completed plan spends the carried wood once, together with the room change. */
(function(root){
  'use strict';
  const plans=[
    {id:'platform',name:'Pip’s raised bed',cost:2,need:'The floor gets wet. Let’s lift Pip’s bed.',prompt:'The frame is 7 spans long. Each span uses 4 pegs. How many pegs?',answers:[24,28,32],right:28,done:'Pip’s bed is off the damp stone.',art:'oren-platform'},
    {id:'shelf',name:'Rope and bucket rack',cost:3,need:'Wet ropes need to hang where they can dry.',prompt:'Two buckets weigh 9 and 8 pounds. The wet rope weighs 7. Total weight?',answers:[17,21,24],right:24,done:'The ropes can dry above the floor now.',art:'oren-shelf'},
    {id:'bench',name:'Tool chest bench',cost:4,need:'A chest for my tools. And somewhere to sit.',prompt:'The lid is 8 spans long and 7 wide. How many square spans of wood cover it?',answers:[48,56,60],right:56,done:'The tools stay dry in the chest. Oren has a seat for his wet boots.',art:'oren-bench'}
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
  function bind({read,write,world}){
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
      const controls=document.createElement('div'), hint=document.createElement('span');
      controls.className='house-stones';
      hint.className='house-puzzle-hint';hint.setAttribute('role','status');
      hint.textContent='Pick a measurement. Your wood is safe if you miss.';
      controls.append(hint);
      for(const value of p.answers){
        const button=document.createElement('button');button.type='button';button.textContent=String(value);
        button.onclick=()=>{
          if(value!==p.right){hint.textContent='That won’t fit the plan. Try another measurement.';return;}
          if(!write(f=>finish(f,p.id,value)))return;
          world.refresh();
          say(p.done,p,[['See it in the room',()=>world.showFurniture(p.id)]]);
        };
        controls.append(button);
      }
      say(p.prompt,p,[],{controls});
    }
    function sides(room){
      const s=read(),p=next(s);
      if(!p||!s.story.eastHouses?.woodwork?.started)return [];
      const count=carried(s);
      return [{target:count>=p.cost?(room==='well'?'oren':room==='street'?'well':'exit'):(room==='street'?null:'exit'),
        text:count>=p.cost?'Optional: Bring your wood to Oren.':'Optional: Defeat roots in the lane for wood ('+count+'/'+p.cost+').'}];
    }
    return {offer:id=>id==='oren'?['Build with rootwood',ask]:null,sides};
  }
  root.WillowmereRootwood=Object.freeze({carried,grant,finish,built,bind});
})(globalThis);
