import {start,answer} from './duel.js?v=toma1';

// One small, optional record in the existing character. Neither campaign
// completion nor Pip's story is a prerequisite. No writes on inspection.
export const rooms={
  ledge:'Dry Ledge',market:'Spool Market',court:'Chain Court',
  cut:'Salt Cut',nest:'Boat Nest',well:'Mirror Well'
};
export const ways={
  ledge:['market'],market:['ledge','court','cut'],court:['market'],
  cut:['market','nest','well'],nest:['cut'],well:['cut']
};
export const calls=['Low','High','High','Low'];
export const drips=[1,4];
export const still=q=>drips.every(i=>q.cups?.includes(i));
export const lead=q=>q.boy==='walking';
export const freed=q=>['thread','awake','walking','bank','inside','home'].includes(q.boy);
export const knows=q=>q.crown==='told';
export const openWell=q=>knows(q)&&(q.boy==='promise'||freed(q));
// Only new starts carry this field. Every released river save already
// accepted Toma’s request, including old saves partway through the taps.
export const first=()=>({version:0,room:'bank',boy:'lost',crown:'none',rescue:'rats'});
export function journal(save) {
  return save?.story?.riverBoy||first();
}
export function allowed(q,to) {
  if(q.fight||!ways[q.room]?.includes(to))return false;
  if(to==='court'&&q.crown!=='agreed')return false;
  if(to==='well'&&!openWell(q))return false;
  if(lead(q)&&!['market','ledge','cut'].includes(to))return false;
  return true;
}

// The caller supplies a fresh snapshot of the selected slot for every action.
// Do not mutate the slot or increment a reward for a stale callback.
export function apply(save,expected,event,defense,random) {
  if(!save||save.testKit||!event)return false;
  const old=journal(save);
  if(old.version!==expected||(!old.version&&event.type!=='challenge'))return false;
  if(old.rescue==='rats'&&!['challenge','retry','answer','flee'].includes(event.type))return false;
  if(old.rescue==='safe'&&event.type!=='accept')return false;
  const q={...old}, {room,boy,crown}=q;
  let result=true;
  if(q.fight&&!['answer','flee','retry'].includes(event.type))return false;
  switch(event.type){
    case 'accept':
      if(room!=='bank'||q.rescue!=='safe')return false;
      delete q.rescue;
      break;
    case 'dive':
      if(room!=='bank'||boy==='bank'||boy==='inside'||(!q.rope&&event.bed!==true))return false;
      q.room='ledge';q.from='bank';q.rope=true;
      break;
    case 'swimUp':
      if(room!=='ledge')return false;
      q.room='bank';delete q.from;
      if(lead(q))q.boy='bank';
      break;
    case 'go':
      if(!allowed(q,event.to))return false;
      q.from=room;q.room=event.to;
      break;
    case 'agree':
    case 'decline':
      if(room!=='market'||!['none','declined'].includes(crown))return false;
      q.crown=event.type==='agree'?'agreed':'declined';
      break;
    case 'crown':
      if(room!=='market'||crown!=='won')return false;
      q.crown='told';
      break;
    case 'feed':
      if(room!=='market'||q.fed||event.total!==7*8)return false;
      q.fed=true;
      break;
    case 'call': {
      if(room!=='cut'||q.called||!calls.includes(event.note))return false;
      const step=q.notes||0;
      q.notes=event.note===calls[step]?step+1:0;
      result=q.notes?'note':'miss';
      if(q.notes===calls.length){delete q.notes;q.called=true;result='called';}
      break;
    }
    case 'find':
      if(room!=='nest'||boy!=='lost')return false;
      q.boy='waiting';
      break;
    case 'help':
      if(room!=='nest'||boy!=='waiting')return false;
      q.boy='promise';
      break;
    case 'cup':
      if(room!=='well'||boy!=='promise'||!knows(q)||!drips.includes(event.slot)||
        q.cups?.includes(event.slot))return false;
      q.cups=[...(q.cups||[]),event.slot];
      break;
    case 'challenge':
    case 'retry': {
      const rats=room==='bank'&&q.rescue==='rats';
      const king=room==='court'&&crown==='agreed';
      const thief=room==='well'&&boy==='promise'&&knows(q)&&still(q);
      if((!rats&&!king&&!thief)||(event.type==='retry'&&q.fight?.guard!==0))return false;
      q.fight=start(rats?'rats':king?'king':'thief',q.fed,defense,random);
      break;
    }
    case 'flee':
      if(!q.fight)return false;
      delete q.fight;
      break;
    case 'answer': {
      if(!q.fight)return false;
      const f=q.fight={...q.fight};
      result=answer(f,event.value);
      if(!result)return false;
      if(result==='won'){
        if(room==='bank'&&q.rescue==='rats'&&f.kind==='rats')q.rescue='safe';
        else if(room==='court'&&crown==='agreed'&&f.kind==='king')q.crown='won';
        else if(room==='well'&&boy==='promise'&&knows(q)&&still(q)&&f.kind==='thief')q.boy='thread';
        else return false;
        delete q.fight;
      }
      break;
    }
    case 'restore':
      if(room!=='nest'||boy!=='thread')return false;
      q.boy='awake';
      break;
    case 'escort':
      if(room!=='nest'||boy!=='awake')return false;
      q.boy='walking';
      break;
    case 'arrive':
      if(room!=='bank'||boy!=='bank')return false;
      q.boy='inside';
      break;
    case 'knock':
      if(room!=='bank'||boy!=='inside'||q.knocks>=2)return false;
      q.knocks=(q.knocks||0)+1;
      break;
    case 'reply':
      if(room!=='bank'||boy!=='inside'||q.knocks!==2)return false;
      q.boy='home';
      save.xp=(Number(save.xp)||0)+8;
      save.silver=(Number(save.silver)||0)+3;
      break;
    default:return false;
  }
  q.version++;
  save.story={...save.story,riverBoy:q};
  return result;
}

