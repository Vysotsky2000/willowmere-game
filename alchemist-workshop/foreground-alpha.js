/* Native foreground silhouettes. The base painting is unchanged. These
 * independently transparent canvases never sample the room's open floor. */
(function(root){
'use strict';
const W=1024,H=1536;
const p=(id,depth,box,...paths)=>({id,depth,box,paths});
const CUTOUTS=[
 p('workbench',410,[325,175,692,411],
   'M 337 243 L 372 242 L 373 236 L 372 208 L 376 201 L 377 190 L 379 181 L 382 192 L 382 201 L 386 208 L 387 231 L 393 236 L 392 243 L 402 243 L 402 234 Q 403 228 407 224 L 406 219 L 409 213 L 420 212 L 422 218 L 420 226 L 426 234 L 426 242 L 458 240 L 457 230 L 462 224 L 460 219 L 462 213 L 471 212 L 475 217 L 473 225 L 478 231 L 478 241 L 493 241 Q 500 232 511 223 L 513 202 L 510 196 L 513 190 L 512 185 L 515 179 L 526 179 L 532 182 L 532 188 L 529 191 L 535 195 L 530 202 L 531 222 Q 543 226 552 240 L 565 240 L 566 227 L 572 220 L 571 214 L 574 208 L 581 209 L 583 214 L 581 220 L 587 227 L 587 241 L 606 242 L 613 235 L 618 233 L 624 237 L 623 242 L 641 242 L 642 218 L 645 212 L 646 202 L 649 192 L 651 203 L 651 213 L 655 216 L 655 242 L 689 242 L 691 311 L 679 315 L 678 404 L 675 409 L 653 410 L 651 367 L 571 367 L 570 374 L 559 375 L 559 367 L 467 367 L 466 375 L 454 375 L 454 367 L 395 367 L 393 373 L 376 366 L 373 409 L 347 409 L 346 355 L 342 354 L 340 350 L 336 352 L 334 347 L 330 347 L 328 343 L 328 316 L 332 290 L 336 284 Z'),
 p('west-pilaster',320,[35,4,138,321],
   'M 41 7 L 137 8 L 136 316 L 132 319 L 54 319 L 50 314 L 48 287 L 48 268 L 47 247 L 48 224 L 50 217 L 48 206 L 49 166 L 46 142 L 46 118 L 44 102 L 44 80 L 41 71 Z'),
 p('east-pilaster',320,[887,4,987,322],
   'M 890 8 L 981 7 L 984 33 L 983 83 L 981 119 L 978 150 L 978 178 L 978 218 L 980 244 L 976 255 L 976 278 L 974 312 L 967 317 L 918 318 L 894 318 L 889 313 L 889 87 Z'),
 p('south-wall-west',1536,[24,1419,398,1536],
   'M 26 1433 L 46 1430 L 69 1432 L 81 1427 L 91 1428 L 98 1425 L 105 1427 L 114 1422 L 122 1425 L 132 1425 L 139 1421 L 145 1426 L 155 1424 L 163 1428 L 174 1427 L 183 1430 L 194 1433 L 224 1433 L 251 1432 L 283 1434 L 315 1433 L 356 1433 L 395 1431 L 397 1536 L 26 1536 Z'),
 p('south-wall-east',1536,[625,1420,994,1536],
   'M 627 1434 L 675 1432 L 714 1433 L 729 1432 L 755 1433 L 784 1433 L 802 1431 L 816 1427 L 826 1425 L 832 1421 L 844 1424 L 852 1424 L 858 1421 L 869 1424 L 878 1427 L 885 1423 L 899 1425 L 907 1429 L 928 1432 L 951 1432 L 966 1430 L 992 1432 L 992 1536 L 625 1536 Z'),
 p('south-arched-door',1536,[340,1302,679,1536],
   'M 341 1536 L 341 1446 L 345 1429 L 349 1419 L 357 1410 L 362 1400 L 367 1397 L 370 1386 L 387 1372 L 405 1365 L 417 1358 L 427 1344 L 436 1336 L 450 1326 L 461 1320 L 474 1316 L 487 1308 L 499 1305 L 516 1304 L 533 1307 L 545 1311 L 560 1317 L 573 1324 L 583 1331 L 593 1342 L 606 1355 L 619 1366 L 633 1369 L 645 1378 L 651 1388 L 655 1400 L 664 1407 L 671 1419 L 677 1438 L 678 1536 L 572 1536 L 571 1519 L 451 1519 L 450 1536 Z'),
 p('west-wall',1536,[0,0,53,1536],
  'M 0 0 L 34 0 L 37 36 L 40 61 L 42 110 L 41 155 L 44 187 L 46 211 L 44 255 L 47 286 L 46 319 L 49 347 L 46 382 L 45 412 L 47 453 L 45 483 L 46 532 L 46 573 L 43 613 L 46 649 L 47 688 L 44 737 L 46 778 L 46 819 L 49 850 L 44 888 L 46 931 L 45 979 L 46 1022 L 44 1068 L 46 1117 L 46 1162 L 45 1201 L 47 1238 L 46 1273 L 47 1311 L 47 1354 L 47 1399 L 48 1429 L 46 1460 L 48 1512 L 46 1536 L 0 1536 Z'),
 p('east-wall',1536,[967,0,1024,1536],
  'M 990 0 L 1024 0 L 1024 1536 L 977 1536 L 977 1511 L 977 1472 L 977 1433 L 975 1401 L 977 1355 L 974 1311 L 976 1271 L 975 1233 L 974 1190 L 976 1155 L 977 1112 L 978 1071 L 976 1026 L 976 982 L 976 935 L 978 889 L 976 854 L 975 817 L 976 780 L 977 736 L 978 694 L 977 651 L 978 608 L 976 573 L 976 543 L 978 509 L 977 475 L 978 443 L 977 411 L 977 374 L 976 338 L 978 301 L 977 266 L 980 227 L 982 197 L 980 165 L 981 129 L 982 100 L 984 69 L 986 48 L 986 18 Z'),
];
function makeLayers(image,factory){
 if(!image||(image.naturalWidth||image.width)!==W||(image.naturalHeight||image.height)!==H)
  throw new Error('Expected the native Alchemist workshop painting (1024×1536)');
 const canvas=factory||((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
 return CUTOUTS.map(item=>{
  const [x,y,right,bottom]=item.box,c=canvas(right-x,bottom-y),g=c.getContext('2d');
  g.translate(-x,-y);
  g.clip(new Path2D(item.paths.join(' ')),'evenodd');g.drawImage(image,0,0);
  return {id:item.id,depth:item.depth,x,y,right,bottom,canvas:c};
 }).sort((a,b)=>a.depth-b.depth);
}
function canDraw(item,hero,height=270,width=220){
 return hero.y<=item.depth&&hero.y>=item.y&&hero.y-height<=item.bottom&&
  hero.x+width/2>=item.x&&hero.x-width/2<=item.right;
}
function draw(ctx,layers,hero,height,width){
 for(const item of layers)if(canDraw(item,hero,height,width))ctx.drawImage(item.canvas,item.x,item.y);
}
function drawMask(ctx,layers){for(const item of layers)ctx.drawImage(item.canvas,item.x,item.y);}
const api={CUTOUTS,makeLayers,canDraw,draw,drawMask};
root.WillowmereAlchemistForeground=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
