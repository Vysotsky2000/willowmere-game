/* Lossless, scene-local raster transport for text-only source deployments. */
(function(root){
 'use strict';
 const artCache='willowmere-assembled-room-art-v1';
 const digestHeader='X-Willowmere-Art-Digest';
 const dataPrefix='data:image/webp;base64,';
 const fail=img=>img.onerror?.(new Error('Scene artwork could not be loaded.'));

 function decode(b64){
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(b64);
  const raw=root.atob(b64),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
 }

 function asData(bytes){
  if(typeof bytes.toBase64==='function')return dataPrefix+bytes.toBase64();
  let raw='';
  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return dataPrefix+root.btoa(raw);
 }

 async function get(url,cache='default'){
  const res=await root.fetch(url,{cache,credentials:'same-origin',redirect:'error'});
  if(!res.ok)throw Error('Missing scene artwork');
  return res;
 }

 async function matches(bytes,scene,verify){
  if(bytes.length!==scene.bytes||String.fromCharCode(...bytes.subarray(0,4))!=='RIFF'||
     String.fromCharCode(...bytes.subarray(8,12))!=='WEBP')return false;
  if(!verify)return true;
  const digest=new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes));
  const hex=Array.from(digest,value=>value.toString(16).padStart(2,'0')).join('');
  return hex===scene.sha256;
 }

 async function fetchBytes(names,size,cache){
  const parts=await Promise.all(names.map(async name=>{
   const b64=(await (await get(name,cache)).text()).trim();
   if(!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)||b64.length>240000||b64.length%4)throw Error('Invalid raster bytes');
   return decode(b64);
  }));
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  if(offset!==size)throw Error('Invalid raster size');
  return bytes;
 }

 async function readCached(cache,url,scene){
  try{
   const response=await cache?.match(url);
   if(response?.headers.get(digestHeader)!==scene.sha256)return null;
   const bytes=new Uint8Array(await response.arrayBuffer());
   return await matches(bytes,scene,true)?bytes:null;
  }catch(e){return null;}
 }

 async function writeCached(cache,url,scene,bytes){
  try{
   const response=new root.Response(bytes,{headers:{'Content-Type':scene.mime,[digestHeader]:scene.sha256}});
   await cache.put(url,response);
  }catch(e){}
 }

 function setImage(img,bytes,persistent){
  if(persistent||!root.URL?.createObjectURL||!root.Blob){img.src=asData(bytes);return;}
  let wrapped;
  try{wrapped=root.URL.createObjectURL(new root.Blob([bytes],{type:'image/webp'}));}
  catch(e){img.src=asData(bytes);return;}
  const previousLoad=img.onload,previousError=img.onerror;
  img.onload=event=>{root.URL.revokeObjectURL(wrapped);img.onload=previousLoad;img.onerror=previousError;previousLoad?.call(img,event);};
  img.onerror=()=>{root.URL.revokeObjectURL(wrapped);img.onload=previousLoad;img.onerror=previousError;img.src=asData(bytes);};
  img.src=wrapped;
 }

 async function load(img,manifestPath,options=false){
  try{
   const url=new URL(manifestPath,root.document.baseURI);
   if(url.origin!==root.location.origin)throw Error('Unexpected scene origin');
   const folder=url.pathname.split('/').pop().replace(/\.json$/,'');
   if(!/^(?:scene|warden)-raster$/.test(folder))throw Error('Invalid scene name');
   const cacheArt=options?.cacheArtwork===true;
   const scene=await (await get(url,cacheArt?'no-cache':'default')).json();
   if(scene.mime!=='image/webp'||!Number.isInteger(scene.bytes)||scene.bytes<=0||scene.bytes>12000000||
      !Array.isArray(scene.chunks)||scene.chunks.length<1||scene.chunks.length>100)throw Error('Invalid scene manifest');
   const verify=cacheArt&&!!root.crypto?.subtle&&/^[a-f0-9]{64}$/.test(scene.sha256);
   const names=scene.chunks.map((name,i)=>{
    if(name!==folder+'/'+String(i).padStart(2,'0')+'.b64')throw Error('Invalid scene chunk');
    const part=new URL(name,url);
    if(verify)part.searchParams.set('v',scene.sha256);
    return part;
   });
   // Only room artwork is stored. Revalidate the manifest every visit, and
   // check the actual bytes before displaying a cached or downloaded image.
   let cache;
   if(verify&&root.caches&&root.Response){
    try{cache=await root.caches.open(artCache);}catch(e){}
   }
   const cached=verify?await readCached(cache,url,scene):null;
   if(cached){setImage(img,cached,options===true);return;}
   let bytes=await fetchBytes(names,scene.bytes);
   if(!await matches(bytes,scene,verify)){
    if(!verify)throw Error('Broken WebP');
    bytes=await fetchBytes(names,scene.bytes,'reload');
    if(!await matches(bytes,scene,verify))throw Error('Unexpected scene artwork');
   }
   setImage(img,bytes,options===true);
   if(cache)void writeCached(cache,url,scene,bytes);
  }catch(e){fail(img);}
 }
 root.WillowmereSceneRaster=Object.freeze({load});
})(window);
