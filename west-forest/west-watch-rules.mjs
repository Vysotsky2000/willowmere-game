export const watchSites = {
  tackBench: { map:'stable', x:592, y:222, name:'Tack bench', enemy:'tackling', verb:'Inspect the tack bench' },
  hangingTack: { map:'inside', x:277, y:217, name:'Hanging tack', enemy:'tackling', verb:'Inspect the hanging tack' },
  oakRoots: { map:'forest', x:951, y:503, name:'Split oak roots', enemy:'ringward', verb:'Listen to the roots' }
};

export const reinRacks = [
  {pegs:[4,7], bundles:[6,8,11]},
  {pegs:[14,8], bundles:[9,11,8]},
  {pegs:[28,16], bundles:[6,17,13,10]}
];
const rootWaves = [
  {stones:[24,45,37,65,43,55,53,56], track:[1,3], steps:[18], landing:6},
  {stones:[58,91,54,46,76,44,48,52], track:[2,5], steps:[-28], landing:7},
  {stones:[46,83,67,58,72,71,81,73], track:[1,4], steps:[24,-9], landing:8}
];
export function beginWatch(enemy) {
  return {enemy,round:0,footing:2,phase:'play',pegs:[],ward:null};
}
export const rack = state => reinRacks[state.round];
export const wave = state => rootWaves[state.round];
export function totals(state) {
  const {pegs,bundles}=rack(state);
  return state.pegs.reduce((sum,side,index)=>{
    sum[side]+=bundles[index];
    return sum;
  },[...pegs]);
}
function resolve(state,success) {
  if(success) return {...state,phase:state.round===2?'won':'broken'};
  const footing=state.footing-1;
  return {...state,footing,phase:footing?'miss':'driven'};
}
export function playWatch(state,action,value) {
  if(action==='again' && state.phase==='driven')return beginWatch(state.enemy);
  if(action==='next' && (state.phase==='broken'||state.phase==='miss'))
    return {...state,round:state.round+Number(state.phase==='broken'),phase:'play',pegs:[],ward:null};
  if(state.phase!=='play')return state;
  if(state.enemy==='tackling') {
    if(action==='lift' && state.pegs.length)return {...state,pegs:state.pegs.slice(0,-1)};
    if(action!=='peg'||(value!==0&&value!==1))return state;
    const next={...state,pegs:[...state.pegs,value]};
    if(next.pegs.length<rack(state).bundles.length)return next;
    const [left,right]=totals(next);
    return resolve(next,left===right);
  }
  if(action==='ward' && Number.isInteger(value)&&value>=1&&value<=8 && !wave(state).track.includes(value))
    return {...state,ward:value};
  if(action==='catch' && state.ward!==null)return resolve(state,state.ward===wave(state).landing);
  return state;
}
