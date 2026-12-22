// The chains are fixed to four individual weights. Each can hang on the
// winch or rest on its hook. Only a balanced pull locks the deck in place.
export const weights=[24,18,12,6],target=42;
export const load=q=>weights.filter(n=>q.weights?.includes(n)).reduce((a,b)=>a+b,0);
// The last quarter of travel is the latch. A light load leaves a visible
// strip of water between the planks and the far kerb, even at 320px.
export const liftLevel=q=>q.bridge?1:q.pulled&&load(q)<target ? .75*load(q)/target:0;
export function rig(q,type,value){
  if(q.room!=='quay'||!q.done||q.bridge)return false;
  const selected=q.weights||[];
  if(type==='weight'&&weights.includes(value)){
    q.weights=selected.includes(value)?selected.filter(n=>n!==value):[...selected,value];
  }else if(type==='unhook'&&selected.length)q.weights=[];
  else if(type==='pull'&&selected.length&&!q.pulled){
    q.pulled=true;
    if(load(q)===target)q.bridge=true;
    return true;
  }else return false;
  q.pulled=false;
  return true;
}

export const lamps=[
  // Trigger at the feet, hang from the bracket ahead.
  [1390,170,1140,145],[1220,826,1078,133],[1050,272,930,111],[895,810,768,102]
];
export function lightStreet(s,tone,ui){
  while(s.lit<lamps.length&&s.hero.y<=lamps[s.lit][0]){
    s.lit++;
    tone('bell');
    ui.caption('Lamp '+s.lit+' of '+lamps.length+' lights up.');
  }
}

export function district({scene,show,film,save,explore,go,tone}){
  function winch(pulling=false){
    const {q}=scene(),total=load(q),gap=target-total;
    const clue=!total?'Tap a weight to lower it.':!q.pulled?'Tap again to raise it.':gap>0?
      'Partway up! '+gap+' more needed.':'Too heavy by '+(-gap)+'. Raise a weight.';
    const buttons=[];
    if(total&&!q.pulled)buttons.push(['Pull',()=>save('pull',()=>{
      tone('iron');
      if(!scene().q.bridge)return winch(true);
      film('raise',1.25,{goal:'The bridge rises.',note:'The bolts slide home.'},
        ()=>explore('The deck is locked. Walk across.'));
    })]);
    if(total)buttons.push(['Reset',()=>save('unhook',()=>winch())]);
    buttons.push(['Step away',()=>explore()]);
    show({mode:'winch',pose:pulling?'tug':'rig',goal:'Lift the bridge with 42.',note:clue,buttons,primary:!!total&&!q.pulled,
      eq:'Load  '+total+' / '+target,weight:n=>save('weight',()=>{tone('knock');winch();},n)});
  }
  function danger(){
    const finish=()=>explore('She pulled Ned clear. Three trails lead down.');
    film('undertow',8.8,{goal:'An eel is after Ned!',note:'Watch the canal edge.'},()=>{
      if(scene().q.trail)finish();else save('trail',finish);
    });
  }
  function stairs(){
    show({mode:'tracks',goal:'Three trails go down.',note:'Wet pawprints lead into the dark.',
      buttons:[['Watch again',danger],['Step back',()=>explore()]]});
  }
  return {descend:()=>go('quay'),canalWinch:winch,danger,stairs};
}
