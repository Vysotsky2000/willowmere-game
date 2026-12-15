// Each fight belongs to the current rescue. A broken guard sends you back
// a few steps in this room. No changes to overworld HP, gear or Pip's journal.
const rat=[8,9,7,6], deep=[9,7,8];
const permutations=[[1,0,2],[2,0,1],[0,2,1],[2,1,0],[1,2,0],[0,1,2]];

export function start(kind,fed,defense,random=Math.random) {
  const {a,b}=defense(random);
  return {kind,beat:0,guard:fed?4:3,roll:Math.floor(random()*24),a,b};
}

function sum(text,answer,step,instruction) {
  return {text,answer,options:[answer-step,answer,answer+step],instruction};
}
function strike(a,b,line) {
  return sum(a+' × '+b,a*b,a,line);
}
function dodge(f,line) {
  return {...sum(f.a+' − '+f.b,f.a-f.b,1,line),defense:true};
}

export function turn(f) {
  if(!f||!f.guard)return null;
  const {kind,roll,beat}=f;
  let q;
  if(kind==='rats'){
    q=[
      strike(6,rat[roll%4],'Drive the first rat off the pier.'),
      dodge(f,'Step between Toma and the last rat.'),
      strike(6,rat[(roll+1)%4],'Chase the last rat away.')
    ][beat];
  }else if(kind==='king'){
    // Three distinct high sixes. Watch which side the chain sweeps across.
    const left=!!(roll%2);
    const r=i=>rat[(roll+i)%rat.length];
    q=[
      strike(6,r(0),'Break his first lock.'),
      {text:left?'Chain on the left!':'Chain on the right!',answer:left?'Right':'Left',
       options:['Left','Right'],instruction:'Jump to the clear side.'},
      strike(6,r(1),'Break the second lock.'),
      dodge(f,'Duck under his charge.'),
      strike(6,r(2),'Strike the last lock.')
    ][beat];
  }else if(kind==='thief'){
    const b=deep[roll%3],c=deep[(roll+1)%3];
    const first=[38,48,57][roll%3],lost=[9,8,7][roll%3];
    q=[
      strike(8,b,'Catch the first thread in the light.'),
      dodge(f,'Guard your memory.'),
      sum(first+' + 27',first+27,10,'Join the two broken threads.'),
      {text:'A shadow hides the cord.',answer:'Still water',options:['Dark wall','Still water'],
       instruction:'Where can you see its light?'},
      sum('9 × '+c+' − '+lost,9*c-lost,9,'Cut the threads that are left.')
    ][beat];
  }
  if(!q)return null;
  if(q.options.length===3)q.options=permutations[(roll+beat*5)%6].map(i=>q.options[i]);
  const total=kind==='rats'?2:3;
  return {...q,hit:beat%2===0,total,remaining:total-Math.floor((beat+1)/2)};
}

export function answer(f,value) {
  const prompt=turn(f);
  if(!prompt||!prompt.options.includes(value))return null;
  if(value!==prompt.answer){
    f.guard--;
    return f.guard?'miss':'lost';
  }
  f.beat++;
  return prompt.hit&&prompt.remaining===1?'won':prompt.hit?'hit':'safe';
}
