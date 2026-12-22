import {rig} from './quay.js?v=quay1';

// This page of the journal belongs to the selected hero. It never writes to
// riverBoy, the village position, the inventory or the reward counters.
export const title='What the River Keeps';
export const rooms={
  cottage:'Garden Cottage',bank:'Willow Bend',sluice:'Flooded Sluice',
  mine:'Drowned Mine',gallery:'Winch Gallery',echo:'Echo Pools',city:'Buried City',quay:'Lantern Quay'
};
export const note='The girl with the black hair said to come when I heard three knocks. I heard them tonight. Please don’t follow me.';
export const eligible=s=>!!s&&!s.testKit&&s.story?.riverBoy?.boy==='home'&&!s.story.riverBoy.rescue;
export const king=s=>s.story?.riverBoy?.crown==='told';
export const journal=s=>s.story?.riverKeeps||{version:0,room:'cottage'};
export const other=side=>side==='left'?'right':'left';
export const questions=['Who did you hear?','Why open the gate?','Why did you go?'];

const orders=[[0,1,2],[1,0,2],[0,2,1],[1,2,0],[2,0,1],[2,1,0]];
function count(goal,hint,text,answer,delta,roll){
  const values=[answer-delta,answer,answer+delta];
  return {goal,hint,text,answer,options:orders[roll%6].map(i=>values[i])};
}

// Each correct load changes the cart. Evade in between loads. Rolling the
// defence once also means that re-opening the fight never changes its sum.
export function battle(f){
  if(!f?.guard)return null;
  const {roll,beat,a,b}=f,x=[7,9,8][roll%3],side=roll%2?'left':'right';
  switch(beat){
    case 0:return count('Load the ore cart.',x+' sacks, 8 stones in each.','8 × '+x,8*x,8,roll);
    case 1:return count('Brace for the charge!',a+' links. Pull back '+b+'. How many stay out?',a+' − '+b,a-b,1,roll+1);
    case 2:return count('Hook on the second cart.','Add its 27 stones to the first load.',8*x+' + 27',8*x+27,10,roll+4);
    case 3:return {goal:'Dodge its claws!',hint:'Jump to the clear side.',text:'It swings '+side+'!',
      answer:side==='left'?'Right':'Left',options:['Left','Right']};
    case 4:return count('Send the carts down the rails!','18 stones fell out. How many hit?',
      (8*x+27)+' − 18',8*x+9,10,roll+2);
    default:return null;
  }
}

// The service walk costs the lamp's oil. Set the counterweight, then take
// the slack off the cable before going across. Incorrect loads can be reset.
export function lift(q){
  if(!q.oil||q.route)return null;
  return q.loaded?count('Wind up the slack.','63 links. Keep 38 on the drum.','63 − 38',25,10,5):
    count('Balance the side lift.','Seven buckets. Nine stones in each.','7 × 9',63,7,3);
}
const road=Object.keys(rooms);
export function allowed(q,to){
  if(q.fight||!Object.hasOwn(rooms,to))return false;
  const delta=road.indexOf(to)-road.indexOf(q.room);
  if(delta===-1)return true;
  if(delta!==1)return false;
  return !!({cottage:q.promise,bank:q.reeds,sluice:q.crossed,mine:q.route,
    gallery:q.gone,echo:q.lured,city:q.done})[q.room];
}

