/* Worn Shield foreground: isolated alpha silhouettes sampled from the *unchanged*
 * room painting.  The paths describe only the actual furniture (not its bounds,
 * surrounding wall, or floor).  Sampling happens ONCE when the image loads;
 * gameplay then composites only the resulting transparent canvases. */
(function(root){
  'use strict';
  const CUTOUTS=[
    {
      id:'counter',feet:395,box:[397,208,735,398],
      parts:[
        // Countertop, fascia and wooden supporting legs.  Leave the floor
        // between the two feet transparent instead of replaying the scene.
        'M 408 242 Q 415 236 430 235 L 482 231 L 589 232 L 680 225 Q 704 230 719 242 L 728 268 Q 730 279 723 289 L 719 314 L 715 352 L 707 365 L 709 383 Q 700 392 685 389 L 683 365 L 454 365 L 457 384 Q 450 392 435 389 L 432 367 L 421 362 L 418 313 L 410 305 L 402 277 Z',
        // Sack, rim, and its tied neck sit above the worktop.
        'M 434 252 Q 439 233 445 223 L 448 211 L 452 215 L 455 208 L 459 221 Q 466 225 470 242 L 471 256 L 463 269 L 441 268 Z',
        // Loose hanging edge of the patterned cloth, including ragged corners.
        'M 467 284 L 554 284 L 549 305 L 545 316 L 543 327 L 534 336 L 531 348 L 524 344 L 519 360 L 512 351 L 504 355 L 500 340 L 488 340 L 485 325 L 476 318 Z'
      ]
    },
    {
      id:'swords',feet:401,box:[122,209,372,400],
      parts:[
        // Rack uprights and wooden rails; the open spaces stay fully clear.
        'M 128 242 L 147 243 L 155 255 L 152 366 L 157 394 L 141 399 L 135 389 L 133 274 L 128 263 Z',
        'M 342 242 L 359 245 L 365 261 L 360 377 L 362 394 L 344 398 L 344 367 L 340 259 Z',
        'M 142 250 L 350 251 L 355 265 L 351 276 L 146 277 L 138 267 Z',
        'M 140 363 L 351 362 L 354 378 L 144 386 Z',
        // Sword on the left: pommel, grip, quillons and the steel blade.
        'M 168 222 Q 168 212 178 212 Q 188 211 189 222 L 185 232 L 185 252 L 201 256 L 202 268 L 186 266 L 190 330 L 185 351 L 178 353 L 174 333 L 171 269 L 155 268 L 154 256 L 171 253 L 172 231 Z',
        // Central sword, drawn separately so the wall is visible alongside it.
        'M 230 226 Q 228 215 239 215 Q 249 215 247 227 L 244 253 L 262 257 L 262 269 L 245 267 L 249 342 L 241 360 L 232 344 L 229 268 L 212 268 L 212 256 L 230 253 Z',
        // The angled right-hand sword, including handle and tapered point.
        'M 296 226 Q 293 212 306 213 Q 317 215 314 229 L 311 253 L 329 253 L 330 264 L 311 269 L 313 325 L 304 352 L 296 334 L 295 268 L 278 267 L 278 256 L 296 252 Z'
      ]
    },
    {
      id:'barrel',feet:405,box:[65,295,136,405],
      parts:[
        'M 68 320 Q 67 306 83 300 Q 101 293 120 302 Q 132 309 131 320 L 133 376 Q 132 390 119 396 Q 94 404 76 394 Q 67 387 68 372 Z'
      ]
    },
    {
      id:'shelves',feet:402,box:[755,79,1007,402],
      parts:[
        // Boots on the upper shelf are disconnected from the wall behind.
        'M 782 139 L 789 111 L 803 93 L 817 87 L 830 92 L 828 111 L 825 135 L 842 140 L 860 150 Q 862 160 846 164 L 792 164 Q 776 159 782 139 Z',
        'M 823 133 L 833 108 L 842 88 L 854 83 L 868 91 L 860 122 L 851 136 L 866 148 L 868 156 Q 864 169 850 169 L 813 166 Z',
        'M 768 167 L 861 162 L 880 173 L 872 188 L 766 182 Z',
        // Right shelf and helmet.
        'M 898 150 Q 896 126 918 116 Q 943 102 956 128 L 961 154 L 969 159 L 968 174 Q 938 187 900 171 Z',
        'M 872 175 L 989 177 L 994 191 L 872 191 Z',
        // Gloves and vambraces hanging from the first shelf.
        'M 794 184 L 807 182 L 817 196 L 821 219 L 820 236 L 814 249 L 804 252 L 796 234 L 789 223 Z',
        'M 818 182 L 832 182 L 844 200 L 842 224 L 834 251 L 820 252 L 817 238 L 826 219 Z',
        // Greaves, each a physically separate piece of armour.
        'M 780 261 Q 784 255 799 259 L 813 277 L 812 315 L 808 355 L 795 364 L 779 352 L 772 327 Z',
        'M 810 261 Q 825 249 838 262 L 850 289 L 842 333 L 836 363 L 820 371 L 810 352 L 811 314 Z',
        // Shelf frame and its two feet.
        'M 766 252 L 774 253 L 780 367 L 794 377 L 794 392 L 765 393 Z',
        'M 845 249 L 856 251 L 854 376 L 864 383 L 860 397 L 840 392 Z',
        'M 759 366 L 859 364 L 861 378 L 762 382 Z'
      ]
    },
    {
      // Cloaks hang much lower than the rigid shelves: their hems are the
      // appropriate depth boundary, not the top of the upper shelf.
      id:'cloaks',feet:493,box:[852,190,1001,508],
      parts:[
        // Two independent hanging cloaks, with their own jagged hems and
        // transparent gaps around them. No floor or wall is included.
        'M 891 209 L 899 196 L 913 207 L 920 224 L 926 258 L 917 285 L 922 313 L 911 334 L 917 366 L 910 391 L 916 420 L 905 439 L 908 464 L 895 473 L 886 460 L 882 477 L 870 463 L 875 425 L 864 395 L 866 348 L 855 320 L 859 288 L 870 252 L 872 229 Z',
        'M 931 204 L 944 199 L 959 213 L 967 250 L 964 291 L 978 333 L 974 377 L 990 423 L 987 455 L 973 476 L 968 490 L 957 472 L 951 499 L 940 488 L 934 465 L 924 487 L 915 468 L 918 421 L 916 384 L 927 354 L 924 306 L 927 258 Z'
      ]
    },
    {
      id:'west-timber-wall',feet:1016,always:true,box:[0,68,57,1019],
      parts:[
        // The convex inner timber edge is visible in the source. Do not
        // extend it across the plank edge or include behind-the-beam floor.
        'M 0 78 L 20 73 L 37 81 L 40 130 L 42 176 L 43 230 L 39 266 L 37 312 L 29 351 L 29 391 L 35 427 L 38 468 L 39 512 L 41 550 L 35 586 L 39 628 L 36 665 L 35 714 L 31 759 L 29 792 L 23 827 L 20 861 L 24 900 L 31 937 L 40 975 L 49 993 L 46 1008 L 31 1018 L 0 1020 Z'
      ]
    },
    {
      id:'east-timber-wall',feet:1016,always:true,box:[966,66,1024,1024],
      parts:[
        'M 986 73 L 1003 67 L 1024 82 L 1024 1024 L 981 1024 L 974 1005 L 979 971 L 988 935 L 994 891 L 998 852 L 991 813 L 987 776 L 983 733 L 980 695 L 981 654 L 988 611 L 983 574 L 985 541 L 991 506 L 993 479 L 997 441 L 996 408 L 992 382 L 992 347 L 996 307 L 1001 275 L 1002 227 L 1001 181 L 994 138 Z'
      ]
    },
    {
      id:'south-west-facade',feet:1008,box:[0,970,429,1024],
      parts:[
        'M 0 992 L 23 990 L 41 978 L 64 975 L 105 974 L 152 976 L 195 974 L 235 976 L 276 974 L 315 973 L 348 974 L 385 973 L 407 973 L 424 979 L 430 1024 L 0 1024 Z'
      ]
    },
    {
      id:'south-east-facade',feet:1008,box:[595,970,1024,1024],
      parts:[
        'M 596 977 L 622 974 L 657 974 L 702 977 L 747 976 L 791 976 L 819 977 L 857 975 L 893 976 L 927 974 L 956 975 L 978 977 L 1007 982 L 1024 995 L 1024 1024 L 595 1024 Z'
      ]
    },
    {
      id:'south-entrance-timber',feet:1008,box:[402,918,617,1024],
      parts:[
        // The timber lintel and posts are three actual wood shapes. The
        // black passage from y963 down is intentionally empty between them.
        'M 434 927 L 466 922 L 501 923 L 542 921 L 577 924 L 588 927 L 585 955 L 570 963 L 546 962 L 506 962 L 466 961 L 441 964 L 434 953 Z',
        'M 409 922 L 422 918 L 435 921 L 440 938 L 441 956 L 438 974 L 439 1003 L 442 1024 L 404 1024 L 405 995 L 405 974 L 403 943 Z',
        'M 583 923 L 594 919 L 609 923 L 615 943 L 611 963 L 614 987 L 610 1002 L 614 1024 L 576 1024 L 579 1001 L 578 975 L 580 954 Z'
      ]
    }
  ];

  function makeLayers(image,createCanvas){
    if(!image||!image.naturalWidth&&!image.width)throw new Error('Shop painting is not loaded');
    const factory=createCanvas||((w,h)=>{const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;});
    return CUTOUTS.map(part=>{
      const [left,top,right,bottom]=part.box,pad=3,w=right-left+pad*2,h=bottom-top+pad*2;
      const canvas=factory(w,h),ctx=canvas.getContext('2d');
      // Produce a real transparent bitmap offscreen, once. The source painting
      // is not rendered through a clipping region during gameplay.
      ctx.save();ctx.translate(-left+pad,-top+pad);
      ctx.clip(new Path2D(part.parts.join(' ')));
      ctx.drawImage(image,0,0,1024,1024);
      ctx.restore();
      return {id:part.id,feet:part.feet,always:!!part.always,x:left-pad,y:top-pad,canvas};
    });
  }
  function draw(ctx,layers,hero){
    for(const part of layers)if(part.always||hero.y<part.feet)ctx.drawImage(part.canvas,part.x,part.y);
  }
  function drawRack(ctx,rack){
    const {image,x,y,w,h}=rack;
    if(image&&(image.naturalWidth||image.width))ctx.drawImage(image,x,y,w,h);
  }
  function drawRacks(ctx,racks,hero,inFront){
    for(const rack of racks)if((hero.y<rack.feet)===inFront)drawRack(ctx,rack);
  }
  function drawRackShadows(ctx,racks){
    for(const rack of racks){
      if(!rack.image||!(rack.image.naturalWidth||rack.image.width))continue;
      for(const cx of [rack.x+11,rack.x+rack.w-12]){
        ctx.save();ctx.translate(cx,rack.feet-1);ctx.scale(1,.42);
        const d=ctx.createRadialGradient(0,0,0,0,0,22);d.addColorStop(0,'rgba(9,4,3,.58)');d.addColorStop(1,'rgba(9,4,3,0)');
        ctx.fillStyle=d;ctx.fillRect(-22,-22,44,44);ctx.restore();
      }
    }
  }
  const api={CUTOUTS,makeLayers,draw,drawRack,drawRacks,drawRackShadows};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereShopForeground=api;
})(typeof window!=='undefined'?window:globalThis);
