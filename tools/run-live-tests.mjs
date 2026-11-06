/* Run every Willowmere test that matches the repository's available assets.
 * The Pixi migration preview checks belong to the archived build and require
 * generated dist/preview and dist/build files, which Bitbucket Pages does not
 * ship. They are included automatically when those artifacts are available.
 */
import {existsSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const testDirectory=path.join(root,'tests');
const archivedRequirements=new Map([
  ['check-release.mjs',['dist/preview/gpu-bootstrap.js','dist/build/typed/renderer/pixi-world.js','dist/preview/scene-build26.json']],
  ['gpu-bootstrap-runtime.test.mjs',['dist/preview/gpu-bootstrap.js']],
  ['pixi-cancellation.test.mjs',['dist/build/typed/renderer/pixi-world.js']]
]);
const selected=[];
for(const name of readdirSync(testDirectory).filter(name=>name.endsWith('.mjs')).sort()){
  const missing=(archivedRequirements.get(name)||[]).filter(relative=>!existsSync(path.join(root,relative)));
  if(missing.length){console.log(`Skipping archived Pixi preview test ${name}: ${missing.join(', ')} not in the Pages source`);continue;}
  selected.push(path.join(testDirectory,name));
}
if(!selected.length){console.error('No Willowmere tests found');process.exitCode=1;}
else{
  console.log(`Running ${selected.length} Willowmere test files against the current source`);
  const result=spawnSync(process.execPath,['--test',...selected],{cwd:root,stdio:'inherit'});
  process.exitCode=result.status===null?1:result.status;
}
