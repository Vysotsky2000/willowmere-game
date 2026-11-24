/* Lossless, scene-local raster transport for text-only source deployments. */
(function(root){
 'use strict';
 const fail=img=>img.onerror?.(new Error('Scene artwork could not be loaded.'));
 async function load(img,manifestPath,persistent=false){
  try{
   const url=new URL(manifestPath,root.document.baseURI);
   if(url.origin!==root.location.origin)throw Error('Unexpected scene origin');
   const folder=url.pathname.split('/').pop().replace(/\.json$/,'');
   if(!/^(?:scene|warden)-raster$/.test(folder))throw Error('Invalid scene name');
   const get=async p=>{
    const res=await root.fetch(p,{credentials:'same-origin',redirect:'error'});
    if(!res.ok)throw Error('Missing scene artwork');
    return res;
   };
   const scene=await (await get(url)).json();
   if(scene.mime!=='image/webp'||!Number.isInteger(scene.bytes)||scene.bytes<=0||scene.bytes>12000000||
      !Array.isArray(scene.chunks)||scene.chunks.length<1||scene.chunks.length>100)throw Error('Invalid scene manifest');
   const parts=await Promise.all(scene.chunks.map(async(name,i)=>{
    if(name!==folder+'/'+String(i).padStart(2,'0')+'.b64')throw Error('Invalid scene chunk');
    const b64=(await (await get(new URL(name,url))).text()).trim();
    if(!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)||b64.length>240000||b64.length%4)throw Error('Invalid raster bytes');
    return b64;
   }));
   const b64=parts.join(''),raw=root.atob(b64);
   if(raw.length!==scene.bytes||raw.slice(0,4)!=='RIFF'||raw.slice(8,12)!=='WEBP')throw Error('Broken WebP');
   const asData='data:image/webp;base64,'+b64, previousError=img.onerror;
   if(persistent||!root.URL?.createObjectURL||!root.Blob){img.src=asData;return;}
   const bytes=Uint8Array.from(raw,s=>s.charCodeAt(0));
   let wrapped;
   try{wrapped=root.URL.createObjectURL(new root.Blob([bytes],{type:'image/webp'}));}
   catch(e){img.src=asData;return;}
   const previousLoad=img.onload;
   img.onload=event=>{root.URL.revokeObjectURL(wrapped);img.onload=previousLoad;img.onerror=previousError;previousLoad?.call(img,event);};
   img.onerror=()=>{root.URL.revokeObjectURL(wrapped);img.onload=previousLoad;img.onerror=previousError;img.src=asData;};
   img.src=wrapped;
  }catch(e){fail(img);}
 }
 root.WillowmereSceneRaster=Object.freeze({load});
})(window);
