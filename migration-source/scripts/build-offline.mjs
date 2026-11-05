/** Dependency-free fallback build while Vite/PixiJS packages are unavailable. */
import fs from 'node:fs';import path from 'node:path';import{execFileSync}from'node:child_process';
const root=process.cwd(),to=path.join(root,'dist-offline');
execFileSync('tsc',[],{stdio:'inherit'});
execFileSync('node',['scripts/sync-legacy.mjs'],{stdio:'inherit'});
fs.mkdirSync(to,{recursive:true});
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
html=html.replace('./src/main.ts','./typed/main.js');
fs.writeFileSync(path.join(to,'index.html'),html);
fs.cpSync(path.join(root,'public'),to,{recursive:true});
fs.cpSync(path.join(root,'build/typed'),path.join(to,'typed'),{recursive:true});
console.log('Created dist-offline; serve this directory with any static HTTP host.');
