// West Forest walking skirmishes, separate from the optional West Watch.
const edges=[[7,8],[9,8],[8,6],[9,7],[8,8],[7,7],[9,6],[6,7]];
const sparks=[[63,28],[72,36],[84,47],[65,29],[83,46],[92,57],[74,38],[81,56]];
const sample=(a,rng)=>a[Math.min(a.length-1,Math.max(0,Math.floor(rng()*a.length)))];
const shuffle=(a,rng)=>{for(let i=a.length-1;i>0;i--){const j=sample(Array.from({length:i+1},(_,k)=>k),rng);[a[i],a[j]]=[a[j],a[i]];}return a;};
export const kinds=Object.freeze(['rootlurker','lantern-thief']);
export function newQuestion(kind,rng=Math.random,previous=null){
  if(kind===kinds[0]){
    const [across,deep]=sample(edges.filter(([a,b])=>a*b!==previous?.answer),rng),answer=across*deep;
    return {kind,across,deep,answer,choices:shuffle([answer,answer-across,2*(across+deep)],rng)};
  }
  if(kind===kinds[1]){
    const [total,stolen]=sample(sparks.filter(([a,b])=>a-b!==previous?.answer),rng);
    return {kind,total,stolen,answer:total-stolen};
  }
  throw new TypeError('Unknown forest skirmish');
}
export function checkQuestion(q,n){return Number.isInteger(n)&&q.answer===n;}
