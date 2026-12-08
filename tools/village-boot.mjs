/* Generate only the adjacent eager classic-script groups in the live overworld.
 * The ordered source URLs are maintained beside each group in index.html.
 * Keep modules, async/defer, document.currentScript and parser interactions separate. */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {Script} from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=path.join(root,'village-2d');
const marker=/<!-- village-boot:([a-z]+)\n((?:[^\n]+\n)+?)-->(?:\s*<script src="\.\/boot-[a-z]+-[0-9a-f]{16}\.js" data-village-boot="[a-z]+"><\/script>)?/g;
const htmlPath=path.join(dir,'index.html');
const mapUrl = 'https://willowmere.invalid/village-2d/';
const shortHash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);

export function buildVillageBoot(html,readFile) {
  const files=new Map(),groups=new Set(),sources=new Set();
  const output=html.replace(marker,(_match,name,list)=>{
    if(groups.has(name))throw new Error('Duplicate village startup group '+name);
    groups.add(name);
    const urls=list.trimEnd().split('\n');
    if(urls.length<2)throw new Error('Village startup groups require at least two scripts');
    const code=urls.map(src=>{
      if(!/^(?:\/|\.\/)[\w/.-]+\.js(?:\?v=[\w.-]+)?$/.test(src)||src.includes('..')||src.startsWith('//'))throw new Error('Invalid startup script '+src);
      const file=new URL(src,mapUrl).pathname.slice(1);
      if(sources.has(file))throw new Error('Duplicate village startup script '+file);
      sources.add(file);
      const source=readFile(file).replace(/^\uFEFF/,'');
      const entry=source.replace(/^(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)*/,'');
      if(/^['"]use strict['"]/.test(entry) || /document\s*\.\s*(?:currentScript|write\s*\()|sourceMappingURL/.test(source))
        throw new Error('Startup script needs its own tag: '+file);
      new Script(source,{filename:file});
      return `\n/* ${file} */\n${source}\n;\n`;
    }).join('');
    new Script(code,{filename:name});
    const filename=`boot-${name}-${shortHash(code)}.js`;
    files.set(filename,code);
    return `<!-- village-boot:${name}\n${list}-->\n<script src="./${filename}" data-village-boot="${name}"></script>`;
  });
  const marked=(html.match(/<!-- village-boot:/g)||[]).length;
  if(!groups.size||marked!==groups.size) throw new Error('Malformed or missing village startup manifests');
  return {output,files};
}

export function expandVillageBoot(html) {
  // For source-wiring tests only. Generated output is checked against every input below.
  return html.replace(marker,(_match,_name,list)=>list.trimEnd().split('\n').map(src=>`<script src="${src}"></script>`).join('\n'));
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const check=process.argv.includes('--check');
  const html=fs.readFileSync(htmlPath,'utf8');
  const {output,files}=buildVillageBoot(html,file=>fs.readFileSync(path.join(root,file),'utf8'));
  if(check){
    if(html!==output)throw new Error('Run npm run build:village-boot and commit the regenerated HTML');
    for(const [name,code] of files)
      if(!fs.existsSync(path.join(dir,name))||fs.readFileSync(path.join(dir,name),'utf8')!==code)
        throw new Error('Run npm run build:village-boot and commit '+name);
  }else{
    fs.writeFileSync(htmlPath,output);
    for(const [name,code] of files)fs.writeFileSync(path.join(dir,name),code);
  }
  console.log(`Verified ${files.size} village startup groups`);
}
