/** Verify exact legacy source recovery despite extracted artwork and separate files. */
import fs from 'node:fs'; import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync('migration-manifest.json','utf8'));
const sha=(s)=>crypto.createHash('sha256').update(s).digest('hex');
const original=fs.readFileSync(path.join('reference',manifest.source),'utf8');
assert.equal(sha(original),manifest.sourceHash,'Reference changed since extraction');
assert.equal(manifest.units.filter(x=>x.type==='script').length,14);
assert.equal(manifest.units.filter(x=>x.type==='style').length,5);
for(const a of [...manifest.assets,...(manifest.externalAssets||[])]) {
 const buf=fs.readFileSync(path.join('public/assets',a.file));
 assert.equal(sha(buf),a.sha256,'Asset bytes changed: '+a.file);
 assert.equal(buf.length,a.bytes,'Asset length changed: '+a.file);
}
let unitNumber={script:0,style:0};
const sourceUnits=[...original.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)];
for (const match of sourceUnits) {
 const type=match[1],index=unitNumber[type]++,meta=manifest.units.find(x=>x.type===type&&x.order===index);
 assert.ok(meta,`Missing ${type} ${index}`);
 let code=fs.readFileSync(`src/${type==='script'?'legacy':'styles'}/${meta.file}`,'utf8');
 assert.equal(code,fs.readFileSync(`public/${type==='script'?'legacy':'styles'}/${meta.file}`,'utf8'), 'Public copy out of sync: '+meta.file);
 code=code.replace(/(?:\.\.\/|\.\/)assets\/(asset-([0-9a-f]{16})\.(webp|png|jpg))/g,(all,file,hash,ext)=>{
  const a=manifest.assets.find(a=>a.file===file);
  assert.ok(a,`Missing asset ${file}`);
  return 'data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+fs.readFileSync('public/assets/'+file).toString('base64');
 });
 assert.equal(sha(code),meta.sha256,`Source mismatch at ${type} ${index}; potential behaviour regression`);
 assert.equal(sha(match[3]),sha(code),`Input/source mismatch ${type} ${index}`);
}
assert.equal(unitNumber.script,14);assert.equal(unitNumber.style,5);
const html=fs.readFileSync('index.html','utf8');
for(const x of manifest.units)assert.ok(html.includes(x.file),`HTML missing ${x.file}`);
console.log(`PASSED: ${unitNumber.script} scripts, ${unitNumber.style} styles, ${manifest.assets.length} embedded assets and ${(manifest.externalAssets||[]).length} Build 26 external sprites verified; original behaviour source preserved.`);
