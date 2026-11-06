// Focused visual QA for the original painterly scarecrow (no page or network).
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('fs'),vm=require('vm');

(async()=>{
 const img=await loadImage('village-2d/willowmere-overworld-lamps-v2.png');
 const world=createCanvas(img.width,img.height),ctx=world.getContext('2d');
 ctx.drawImage(img,0,0);
 const clean=createCanvas(393,852),cg=clean.getContext('2d');
 cg.drawImage(world,1215-393/(2.5*2),520-852/(2.5*2),393/2.5,852/2.5,0,0,393,852);
 const sandbox={window:{},document:{createElement:()=>createCanvas(1,1)}};
 vm.runInNewContext(fs.readFileSync('horror/scarecrow-haunting.js','utf8'),sandbox);
 const event=sandbox.window.WillowmereScarecrowHaunting.create({});
 event.prepare(world);
 if(!event.start({preview:true}))throw Error('Scarecrow could not start');
 for(let n=0;n<148;n++)event.tick(.05);
 event.draw(ctx);
 const view=createCanvas(393,852),g=view.getContext('2d');
 const zoom=2.5,focus={x:1215,y:520};
 g.drawImage(world,focus.x-393/(zoom*2),focus.y-852/(zoom*2),393/zoom,852/zoom,0,0,393,852);
 const out='/tmp/willowmere-qa/scarecrow-focused.png';
 fs.mkdirSync('/tmp/willowmere-qa',{recursive:true});
 fs.writeFileSync('/tmp/willowmere-qa/scarecrow-original.png',clean.toBuffer('image/png'));
 fs.writeFileSync(out,view.toBuffer('image/png'));
 console.log('Rendered animated scarecrow',out,'position',event.status().position);
})();
