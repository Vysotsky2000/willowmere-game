import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import I from '../assets/willowmere-inventory.js';
import {portraitArt} from '../assets/dressing-room/art.mjs';

test('Dressing Room paintings resolve real catalogue IDs, including legacy ranks and Test Kit',()=>{
  const items=[...I.STOCK,...I.FOUND_GEAR,I.TEST_GEAR,
    ...I.WEAPONS.map((_,rank)=>I.itemById('legacy-weapon-'+rank)),
    ...I.ARMOUR.map((_,rank)=>I.itemById('legacy-torso-'+rank))];
  assert.deepEqual(Object.keys(portraitArt).filter(key=>key!=='base').sort(),items.map(item=>item.id).sort());
  for(const {id} of items){
    if(id==='legacy-torso-0')continue; // Travel clothes are painted into the base.
    const {file,box}=portraitArt[id];
    const [x,y,width,height]=box;
    assert.ok(x>=0&&y>=0&&width>0&&height>0&&x+width<=100.00001&&y+height<=100.00001,id);
    const image=readFileSync(new URL('../assets/dressing-room/'+file+'.svg',import.meta.url),'utf8');
    assert.match(image,/data:image\/webp;base64,/,id);
  }
  for(const slot of ['helm','boots','gauntlets','greaves']){
    const fittings=I.STOCK.filter(item=>item.slot===slot).map(item=>portraitArt[item.id].file);
    assert.equal(new Set(fittings).size,fittings.length,slot);
  }
});
