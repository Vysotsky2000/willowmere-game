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

test('failed outfit gets one retry while requested and never replaces an active different outfit', () => {
  let now=0;
  const requests=[];
  class Image {
    complete=false; naturalWidth=0;
    set src(url){this.url=url;if(url.includes('hero-walk-'))requests.push(this);}
  }
  const leather={shopEquip:{torso:'cracked-leather'}},mail={shopEquip:{torso:'rusted-mail'}};
  const scope={Image,window:{},localStorage:{getItem:()=>JSON.stringify(mail)},performance:{now:()=>now}};
  vm.runInNewContext(readFileSync(new URL('../assets/hero-appearance-v2.js',import.meta.url),'utf8'),scope);
  const a=scope.window.WillowmereAppearance,fallback={old:true};
  requests[0].onerror();
  now=1199; assert.equal(a.atlas(mail,fallback),fallback); assert.equal(requests.length,1);
  now=1200; assert.equal(a.atlas(leather,fallback),fallback); assert.equal(requests.length,2);
  assert.match(requests[1].url,/leather-v2\.webp$/);
  assert.equal(a.atlas(mail,fallback),fallback); assert.match(requests[2].url,/mail-v2\.webp\?retry=1$/);
  requests[1].complete=true;requests[1].naturalWidth=1448;
  requests[2].complete=true;requests[2].naturalWidth=1448;
  assert.equal(a.atlas(leather,fallback),requests[1]);
  assert.equal(a.atlas(mail,fallback),requests[2]);
  assert.equal(a.atlas({armor:3},fallback),fallback);
  requests[1].naturalWidth=0;requests[1].onerror();
  now=4800;a.atlas(leather,fallback);assert.equal(requests.length,4);
  requests[3].complete=true;requests[3].onerror?.();
  now=24000;for(let i=0;i<100;i++)assert.equal(a.atlas(leather,fallback),fallback);
  assert.equal(requests.length,4);
});
