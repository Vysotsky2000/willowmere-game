/* Native-resolution alpha-only run encoding shared by the phone editor and
 * regression tests. Transparent pixels are implicit; all others retain 8-bit
 * opacity, including antialiasing at hairline contours. */
(function(root){
 'use strict';
 function encode(imageData){
  const a=imageData.data,runs=[];
  for(let p=0;p<imageData.width*imageData.height;){
   const value=a[p*4+3];
   if(value===0){p++;continue;}
   let n=1;while(p+n<imageData.width*imageData.height&&a[(p+n)*4+3]===value)n++;
   runs.push(p,n,value);p+=n;
  }
  return runs;
 }
 function position(event,rect,view){
  return {x:(event.clientX-rect.left-rect.width/2-view.panX)/view.scale+view.width/2,
   y:(event.clientY-rect.top-rect.height/2-view.panY)/view.scale+view.height/2};
 }
 const api={encode,position};
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereOcclusionCodec=api;
})(typeof window!=='undefined'?window:globalThis);
