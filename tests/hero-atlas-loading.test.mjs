import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('load the saved outfit once, use the old hero while a new outfit arrives, and reuse decoded outfits', () => {
  let save={shopEquip:{torso:'rusted-mail'}};
  const requests=[];
  class Image {
    complete=false; naturalWidth=0;
    set src(value){this.url=value; requests.push(this);}
    get src(){return this.url;}
  }
  const scope={Image,window:{},localStorage:{getItem:()=>JSON.stringify(save)},performance:{now:()=>0}};
  vm.runInNewContext(readFileSync(new URL('../assets/hero-appearance-v2.js',import.meta.url),'utf8'),scope);
  const a=scope.window.WillowmereAppearance;
  const outfitRequests=()=>requests.filter(i=>i.src.includes('hero-walk-'));
  const fallback={naturalWidth:256};
  assert.deepEqual(outfitRequests().map(i=>i.src),['/assets/hero-walk-mail-v2.webp']);
  assert.equal(a.atlas(undefined,fallback),fallback);
  const mail=outfitRequests()[0];
  mail.complete=true;mail.naturalWidth=1448;
  assert.equal(a.atlas(undefined,fallback),mail);
  save={shopEquip:{torso:'cracked-leather'}};
  a.invalidate();
  for(let frame=0;frame<5;frame++)assert.equal(a.atlas(undefined,fallback),fallback);
  assert.deepEqual(outfitRequests().map(i=>i.src),['/assets/hero-walk-mail-v2.webp','/assets/hero-walk-leather-v2.webp']);
  const leather=outfitRequests()[1];
  leather.complete=true;leather.naturalWidth=1448;
  assert.equal(a.atlas(undefined,fallback),leather);
  assert.equal(a.atlas({armor:2},fallback),mail);
  assert.equal(a.atlas({armor:3},fallback),fallback);
  assert.equal(outfitRequests().length,2);
});
