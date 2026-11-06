import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');
const from=html.indexOf('const buildings=[');
const through=html.indexOf('    // Skill checks use the same',from);
const context={};
vm.runInNewContext(`const poly=(...p)=>p;${html.slice(from,through)};globalThis.houses=buildings;`,context);
const houses=context.houses;
function within([x,y],vertices){
  let inside=false;
  for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
    const a=vertices[i],b=vertices[j];
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
function crosses(a,b,c,d){
  const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  return turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0;
}
const roof=[
  [530,145],[920,164],[1200,240],[175,320],[440,457],
  [980,470],[935,637],[170,670],[589,680],[388,860]
];
// Each sample is part of the *painted surroundings*, not architecture. Older
// masks used to cover grass, flowerbeds, a tree, or barrels at these points.
const outside=[
  [670,277],[815,246],[1219,90],[140,402],[386,399],
  [1070,505],[1000,690],[108,765],[540,752],[440,926]
];
// Upper-edge pairs distinguish actual ridge/chimney/eaves pixels from trees,
// sky, and ground just outside the painted roofs. Several chimney tops were
// previously clipped while nearby foliage was mistakenly kept in the mask.
const roofDetails=[
  {covered:[[548,66]],clear:[[520,67],[535,54]]},
  {covered:[[876,78],[965,79]],clear:[[890,59],[943,59]]},
  {covered:[[1221,121]],clear:[[1197,124],[1200,109]]},
  {covered:[[96,278]],clear:[[192,260]]},
  {covered:[[452,408]],clear:[[417,401],[401,412]]},
  {covered:[[938,400]],clear:[[947,389]]},
  {covered:[[976,598]],clear:[[953,589],[958,592]]},
  {covered:[[117,586]],clear:[[185,595]]},
  {covered:[[486,632]],clear:[[589,611]]},
  {covered:[[317,790]],clear:[[401,795]]}
];

test('all ten house foreground cutouts contain roof but exclude adjacent landscaping',()=>{
  assert.equal(houses.length,10);
  for(let i=0;i<houses.length;i++){
    assert.equal(within(roof[i],houses[i].shape),true,`${houses[i].name}: roof missing from mask`);
    assert.equal(within(outside[i],houses[i].shape),false,`${houses[i].name}: nearby garden/grass is part of mask`);
  }
});

test('roof ridges, chimney tops and eaves are precise, without overhead scenery',()=>{
  assert.equal(roofDetails.length,houses.length);
  for(let i=0;i<houses.length;i++){
    for(const point of roofDetails[i].covered){
      assert.equal(within(point,houses[i].shape),true,`${houses[i].name}: architecture clipped at ${point}`);
    }
    for(const point of roofDetails[i].clear){
      assert.equal(within(point,houses[i].shape),false,`${houses[i].name}: scenery inside mask at ${point}`);
    }
  }
});

test('house masks remain bounded, non-self-intersecting polygons',()=>{
  for(const house of houses){
    const p=house.shape,n=p.length;
    assert.ok(n>=10,`${house.name}: silhouette too coarse`);
    for(const [x,y] of p)assert.ok(x>=0&&x<=1536&&y>=0&&y<=1024,`${house.name}: vertex outside map`);
    for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      assert.equal(crosses(p[i],p[(i+1)%n],p[j],p[(j+1)%n]),false,
        `${house.name}: foreground mask intersects itself at segments ${i} and ${j}`);
    }
  }
});

test('foreground cutouts remain separate from their solid foundation polygons',()=>{
  const source=html.slice(html.indexOf('const foundations=['),html.indexOf('    function toast('));
  // The production river and map tests exercise the actual collision mask.
  // Here we additionally make sure foreground changes haven't touched it.
  assert.ok(source.includes('buildings.forEach((b,i)=>b.footprint=foundations[i])'));
  assert.ok(html.includes('const roofOverlays=buildings.map(b=>b.shape)'));
  assert.ok(html.includes('return buildings.some(b=>actor.y<b.footprint'));
  assert.ok(!html.slice(from,through).includes('footprint:'));
});
