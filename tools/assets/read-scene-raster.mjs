import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export function readSceneRaster(file){
 const url=file instanceof URL?file:pathToFileURL(file);
 const data=JSON.parse(readFileSync(url,'utf8'));
 assert.equal(data.mime,'image/webp');
 assert(Number.isInteger(data.width)&&Number.isInteger(data.height)&&data.width>0&&data.height>0);
 assert(Array.isArray(data.chunks)&&data.chunks.length>0&&data.chunks.length<=100);
 const folder=url.pathname.split('/').pop().replace(/\.json$/,'');
 assert(/^(?:scene|warden)-raster$/.test(folder));
 const parts=data.chunks.map((part,i)=>{
  assert.equal(part,folder+'/'+String(i).padStart(2,'0')+'.b64');
  const b64=readFileSync(new URL(part,url),'utf8').trim();
  assert(/^[A-Za-z0-9+/]+={0,2}$/.test(b64)&&b64.length%4===0&&b64.length<=240000);
  if(i+1<data.chunks.length)assert(!b64.includes('='));
  return b64;
 });
 const bytes=Buffer.from(parts.join(''),'base64');
 assert.equal(bytes.length,data.bytes);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),data.sha256);
 return bytes;
}
