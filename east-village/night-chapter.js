/* All writes go through the chapter's selected-profile transaction. The
 * illustrated views have no localStorage access, including on a replay. */
(function(root){
  'use strict';
  const trail=root.WillowmerePipNight;
  const view=root.WillowmereNightView;
  const art=name=>'/east-village/art/'+name+'.svg';
  const lanterns={oil:'Fill the seven lamps',boards:'Inspect the flooded walk',toad:'Cross the boards',
    shuttersLight:'Turn the shutters',thread:'Catch the thread'};
  function bind({read,write,world,pause,active}){
    const step=()=>trail.stage(read());
    const first=(id,phase)=>step()===phase&&trail.tasks[phase].includes(id);
    function progress(before,id){
      if(!write(s=>trail.advance(s,before,id)))return false;
      world.refresh();
      return true;
    }
    function label(id){
      const phase=step();
      if(!phase)return null;
      if(id==='welcome'&&phase==='bakery')return 'Meet Pip at the bakery';
      if(id==='thread'&&phase==='thread')return lanterns[id];
      if(id==='river'&&trail.bendOpen(read()))return 'Take the culvert steps';
      if(id==='lampDoor'&&trail.houseOpen(read()))return 'Enter the lamplighter’s house';
      if((id===phase&&['oil','boards','toad'].includes(id))||(id==='shuttersLight'&&phase==='thief'))return lanterns[id];
      if(phase==='sounding'&&id==='sunrise'&&read().story.eastSunriseFreed)return 'Sound the third cut';
      if(phase==='sella'&&id==='sella')return 'Show Sella the ledger';
      if(id==='oren'&&phase==='supper')return 'Bring Pip’s supper';
      if(id==='oren'&&phase==='return')return 'Give Oren his memory';
      if((trail.tasks.search.includes(id)&&trail.houseOpen(read()))||
        (trail.tasks.inspect.includes(id)&&trail.forgotten(read())))return trail.evidence[id][0];
      return null;
    }
    function fight(phase){
      if(step()!==phase||!active())return;
      let closed=false,paid=false;
      pause(true);
      const opened=root.WillowmereEastCombat.open({kind:phase,save:read(),
        onWin(){
          if(closed||!active())return false;
          if(!paid)paid=progress(phase);
          return paid?{memory:phase==='thief'}:false;
        },
        onLeave(){
          if(closed)return;
          closed=true;
          pause(false);
          if(!active())return;
          if(!paid)world.speak(phase==='toad'?'The boards still hold. You can try again.':'The lamps are still lit. Try the shutters again.');
          else if(phase==='toad')world.speak('Claw marks lead up the steps to the lamplighter’s door.');
          else view.scene('released');
        }
      });
      if(!opened)pause(false);
    }
    function inspect(id){
      const [title,line,name]=trail.evidence[id];
      const phase=step();
      if((first(id,'inspect')||first(id,'search'))&&!trail.seen(read(),id)&&!progress(phase,id))return;
      if(id==='ledger'){
        view.ledger();
        return;
      }
      const options=[];
      if(step()==='thread')options.push(['The window',()=>world.hush()]);
      world.speak(line,name?art('homes/'+name):null,options,title,{speaker:id});
    }
    function hearth(){
      if(!active()||!trail.reached(read(),'sella'))return;
      world.hush();
      const allowed=id=>id==='blanket'||id==='hand';
      const last=read().story.pipNight?.hearth;
      view.hearth(allowed(last)?last:null,pick=>write(s=>{
        if(!allowed(pick)||!trail.reached(s,'sella')||allowed(s.story.pipNight.hearth))return false;
        s.story.pipNight.hearth=pick;
        return true;
      }));
    }
    function action(id){
      if(!label(id))return false;
      world.hush();
      const phase=step();
      switch(id){
        case 'welcome':
          if(progress('bakery'))view.scene('homecoming');
          break;
        case 'oren':
          if(progress(phase))view.scene(phase==='return'?'remembered':'forgotten',false,false,phase==='return'?{onHearth:hearth}:undefined);
          break;
        case 'thread':
          if(progress(phase))view.scene('glimpse',read().story.compassMemoryTaken);
          break;
        case 'river':world.moveToRoom('lampBend');break;
        case 'lampDoor':world.moveToRoom('lampHouse');break;
        case 'oil':case 'boards':
          view.supplies(id,read().story.pipNight.work,used=>write(s=>{
            if(trail.stage(s)!==phase)return false;
            s.story.pipNight.work={id,used};
          }),()=>progress(phase),()=>{
            if(!active()||!trail.stage(read()))return;
            world.speak(id==='oil'?'The lights drive it back. Follow the lamps to the flooded walk.':
              'The boards hold. A Briar Toad climbs out of the water.');
          });
          break;
        case 'toad':case 'shuttersLight':fight(phase);break;
        case 'sunrise':
          if(progress(phase))world.speak('The third cut rings. Her compass points down, below the Third Arch.',art('homes/sounding-plate'),null,'The First Sounding');
          break;
        case 'sella':
          if(progress(phase))world.speak('The girl with the brass compass left this fork. She said the stone under the well was humming.',art('homes/still-bells'),[
            ['Listen',()=>world.speak('Three notes from the well. Look for three cuts on the plate below.',art('homes/sounding-plate'),null,'Sella',{speaker:'sella'})]],'Sella',{speaker:'sella',discovery:true});
          break;
        default:inspect(id);
      }
      return true;
    }
    function talk(choices){
      if(!trail.forgotten(read())&&!trail.reached(read(),'sella'))return false;
      const restored=trail.reached(read(),'sella');
      const byFire=restored?[['Sit with Pip',hearth]]:[];
      if(restored&&root.WillowmerePipFetch){
        byFire.push(['Play fetch',()=>root.WillowmerePipFetch.open({
          active:()=>active()&&trail.reached(read(),'sella'),pause
        })]);
      }
      const about=restored?'He still steals my blanket. I’ll let him keep it.':'He keeps resting his chin on my boot. I wish I knew why.';
      const rest=choices.filter(c=>c[2]!=='dog'&&(restored||!c[0].includes('black-haired')));
      world.speak(restored?'Pip! Come sit by the fire.':'He can stay. It’s cold outside.',null,[
        [restored?'How is Pip?':'Will he be all right?',()=>world.speak(about,art(restored?'homes/pip-asleep':'pip-forgotten'),null,'Oren')],...byFire,...rest
      ],'Oren, the well keeper',{speaker:'oren'});
      return true;
    }
    return {action,label,talk,step};
  }
  root.WillowmereNightChapter=Object.freeze({bind});
})(globalThis);