export function apply(s,version,e,defense,random=Math.random){
  if(!eligible(s)||!e)return false;
  const prior=journal(s);
  if(prior.version!==version)return false;
  const q={...prior},{room}=q;
  if(q.fight&&!['answer','retreat','retry'].includes(e.type))return false;
  let result=true;
  switch(e.type){
    case 'go':
      if(!allowed(q,e.to))return false;
      q.from=room;q.room=e.to;
      if(e.to==='echo'&&!q.voice)q.voice=random()<.5?'left':'right';
      break;
    case 'talk':
      if(room!=='cottage'||q.spoke)return false;
      q.spoke=true;break;
    case 'read':
      if(room!=='cottage'||!q.spoke||q.note)return false;
      q.note=true;break;
    case 'promise':
      if(room!=='cottage'||!q.note||q.promise||!['tell','ask'].includes(e.value))return false;
      q.promise=e.value;break;
    case 'prints':
      if(room!=='bank'||q.prints)return false;
      q.prints=true;break;
    case 'witness':
      if(room!=='bank'||!q.prints||!['ferry','net'].includes(e.value)||q[e.value])return false;
      q[e.value]=true;q.first??=e.value;break;
    case 'thread':
      if(room!=='bank'||q.thread||!['ferry','net'].includes(e.value)||!q[e.value])return false;
      q.thread=e.value;break;
    case 'reeds':
      if(room!=='bank'||!q.thread||q.reeds)return false;
      q.reeds=true;break;
    case 'hush':
      if(room!=='sluice'||q.hush)return false;
      q.hush=true;break;
    case 'follow':
      if(room!=='sluice'||!q.hush||q.down)return false;
      q.down=true;break;
    case 'cross':
      if(room!=='sluice'||!q.down||q.crossed||!['soft','stone'].includes(e.value))return false;
      q.crossed=e.value;break;
    case 'rill':
      if(room!=='mine'||!king(s)||q.rill||!['secret','refuse'].includes(e.value))return false;
      q.rill=e.value;break;
    case 'pin':
      if(room!=='mine'||q.route||q.pin)return false;
      q.pin=true;break;
    case 'oil':
      if(room!=='mine'||!q.pin||q.route||q.oil)return false;
      q.oil=true;break;
    case 'lift':{
      if(room!=='mine')return false;
      const task=lift(q);
      if(!task||!task.options.includes(e.value))return false;
      if(e.value!==task.answer)return 'miss';
      if(q.loaded){q.route='side';result='open';}else q.loaded=true;
      break;
    }
    case 'fight':
    case 'retry':{
      if(room!=='mine'||q.route||e.type==='retry'&&q.fight?.guard!==0)return false;
      const {a,b}=defense(random);
      q.fight={guard:3,beat:0,a,b,roll:Math.floor(random()*24)};break;
    }
    case 'answer':{
      const task=battle(q.fight);
      if(room!=='mine'||!task||!task.options.includes(e.value))return false;
      const f=q.fight={...q.fight};
      if(e.value!==task.answer)result=--f.guard?'miss':'lost';
      else if(++f.beat===5){
        q.route='rails';delete q.fight;result='won';
      }else result=f.beat%2?'hit':'safe';
      break;
    }
    case 'retreat':
      if(!q.fight)return false;
      delete q.fight;break;
    case 'ask':
      if(room!=='gallery'||q.asked!=null||!Number.isInteger(e.value)||!questions[e.value])return false;
      q.asked=e.value;break;
    case 'call':
      if(room!=='gallery'||q.asked==null||q.call)return false;
      q.call=true;break;
    case 'chase':
      if(room!=='gallery'||!q.call||q.gone)return false;
      q.gone=true;break;
    case 'tap':
      if(room!=='echo'||q.tapped)return false;
      q.tapped=true;break;
    case 'pool':
      if(room!=='echo'||!['left','right'].includes(e.value)||q[e.value])return false;
      q[e.value]=true;break;
    case 'choose':
      if(room!=='echo'||!q.tapped||q.revealed||!['left','right'].includes(e.value))return false;
      if(e.value===q.voice){q.caught=true;result='caught';}
      else if(!q[other(q.voice)])return false;
      else q.revealed=true;
      break;
    case 'mica':
      if(room!=='echo'||!q.revealed||!q.oil||q.mica)return false;
      q.mica=true;break;
    case 'lure':
      if(room!=='echo'||!q.revealed||q.lured||q.oil&&!q.mica||e.value!==q.voice)return false;
      q.lured=true;break;
    case 'weight':
    case 'unhook':
    case 'pull':
      if(!rig(q,e.type,e.value))return false;
      break;
    case 'trail':
      if(room!=='quay'||!q.bridge||q.trail)return false;
      q.trail=true;break;
    case 'watch':
      if(room!=='city'||q.done)return false;
      q.done=true;break;
    default:return false;
  }
  q.version++;
  s.story={...s.story,riverKeeps:q};
  return result;
}

export function goal(q,room=q.room){
  if(room==='cottage'){
    if(q.room!==room)return 'Resume your search in '+rooms[q.room]+'.';
    if(!q.spoke)return 'Two bowls. Where is Ned?';
    if(!q.note)return 'Look under the full bowl.';
    if(!q.promise)return 'Show Ned’s note to Toma.';
    return 'Pick up Moss’s trail at Willow Bend.';
  }
  if(room==='bank'){
    if(!q.prints)return 'Look for tracks in the wet mud.';
    if(!q.first)return 'Ask someone who was on the bank.';
    if(!q.thread)return q.net&&q.ferry?'Search the net or rope for green wool.':
      q.net?'Check the net on the willow.':'Check the ferry rope.';
    if(!q.reeds)return 'Find more green wool by the water.';
    return 'Find where the pawprints go in.';
  }
  if(room==='sluice'){
    if(!q.hush)return 'Look across the water.';
    if(!q.down)return 'Watch Ned’s hands.';
    return q.crossed?'Where do the wet tracks go?':'Cross without drawing the eels.';
  }
  if(room==='mine'){
    if(q.route)return q.route==='side'?'Take the side lift.':'Follow the rails into the mine.';
    if(q.oil)return 'Finish the lift or face the stoneback.';
    return q.pin?'Find a wheel that needs the pin.':'Get past the stoneback.';
  }
  if(room==='gallery')return q.gone?'Follow the three sets of tracks.':q.asked!=null?'Stay close. Watch Moss.':'Reach Ned before they leave.';
  if(room==='echo'){
    if(q.lured)return 'Use the path with the wet tracks.';
    if(q.revealed)return q.oil&&!q.mica?'Find a silver shard by the water.':'Lure it back to the empty pool.';
    if(!q.tapped)return 'Try Ned’s two taps on the stone ring.';
    return q[other(q.voice)]?'Choose a way. Trust what you saw.':'Compare the tracks by both pools.';
  }
  if(room==='quay')return q.trail?'Why take him deeper?':
    q.bridge?'Walk across the bridge.':'Follow the lamps to the winch.';
  return q.done?'Their light is still down there.':'Walk to the edge. Look down.';
}
