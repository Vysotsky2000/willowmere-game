/* Rebuild the small native-pixel seam corrections from the preserved masks.
 * This is idempotent; it does not change or readjust the original painting.
 * The traced additions follow contiguous wall/beam artwork, not nearby floor.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const {makeGuard,protectAlpha}=require('../occlusion-editor/smart-mask.js');
const file=path.join(__dirname,'../../healer/foreground-mask-edits.js');
const bundle=vm.runInNewContext(fs.readFileSync(file,'utf8')+';window.WillowmereHealerMaskEdits',{window:{}});
const [W,H]=bundle.original,guard=makeGuard(W,H);
const repairs={
 'hearth-alcove-stone-wall':[
  // The thin ivy-covered stone joint between the smoky fireplace return and
  // the adjacent chimney face stops above the first boards and their shadow.
  'M 305 644 L 314 645 L 315 664 L 316 675 L 317 690 L 317 714 L 319 735 L 319 743 L 309 741 L 304 732 L 303 718 L 306 697 L 309 683 L 309 665 L 305 653 Z'
 ],
 'stone-alcove-wall-face':[
  // Original deep brown timber and its masonry joint, immediately below the
  // eastern overhead beam. End at the hanging herbs rather than the shelf.
  'M 747 420 L 771 419 L 795 415 L 816 415 L 841 415 L 861 414 L 881 415 L 899 416 L 918 416 L 919 430 L 913 429 L 910 424 L 896 424 L 879 422 L 863 423 L 851 424 L 835 424 L 818 422 L 798 423 L 780 424 L 763 423 L 749 425 Z',
  // A narrow ledge of actual stone adjoins the timber brace on the left.
  'M 743 464 L 747 458 L 750 464 L 750 570 L 745 571 L 744 549 L 744 522 L 743 500 Z'
 ]
};
for(const [id,paths] of Object.entries(repairs)){
 const m=bundle.masks[id],{x,y,width,height}=m;
 const canvas=createCanvas(width,height),g=canvas.getContext('2d');
 const original=g.createImageData(width,height);
 for(let i=0;i<m.runs.length;i+=3){
  const [start,count,alpha]=m.runs.slice(i,i+3);
  for(let j=start;j<start+count;j++)original.data.set([255,255,255,alpha],j*4);
 }
 g.translate(-x,-y);g.fillStyle='white';
 for(const shape of paths)g.fill(new Path2D(shape));
 const rgba=g.getImageData(0,0,width,height);
 for(let i=3;i<rgba.data.length;i+=4)rgba.data[i]=Math.max(rgba.data[i],original.data[i]);
 protectAlpha(rgba,m,guard,W);
 const runs=[];
 for(let j=0;j<width*height;){
  const alpha=rgba.data[j*4+3];let n=1;
  while(j+n<width*height&&rgba.data[(j+n)*4+3]===alpha)n++;
  if(alpha)runs.push(j,n,alpha);
  j+=n;
 }
 m.runs=runs;
}
// The door is part of the base painting, not an isolated foreground object.
delete bundle.masks['wall-door-barricade'];
fs.writeFileSync(file,'/* Native alpha from the original room with reviewed masonry seam repairs. */\nwindow.WillowmereHealerMaskEdits='+JSON.stringify(bundle)+';\n');
