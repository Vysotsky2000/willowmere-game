/* The original rescue owns Pip and his four silver. This journal starts from
 * its receipt even on saves made before the chapter existed. No load writes. */
(function(root){
  'use strict';
  const title='The Night the Village Forgot';
  const route={
    bakery:['street','welcome','Meet Oren and Pip outside Brina’s bakery.'],
    supper:['orenHome','oren','Take Pip’s supper to Oren in his cottage.'],
    inspect:['orenHome','dogBed','Look for signs of Pip in Oren’s cottage.'],
    thread:['orenHome','thread','Catch the pale thread at Oren’s window.'],
    oil:['lampBend','oil','Follow the thread to the oil post at the culvert.'],
    boards:['lampBend','boards','Mend the flooded walk by the ferry steps.'],
    toad:['lampBend','toad','Drive the Briar Toad off the new boards.'],
    search:['lampHouse','tools','Find the lamplighter’s trail inside his house.'],
    thief:['lampHouse','shuttersLight','Open the shutters. Free Oren’s memory.'],
    return:['orenHome','oren','Bring the memory back to Oren’s cottage.'],
    sella:['street','sella','Show the ledger page to Sella at the Bell workshop.'],
    sounding:['depth','sunrise','Take Sella’s fork to the sounding plate below the well.'],
    finished:['street',null,'The compass points below the Third Arch.']
  };
  const order=Object.keys(route);
  const evidence={
    dogBed:['Pip’s bed','Oren’s old blanket smells of woodsmoke. Pip knows it.','dog-bed'],
    wetRope:['Pip’s lead','A little brass tag on the lead reads “Pip”.','empty-lead'],
    scratches:['The scratched door','Three low scratches. Pip’s paw fits every mark.','door-scratches'],
    tools:['Lamp tools','A brass key fits the shutters. Someone hid it in the wick shears.'],
    drawer:['Open drawer','Someone tore through the oil bottles. A pale thread leads to the ledger.'],
    ledger:['14 Frostfall · Lamp book','“The girl with the brass compass asked me to light the well steps. I left her tuning fork with Sella.”']
  };
  const tasks={inspect:['dogBed','wetRope','scratches'],search:['tools','drawer','ledger']};
  function stage(save){
    const s=save?.story;
    if(s?.eastHouses?.dog!=='home')return null;
    return order.includes(s.pipNight?.stage)?s.pipNight.stage:'bakery';
  }
  const reached=(s,step)=>order.indexOf(stage(s))>=order.indexOf(step);
  const seen=(s,id)=>s?.story?.pipNight?.found?.[id]===true;
  const forgotten=s=>reached(s,'inspect')&&!reached(s,'sella');
  const bendOpen=s=>reached(s,'oil');
  const houseOpen=s=>reached(s,'search');
  function advance(s,step,id){
    if(stage(s)!==step||step==='finished'||!order.includes(step))return false;
    const group=tasks[step];
    if(group&&(!group.includes(id)||seen(s,id)))return false;
    const n=s.story.pipNight||={};
    if(group){
      (n.found||={})[id]=true;
      if(!group.every(item=>seen(s,item))){n.stage=step;return true;}
    }
    delete n.work;
    n.stage=order[order.indexOf(step)+1];
    return true;
  }
  function purpose(s){
    if(reached(s,'sella'))return 'Pip is home. Oren remembers him.';
    if(stage(s)==='return')return 'Oren’s memory is free.';
    if(forgotten(s))return 'Find what stole Oren’s memory.';
    if(stage(s)==='bakery')return 'Pip is safe. Brina wants to thank you.';
    return 'Brina saved a bowl of stew for Pip.';
  }
  function guidance(s,room){
    const step=stage(s);
    if(!step||step==='finished'||(step==='sounding'&&!s.story.eastSunriseFreed))return null;
    let [where,target,objective]=route[step];
    if(step==='sounding'){
      if(room==='well')return {target:'down',objective:'Take the well steps to the sounding plate.',goal:purpose(s),night:true};
      if(room==='depth')return {target,objective:'Touch the fork to the plate’s third cut.',goal:purpose(s),night:true};
    }
    const group=tasks[step];
    if(group){
      target=group.find(id=>!seen(s,id));
      if(room===where)objective='Inspect '+evidence[target][0].replace(/^The /,'the ')+'.';
      if(room===where&&step==='search')objective={
        tools:'Check the lamp tools.',drawer:'Look in the open drawer.',ledger:'Read the ledger on the desk.'
      }[target];
    }
    if(where!==room){
      if(room==='street'){
        target=where==='orenHome'?'well':where==='depth'?'publicWell':'river';
        if(target==='publicWell')objective='Carry the fork to the Well workroom by Oren’s cottage.';
        if(target==='river')objective='Take the culvert steps to the lower lane.';
      }else if(room==='lampBend'&&where==='lampHouse'){
        target='lampDoor';objective='Climb the ferry steps to the lamplighter’s door.';
      }else{
        target='exit';
        if(where==='street'&&room!=='lampBend'&&room!=='depth')objective='Step outside. '+objective;
        if(room==='depth')objective='Climb to the Well workroom. '+objective;
        if(room==='lampHouse'||room==='lampBend')objective='Go back to Blackwater Row. '+objective;
      }
    }
    return {target,objective,goal:purpose(s),night:true};
  }
  function mapGuide(save,guide){
    const step=stage(save);
    if(!step||step==='finished'||(step==='sounding'&&!save.story.eastSunriseFreed)||!guide.houses.some(h=>h.id==='eastVillage'&&h.enter))return null;
    return {...guide,next:'eastVillage',purpose:title,discovery:purpose(save),
      objective:'East Village · '+route[step][2],
      houses:guide.houses.map(h=>({...h,current:h.id==='eastVillage'}))};
  }
  function notes(s){
    if(!stage(s))return [];
    const lines=['Pip came home safe.'];
    if(reached(s,'supper'))lines.push('Oren held Pip outside Brina’s bakery.');
    if(reached(s,'inspect'))lines.push('At supper, Oren did not know his own dog.');
    for(const id of tasks.inspect)if(seen(s,id))lines.push(evidence[id][1]);
    if(bendOpen(s))lines.push('A silver thread slipped out of the window toward the culvert on Blackwater Row.');
    if(reached(s,'boards'))lines.push('Seven lamps lit the lane to the ferry steps.');
    if(reached(s,'toad'))lines.push('The planks hold above the flood.');
    for(const id of tasks.search)if(seen(s,id))lines.push(evidence[id].join(' · '));
    if(reached(s,'thief'))lines.push('The thief hid in the shutters with Oren’s memory.');
    if(reached(s,'sella'))lines.push('Oren called Pip by name. They are together again.');
    if(stage(s)==='sounding')lines.push('Sella gave me the girl’s fork. Look for three cuts on the plate in the First Sounding below the well.');
    if(reached(s,'finished'))lines.push('The girl’s tuning fork rang at the third cut. Her compass pointed down below the Third Arch.');
    return lines;
  }
  root.WillowmerePipNight=Object.freeze({title,stage,reached,seen,forgotten,bendOpen,houseOpen,advance,guidance,mapGuide,notes,evidence,tasks});
})(globalThis);
