/* Alden's house: original painted pixels sampled once through individual
 * object silhouettes. These are transparent foreground bitmaps, NOT a
 * runtime repaint of rectangular sections of the room illustration. */
(function(root){
 'use strict';
 const OUTLINES={
  'right-upper-beam':[
   'M 697 377 L 746 374 L 777 377 L 1025 372 L 1038 373 L 1044 370 L 1097 369 L 1104 373 L 1105 384 L 1103 397 L 1105 415 L 1097 420 L 1063 419 L 1012 414 L 842 416 L 816 415 L 747 421 L 697 420 Z'
  ],
  'right-support':[
   'M 697 381 L 729 377 L 744 384 L 748 405 L 742 489 L 743 591 L 747 609 L 737 626 L 705 625 L 700 612 L 699 493 Z',
   'M 702 415 L 745 414 L 756 421 L 755 450 L 697 454 Z',
   'M 700 593 L 744 594 L 754 604 L 752 618 L 700 618 Z'
  ],
  'right-wall-lantern':[
   // Hanging chain, arched handle, flame glass, frame and pointed base.
   'M 809 414 L 816 411 L 817 445 L 822 451 L 826 465 L 816 469 L 805 461 L 806 450 Z',
   'M 805 465 Q 815 449 827 460 Q 842 472 840 497 L 831 518 Q 822 531 811 529 L 798 510 Q 790 493 795 477 Z',
   'M 814 518 L 822 521 L 817 535 L 809 526 Z'
  ],
  'hanging-dried-herbs':[
   'M 868 411 L 875 414 L 875 470 L 881 491 L 878 550 L 873 560 L 866 536 L 861 483 Z',
   'M 882 417 L 886 418 L 889 460 L 896 484 L 891 548 L 901 581 L 895 605 L 884 584 L 876 543 L 880 477 Z',
   'M 899 421 L 906 431 L 910 472 L 917 487 L 911 548 L 914 575 L 907 590 L 899 571 L 902 523 L 895 481 Z',
   'M 860 468 Q 873 457 888 475 L 893 502 L 884 527 L 865 520 L 855 497 Z',
   'M 890 464 Q 910 460 919 477 L 922 521 L 912 547 L 895 531 Z'
  ],
  'medicine-shelf-front':[
   // Books and individual upright bottles remain separate from the wall.
   'M 917 445 L 1057 437 L 1060 467 L 1056 664 L 1048 685 L 1025 682 L 1024 478 L 934 480 L 930 676 L 918 681 L 915 648 Z',
   'M 925 504 L 1053 501 L 1057 518 L 924 521 Z',
   'M 925 555 L 1056 554 L 1058 571 L 925 572 Z',
   'M 925 616 L 1053 613 L 1056 628 L 926 629 Z',
   'M 942 460 L 951 460 L 952 502 L 940 502 Z',
   'M 956 451 L 968 451 L 971 505 L 955 505 Z',
   'M 973 447 L 984 447 L 989 507 L 973 505 Z',
   'M 990 446 L 1004 445 L 1006 506 L 991 507 Z',
   'M 931 527 Q 944 515 953 529 L 954 553 L 932 553 Z',
   'M 961 527 Q 972 516 978 529 L 978 555 L 959 553 Z',
   'M 988 526 Q 997 518 1008 527 L 1010 555 L 989 555 Z',
   'M 929 579 L 940 576 L 946 612 L 928 613 Z',
   'M 949 577 L 961 574 L 965 616 L 949 616 Z',
   'M 968 577 L 980 575 L 983 616 L 968 615 Z',
   'M 988 576 L 1001 575 L 1004 615 L 987 616 Z'
  ],
  'north-medicine-shelf-full-silhouette':[
   'M 388 92 L 531 89 L 534 105 L 535 281 L 521 287 L 515 122 L 403 122 L 400 282 L 387 284 Z',
   'M 394 142 L 526 140 L 528 155 L 394 158 Z',
   'M 392 189 L 529 188 L 530 206 L 391 207 Z',
   'M 388 243 L 534 241 L 535 261 L 390 262 Z',
   'M 402 99 L 451 96 L 466 104 L 464 136 L 402 139 Z',
   'M 466 96 L 513 97 L 519 109 L 517 140 L 464 138 Z',
   'M 401 162 L 448 158 L 457 171 L 455 186 L 400 186 Z',
   'M 459 160 L 512 159 L 519 178 L 515 188 L 462 188 Z',
   'M 398 214 L 435 213 L 444 241 L 399 241 Z',
   'M 443 210 L 478 210 L 486 242 L 444 242 Z',
   'M 486 210 L 515 209 L 522 241 L 488 241 Z'
  ],
  'top-herb-basket-full-silhouette':[
   'M 328 228 Q 323 214 339 209 L 360 204 Q 379 211 386 230 L 397 258 L 391 283 Q 357 302 325 284 L 315 263 Z',
   'M 315 230 Q 321 201 344 200 L 353 229 L 369 204 L 381 214 L 374 255 L 359 256 L 342 241 L 330 258 Z'
  ],
  'bedside-stand-full-silhouette':[
   'M 235 225 Q 258 213 286 220 L 302 238 L 299 268 L 291 279 L 291 307 L 278 315 L 271 277 L 248 276 L 250 310 L 235 307 L 232 268 Z',
   'M 230 233 L 241 221 L 278 215 L 297 228 L 291 245 L 236 246 Z'
  ],
  'sickbed-tray-full-silhouette':[
   'M 126 398 L 216 394 L 232 409 L 234 435 L 228 450 L 225 472 L 211 478 L 209 451 L 145 451 L 147 476 L 129 479 L 129 450 L 114 447 L 117 410 Z'
  ],
  // The east alcove is a SOLID raised stone wall, not a section of walkable
  // flooring. Trace only the actual stone face, with its irregular meeting
  // edges beneath the beam and behind the workbench. Unlike the old broad
  // rectangle, this alpha layer never includes the adjacent floorboards.
  'stone-alcove-wall-face':[
   // Stops at the real treatment-table top, rather than including the
   // tabletop and linen as a false continuation of the stone masonry.
   'M 747 422 L 772 420 L 795 422 L 819 420 L 841 421 L 864 419 L 887 419 L 915 416 L 915 457 L 913 497 L 915 542 L 914 568 L 903 571 L 879 568 L 845 568 L 821 568 L 790 570 L 764 573 L 747 572 Z'
  ],
  'hearth-alcove-stone-wall':[
   // Exposed masonry BELOW the real overhead timber, behind the mantel.
   // The lower boundary follows the sloping mantel and the irregular
   // right-side wall-to-floor transition; no wooden floor is included.
   'M 76 565 L 99 563 L 123 570 L 145 570 L 175 567 L 199 562 L 223 558 L 261 564 L 302 563 L 334 561 L 367 563 L 395 562 L 398 588 L 397 626 L 398 679 L 399 720 L 390 741 L 377 744 L 352 744 L 322 744 L 313 724 L 311 688 L 308 660 L 294 636 L 274 619 L 257 619 L 242 629 L 224 635 L 200 647 L 171 658 L 144 670 L 116 679 L 99 675 L 78 666 Z',
   // Two little masonry returns are visible beside the firebox and below
   // the hanging vines, not a solid quadrilateral through the wooden floor.
   'M 306 640 L 331 638 L 344 660 L 337 696 L 320 721 L 310 719 Z'
  ],
  'hearth-alcove-cap-beam':[
   'M 80 519 L 104 520 L 154 520 L 194 519 L 251 518 L 299 519 L 347 518 L 397 518 L 402 530 L 400 555 L 390 562 L 355 565 L 319 559 L 274 563 L 234 566 L 192 564 L 150 565 L 104 563 L 80 559 Z'
  ],
  'left-partition':[
   'M 20 524 L 91 520 L 399 520 L 434 518 L 446 522 L 449 553 L 431 568 L 401 561 L 100 564 L 19 562 Z'
  ],
  'left-partition-post':[
   'M 399 514 L 431 510 L 448 521 L 446 553 L 440 736 L 430 752 L 406 751 L 400 737 Z',
   'M 401 735 L 439 733 L 450 744 L 452 758 L 398 757 Z'
  ],
  // One continuous divider in the painting. The two canvas fragments share
  // the same contact depth and meet within the timber at y=366; neither
  // includes the floor at either side or the bedchamber shelves.
  'center-top-column':[
   'M 541 1 L 553 0 L 578 1 L 581 5 L 581 27 L 580 57 L 575 63 L 575 122 L 573 150 L 575 211 L 574 264 L 576 278 L 579 280 L 579 299 L 577 311 L 573 316 L 573 343 L 574 366 L 548 366 L 549 336 L 547 316 L 543 314 L 542 303 L 542 282 L 545 278 L 546 242 L 546 171 L 545 140 L 545 63 L 541 60 L 540 26 Z'
  ],
  'center-lower-column':[
   'M 548 366 L 574 366 L 574 379 L 579 381 L 580 389 L 579 409 L 576 415 L 574 420 L 574 453 L 575 476 L 575 497 L 578 504 L 578 519 L 575 530 L 568 533 L 550 533 L 544 529 L 543 518 L 544 502 L 548 493 L 548 459 L 547 435 L 548 421 L 544 417 L 541 409 L 541 387 L 543 382 L 548 380 Z'
  ],
  'hearth-front':[
   // Rough masonry, mantle, fire box and lower stone lip, without adjacent
   // wooden floorboards or the freestanding stool.
   'M 104 650 L 120 632 L 134 607 L 170 599 L 258 592 L 286 608 L 309 632 L 309 695 L 302 737 L 315 791 L 319 821 L 294 849 L 250 855 L 206 866 L 144 869 L 116 849 L 100 818 L 96 747 Z',
   'M 103 651 L 141 640 L 259 625 L 294 649 L 296 681 L 254 703 L 151 713 L 110 692 Z'
  ],
  'bed-blanket':[
   'M 126 208 L 146 194 L 197 192 L 219 210 L 224 239 L 226 304 L 232 357 L 230 404 L 215 415 L 122 415 L 107 390 L 107 267 L 111 224 Z'
  ],
  'workbench-face':[
   // Top, hanging instruments and draped linen, with transparent under-table
   // floor between the *two* real wooden feet.
   'M 716 582 L 775 571 L 953 571 L 989 582 L 1000 607 L 996 668 L 982 702 L 979 720 L 955 726 L 956 697 L 765 702 L 760 726 L 722 730 L 719 683 L 709 664 Z',
   'M 808 636 L 875 641 L 886 665 L 878 694 L 875 716 L 865 708 L 856 729 L 850 715 L 839 731 L 831 716 L 819 723 L 812 705 L 803 697 Z'
  ],
  'workbench-stool-full-silhouette':[
   'M 792 740 Q 818 724 842 735 L 854 748 L 848 764 L 845 790 L 839 808 L 828 807 L 829 769 L 806 765 L 804 802 L 789 805 L 789 771 L 779 763 Z'
  ],
  'hearth-stool-full-silhouette':[
   'M 268 849 Q 289 830 318 836 Q 338 844 344 861 L 335 875 L 329 917 L 318 935 L 306 929 L 308 880 L 286 877 L 284 924 L 269 927 L 273 879 L 261 871 Z'
  ],
  'broken-chair-right-full-silhouette':[
   // Broken backrest/seat/runners as disconnected timber, not a floor patch.
   'M 751 996 L 796 937 L 812 934 L 765 1007 L 770 1029 L 756 1037 L 742 1018 Z',
   'M 796 940 L 814 940 L 873 993 L 866 1008 L 804 965 Z',
   'M 749 996 L 834 1010 L 851 1025 L 831 1034 L 744 1011 Z',
   'M 812 936 L 824 934 L 847 978 L 837 988 Z',
   'M 835 985 L 887 1014 L 899 1028 L 891 1044 L 845 1015 Z',
   'M 856 1016 L 863 1021 L 870 1041 L 859 1052 L 850 1035 Z'
  ],
  'broken-chair-left-full-silhouette':[
   'M 319 1042 L 369 1028 L 375 1046 L 322 1062 Z',
   'M 373 1036 L 401 1070 L 436 1122 L 425 1134 L 389 1092 L 356 1049 Z',
   'M 322 1063 L 364 1081 L 393 1132 L 380 1142 L 341 1097 L 312 1079 Z',
   'M 309 1075 L 327 1070 L 358 1125 L 354 1151 L 340 1157 L 338 1136 Z',
   'M 358 1097 L 422 1090 L 441 1101 L 440 1115 L 377 1114 Z'
  ],
  // East exterior masonry beside the trunk. Trace the lit stone shaft and
  // three projecting timber ends separately; the blue inset window, foliage,
  // surrounding floor, and trunk are not part of this near-side silhouette.
  'east-exterior-mullion':[
   'M 1068 637 L 1098 637 L 1100 652 L 1098 679 L 1100 711 L 1100 748 L 1098 770 L 1100 806 L 1100 838 L 1098 866 L 1099 900 L 1100 933 L 1099 968 L 1100 1005 L 1098 1042 L 1098 1071 L 1097 1100 L 1097 1136 L 1095 1159 L 1095 1174 L 1064 1174 L 1064 1140 L 1063 1112 L 1061 1090 L 1061 1067 L 1063 1056 L 1064 1035 L 1064 1010 L 1065 979 L 1065 951 L 1063 932 L 1064 905 L 1063 879 L 1063 857 L 1066 837 L 1067 804 L 1068 781 L 1070 753 L 1070 731 L 1069 712 L 1067 686 L 1068 663 Z',
   'M 1060 637 L 1099 637 L 1100 647 L 1099 664 L 1096 674 L 1076 675 L 1060 672 L 1058 666 L 1059 650 Z',
   'M 1060 805 L 1069 803 L 1080 805 L 1090 803 L 1099 804 L 1100 814 L 1099 834 L 1096 837 L 1079 837 L 1064 836 L 1059 831 L 1058 818 Z',
   'M 1050 1143 L 1060 1140 L 1084 1141 L 1098 1140 L 1108 1142 L 1109 1161 L 1108 1175 L 1085 1175 L 1064 1173 L 1049 1174 L 1046 1169 L 1046 1155 Z'
  ],
  'storage-trunk-full-silhouette':[
   'M 941 995 Q 947 958 964 946 L 986 935 L 1022 931 L 1050 950 L 1062 976 L 1063 1139 L 1048 1159 L 949 1160 L 941 1135 Z',
   'M 934 977 L 969 948 L 1001 928 L 1040 935 L 1061 959 L 1062 1000 L 1032 1012 L 945 1015 Z'
  ],
  'bottom-wall-left':[
   'M 16 1184 L 365 1184 L 390 1185 L 403 1164 L 423 1179 L 459 1176 L 482 1203 L 482 1402 L 0 1402 L 0 1184 Z'
  ],
  'bottom-wall-right':[
   'M 641 1201 L 671 1177 L 953 1184 L 971 1168 L 986 1183 L 1110 1184 L 1122 1185 L 1122 1402 L 641 1402 Z'
  ],
  'bottom-arched-door':[
   'M 473 1215 Q 486 1188 513 1180 Q 559 1162 613 1182 Q 643 1191 655 1214 L 654 1402 L 475 1402 Z'
  ]
 };
 // Sort from the painted alcove supports, not the narrower masonry masks.
 // Feet beside the exposed stone but still behind its post/shelf are on the
 // interior side; switching there exposes the torso while adjacent solid
 // objects still hide the legs. The first coordinate in the aisle is excluded.
 // These spans only select depth; the independent paint masks decide exactly
 // which pixels can obscure the hero, and the collision footprints stay put.
 const RIGHT_ALCOVE_SPAN=[697,935];
 const RIGHT_ALCOVE_DEPTH=711;
 const FOOT_SPANS={
  'hearth-alcove-stone-wall':[76,442],
  'hearth-alcove-cap-beam':[76,442],
  'stone-alcove-wall-face':RIGHT_ALCOVE_SPAN,
  // Near the bench footing, an extended pose beside either table end must
  // not be sliced by tabletop projection. Above it the adjacent post and
  // the table still join in depth and hide a boot continuously.
  'workbench-face':[727,975]
 };
 const insideFootSpan=(x,span)=>x>=span[0]&&x<span[1];
 // Editor exports are exact native-resolution alpha runs. They are optional:
 // production keeps using the reviewed hand-traced masks until an edited
 // file has actually been checked and committed. No new painted colors are
 // ever introduced by an edit; the original painting supplies every RGB.
 function decodeMask(edit,factory){
  const {width:w,height:h,runs}=edit;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>2048||h>2048||!Array.isArray(runs)||runs.length%3)
   throw new Error('Invalid edited healer alpha mask');
  const c=factory(w,h),g=c.getContext('2d'),data=g.createImageData(w,h),a=data.data;
  for(let i=0;i<runs.length;i+=3){
   const start=runs[i],length=runs[i+1],alpha=runs[i+2];
   if(!Number.isInteger(start)||!Number.isInteger(length)||length<1||start<0||start+length>w*h||!Number.isInteger(alpha)||alpha<1||alpha>255)
    throw new Error('Invalid healer alpha run');
   for(let j=start;j<start+length;j++){const k=j*4;a[k]=255;a[k+1]=255;a[k+2]=255;a[k+3]=alpha;}
  }
  g.putImageData(data,0,0);return c;
 }
 function create(image,cutouts,canvasFactory){
  if(!image||!(image.naturalWidth||image.width))throw new Error('Healer painting must load before alpha extraction');
  const factory=canvasFactory||((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
  return cutouts.flatMap(piece=>{
   if(!Object.hasOwn(OUTLINES,piece.id))throw new Error('Unreviewed healer foreground: '+piece.id);
   const edit=root.WillowmereHealerMaskEdits?.masks?.[piece.id];
   if(edit){
    const x=edit.x,y=edit.y,w=edit.width,h=edit.height;
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+w>(image.naturalWidth||image.width)||y+h>(image.naturalHeight||image.height))
     throw new Error('Edited healer mask extends outside original painting: '+piece.id);
    const mask=decodeMask(edit,factory),c=factory(w,h),g=c.getContext('2d');
    g.drawImage(image,-x,-y);g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);g.globalCompositeOperation='source-over';
    return [{id:piece.id,depth:Number.isFinite(edit.depth)?edit.depth:piece.depth,x,y,canvas:c,bbox:{left:x,top:y,right:x+w,bottom:y+h}}];
   }
   const shapes=OUTLINES[piece.id];if(!shapes)return [];
   const xs=piece.points.map(p=>p[0]),ys=piece.points.map(p=>p[1]),pad=6;
   const x=Math.max(0,Math.floor(Math.min(...xs))-pad),y=Math.max(0,Math.floor(Math.min(...ys))-pad);
   const right=Math.min(image.naturalWidth||image.width,Math.ceil(Math.max(...xs))+pad);
   const bottom=Math.min(image.naturalHeight||image.height,Math.ceil(Math.max(...ys))+pad);
   const c=factory(right-x,bottom-y),g=c.getContext('2d');
   g.save();g.translate(-x,-y);g.clip(new Path2D(shapes.join(' ')));
   g.drawImage(image,0,0,image.naturalWidth||image.width,image.naturalHeight||image.height);g.restore();
   if(piece.id==='stone-alcove-wall-face'){
    // A lantern and hanging herbs physically project from the wall, but are
    // not themselves stonework. Give them genuine transparent holes in the
    // wall mask; their individually extracted foreground pieces below will
    // supply the original light and plant pixels at this same depth.
    g.save();g.translate(-x,-y);
    for(const id of ['right-wall-lantern','hanging-dried-herbs']){
     g.save();g.clip(new Path2D(OUTLINES[id].join(' ')));
     g.clearRect(x,y,right-x,bottom-y);g.restore();
    }
    g.restore();
   }
   return [{id:piece.id,depth:piece.depth,x,y,canvas:c,bbox:{left:x,top:y,right,bottom}}];
  });
 }
 function canDraw(p,hero,height=290,width=257){
  const top=hero.y-height,half=width/2;
  // The upright and wall are one occluder from inside the alcove. Giving
  // its post the wall's depth there prevents a torso from drawing over the
  // post while hidden by the adjoining masonry. Keep normal depth in the aisle.
  const depth=p.id==='right-support'&&insideFootSpan(hero.x,RIGHT_ALCOVE_SPAN)
    ?Math.max(p.depth,RIGHT_ALCOVE_DEPTH):p.depth;
  const span=p.id==='workbench-face'&&hero.y<700?null:FOOT_SPANS[p.id];
  return hero.y<=depth&&hero.y>=p.bbox.top&&top<=p.bbox.bottom&&hero.x+half>=p.bbox.left&&hero.x-half<=p.bbox.right&&
    (!span||insideFootSpan(hero.x,span));
 }
 function draw(ctx,layers,hero,height=290,width=257){
  for(const p of layers)if(canDraw(p,hero,height,width))ctx.drawImage(p.canvas,p.x,p.y);
 }
 const api={OUTLINES,create,draw,canDraw,decodeMask};
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereHealerForeground=api;
})(typeof window!=='undefined'?window:globalThis);
