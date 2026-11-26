import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';

const source=readFileSync(new URL('../scene-raster.js',import.meta.url),'utf8');
const original=Buffer.from('RIFFxxxxWEBP1234');
const stale=Buffer.from('RIFFxxxxWEBP4321');
const sha256=createHash('sha256').update(original).digest('hex');
const manifest={mime:'image/webp',bytes:original.length,chunks:['scene-raster/00.b64'],sha256};
const manifestURL='https://village.example/alchemist-workshop/scene-raster.json';
const prefix='data:image/webp;base64,';
const artwork={cacheArtwork:true};

function loader(responses,{manifestData=manifest,crypto=webcrypto,stored=new Map()}={}){
  const calls=[];
  const window={
    document:{baseURI:'https://village.example/alchemist-workshop/'},
    location:{origin:'https://village.example'},
    crypto,atob,btoa,Response,
    caches:{async open(){
      return {
        async match(url){return stored.get(url.href)?.clone();},
        async put(url,response){stored.set(url.href,response);}
      };
    }},
    async fetch(url,{cache}){
      calls.push([url.pathname,url.search,cache]);
      if(url.pathname.endsWith('.json'))return {ok:true,json:async()=>manifestData};
      const bytes=responses.shift();
      assert.ok(bytes,'unexpected scene chunk request');
      return {ok:true,text:async()=>bytes.toString('base64')};
    }
  };
  vm.runInNewContext(source,{window,URL,Uint8Array});
  return {calls,load:window.WillowmereSceneRaster.load,stored};
}

test('warm visits revalidate the manifest and use the verified raster without fetching chunks',async()=>{
  const {calls,load,stored}=loader([original]);
  const img={};
  await load(img,'./scene-raster.json',artwork);
  assert.equal(img.src,prefix+original.toString('base64'));
  assert.deepEqual(calls,[
    ['/alchemist-workshop/scene-raster.json','','no-cache'],
    ['/alchemist-workshop/scene-raster/00.b64','?v='+sha256,'default']
  ]);
  assert.deepEqual([...stored.keys()],[manifestURL]);
  const warm={};
  await load(warm,'./scene-raster.json',artwork);
  assert.equal(warm.src,img.src);
  assert.equal(calls.length,3);
  assert.deepEqual(calls[2],calls[0]);
});

test('a stale cached raster and old network chunk never paint',async()=>{
  const stored=new Map([[manifestURL,new Response(stale,{headers:{'X-Willowmere-Art-Digest':sha256}})]]);
  const {calls,load}=loader([stale,original],{stored});
  const img={};
  await load(img,'./scene-raster.json',artwork);
  assert.equal(img.src,prefix+original.toString('base64'));
  assert.deepEqual(calls.map(call=>call[2]),['no-cache','default','reload']);
});

test('a second wrong network response reports an error without displaying stale artwork',async()=>{
  const {load,stored}=loader([stale,stale]);
  const errors=[];
  const img={onerror:error=>errors.push(error)};
  await load(img,'./scene-raster.json',artwork);
  assert.equal(img.src,undefined);
  assert.equal(errors.length,1);
  assert.equal(stored.size,0);
});

test('legacy persistent callers and platforms without Web Crypto use the normal raster path',async()=>{
  const {calls,load,stored}=loader([original,original],{crypto:null});
  const legacy={};
  await load(legacy,'./scene-raster.json',true);
  assert.equal(legacy.src,prefix+original.toString('base64'));
  const img={};
  await load(img,'./scene-raster.json',artwork);
  assert.equal(img.src,legacy.src);
  assert.deepEqual(calls[3],['/alchemist-workshop/scene-raster/00.b64','','default']);
  assert.equal(stored.size,0);
});
