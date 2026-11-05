/** Editable source of truth is src/legacy + src/styles; public/ is the static-web mirror. */
import fs from 'node:fs'; import path from 'node:path';
const root=process.cwd();
for(const [source,mount] of [['src/legacy','public/legacy'],['src/styles','public/styles']]) {
  fs.mkdirSync(path.join(root,mount),{recursive:true});
  for(const file of fs.readdirSync(path.join(root,source))) {
    fs.copyFileSync(path.join(root,source,file),path.join(root,mount,file));
  }
}
console.log('Synced canonical legacy JS/CSS into public static paths.');