// Resolve the nearest actual doorway, including on detours or reverse trips.
export function goal(q) {
  if(q.fight)return [q.fight.kind,q.fight.guard?'Watch your foe.':'Try again or step back.'];
  const {room,boy,crown}=q;
  if(room==='bank'){
    if(q.rescue==='rats')return ['rats','Drive the rats away from Toma.'];
    if(q.rescue==='safe')return ['toma','Ask Toma at Garden Cottage.'];
    if(boy==='bank')return ['cottage','Take Ned to Garden Cottage.'];
    if(boy==='inside')return ['toma','Talk to Toma inside Garden Cottage.'];
    return ['float','Swim from the red float.'];
  }
  if(lead(q)){
    if(room==='ledge')return ['up','Take Ned up the rope.'];
    const to={nest:'cut',cut:'market',market:'ledge'}[room];
    return [to,'Lead Ned to '+rooms[to]+'.'];
  }
  if(room==='ledge')return ['market',boy==='home'?'Visit the rats or swim up.':'Follow the lanterns to Spool Market.'];
  if(room==='court')return crown==='won'?['market','Go back to Rill in Spool Market.']:['king','Face King Rusk on the steps.'];
  if(room==='market'){
    if(crown==='won')return ['rill','Take the crown to Rill.'];
    if(crown==='agreed')return ['court','Find King Rusk in Chain Court.'];
    if(crown==='none'||(!knows(q)&&boy==='promise'))return ['rill','Ask Rill about the tunnels.'];
    if(boy==='home')return ['ledge','Leave by the Dry Ledge.'];
    return ['cut','Take the green tunnel to Salt Cut.'];
  }
  if(room==='cut'){
    if(boy==='home')return ['market','Return to Spool Market.'];
    if(boy==='promise')return knows(q)?['well','Go right to Mirror Well.']:['market','Go back to Rill in Spool Market.'];
    return ['nest',boy==='thread'?'Take the memory to Boat Nest.':'Try Boat Nest on the left.'];
  }
  if(room==='nest'){
    if(boy==='lost')return ['ned','Look at the boy’s boat.'];
    if(boy==='waiting')return ['ned','Ask Ned how you can help.'];
    if(boy==='thread')return ['ned','Give Ned his memory.'];
    if(boy==='awake')return ['ned','Ask Ned to walk with you.'];
    return ['cut',boy==='home'?'Go back to Salt Cut.':knows(q)?'Go to Salt Cut. Find Mirror Well.':'Go to Salt Cut. Ask Rill for help.'];
  }
  if(room==='well'){
    if(freed(q))return ['cut',boy==='thread'?'Carry the memory back to Salt Cut.':'Go back to Salt Cut.'];
    return still(q)?['thief','Face the Memory Thief.']:['pool','Catch the drips at the pool.'];
  }
  return ['up','Return to the river.'];
}
