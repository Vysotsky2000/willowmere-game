/* Hand-drawn, decorative Worn Shield catalogue miniatures. Each silhouette is
   drawn for its own STOCK id. Nothing here determines gameplay or ownership. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.WillowmereStockIcons=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const art={
    'stone-sword':['#cee1dc','#839a98','#3d535a',
      '<path d="M19 44 38 12 53 6 51 24 26 47Z" fill="url(#body)"/><path d="M20 42 43 17 53 6 46 23 24 46" fill="#dce5d7" opacity=".54" stroke="none"/><path d="m38 17 1 8-9 2 2 6m12-11-1 8" fill="none" stroke="#4d6969"/><path d="m17 39 15 11-4 4-6-4-7 10-5-4 7-11-5-3Z" fill="#92724e"/><path d="m12 55 5 3m-1-9 6 4" fill="none" stroke="#dec08a"/>'],
    'copper-sword':['#ffcd83','#c7733c','#703b38',
      '<path d="M18 40C26 34 26 17 52 8c4 14-2 27-24 41l-6-2Z" fill="url(#body)"/><path d="M24 43C38 35 48 25 52 9M37 19l6 4m-11 3 5 3" fill="none" stroke="#ffe0a0"/><path d="m12 38 4-4 17 13 1 6-5 1-7-6-8 10-5-4 8-10Z" fill="#617d64"/><circle cx="10" cy="56" r="4" fill="#caa96a"/>'],
    'worn-iron':['#ebf2f2','#9baaba','#434652',
      '<path d="M23 41 46 9l9-3-1 11-20 28-5 4Z" fill="url(#body)"/><path d="m28 44 23-32M43 16l2 5-6 4 2 4m-10 5 5 2" stroke="#e4e9de" fill="none"/><path d="m19 36 4 5 16 9-3 5-9-4-7 8-8-6 8-9-5-5Z" fill="#51465b"/><path d="m16 52 6 4m-1-9 6 4" stroke="#b59f9b" fill="none"/><circle cx="13" cy="56" r="4" fill="#9896a5"/>'],
    'stone-greatsword':['#cfdddd','#697b83','#323d4e',
      '<path d="M16 38 38 9 58 3 55 25 28 47Z" fill="url(#body)"/><path d="m23 42 28-32M35 20l4 3-7 7 3 4m13-20 2 5-6 6" fill="none" stroke="#b3c4c7"/><path d="m12 35 22 16-4 5-7-4-9 12-7-5 9-12-8-6Z" fill="#826951"/>'],
    'iron-greatsword':['#e1dcd3','#899398','#3f464b',
      '<path d="M17 40 41 7 61 3 56 23 31 49Z" fill="url(#body)"/><path d="m24 44 26-33m-8 9-2 5-6 2-1 5" fill="none" stroke="#cdd9d6"/><path d="m11 39 6-4 21 15-2 8-6-1-8-6-9 10-8-4 10-12Z" fill="#68585d"/><circle cx="9" cy="58" r="5" fill="#a48361"/>'],
    'old-padded':['#d2b27d','#9b7557','#55463d',
      '<path d="m22 11 9 5 9-5 13 9 6 24-10 4-5-11 4 17-31 3-1-20-4 13-10-6 7-24Z" fill="url(#body)"/><path d="m22 12 4 12 5-8 4 8 5-12m-9 4-1 39M14 21l33 24M10 29l35 23M48 20 18 47m-3 9 34-28" fill="none" stroke="#d5b27c"/><path d="m33 39 9 1 1 10-10 1Z" fill="#738175"/><path d="m34 42 6-1m-5 7 5 1" stroke="#d2c8a3" fill="none"/>'],
    'cracked-leather':['#dca770','#9c5845','#4e292e',
      '<path d="M21 10c0 10 21 12 22 0l9 8-1 16-6 20-28 1-6-20-1-18Z" fill="url(#body)"/><path d="m13 18 9 11 18 1 11-11m-33 8 1 24m26-26-5 29M15 44l31-3" fill="none" stroke="#edbd84"/><path d="m22 24 10 5-6 5 6 3-5 8" fill="none" stroke="#523133"/><path d="m19 44 8-1 1 5-8 1Zm17-13 8 1-1 5-8-1Z" fill="#bb9f61"/>'],
    'rusted-mail':['#d2c8a7','#9b8975','#524151',
      '<path d="M22 11 30 16 42 11l14 9 4 15-13 4-4-5 3 20-30 2 2-21-5 6-11-6 6-16Z" fill="url(#body)"/><path d="m14 19 3 2 5-2 4 3 5-2 4 3 5-3 3 3 5-2m-34 7 3 2 5-3 4 3 5-2 4 3 5-3 3 3 5-2m-29 8 4 2 5-3 4 3 5-2 4 3m-20 7 4 3 5-2 4 3 5-3m-20 8 4 2 5-3 4 3 5-2" fill="none" stroke="#f0dcac"/><path d="m9 21 8 8-4 10-9-5Zm33 24 2 8-8 2-2-7Z" fill="#a46148"/><path d="m22 13 6 6 8 1 6-7" fill="none" stroke="#695351"/>'],
    'patched-boots':['#dfab75','#a26c49','#533734',
      '<path d="m26 8 16 3 2 20 5 9 10 4-2 10-31 2-5-9 3-16Z" fill="url(#body)"/><path d="M9 16 26 15l2 24 6 7-2 12-21 3-7-7 3-11Z" fill="url(#body)"/><path d="m9 22 15-1m0 11 7 2m-25 18 11 5 14-4m15-7 11 1" fill="none" stroke="#e3c28c"/><path d="m10 31 10-2 2 10-11 1Z" fill="#738681"/><path d="m12 34 6-2m-5 6 6-1" stroke="#eee1b7" fill="none"/>'],
    'hobnail-boots':['#adad92','#736d55','#41434a',
      '<path d="M16 9 44 10l3 5-5 10 1 13 14 7 3 10-7 4-30-1-13-7 4-17Z" fill="url(#body)"/><path d="m16 16 27 1m-23 8 18 1m-19 7 20-1m-16 7 16-2" fill="none" stroke="#f1d597"/><path d="m14 46 15 6 29-1 2 5-7 3-30-1-13-7Z" fill="#3c3c3b"/><path d="m16 52 2 3m6 1 2 3m7-3 1 3m8-3 1 3m7-4 1 4m6-5 1 3" fill="none" stroke="#e2b994"/>'],
    'cloth-wraps':['#f2dec2','#af9a83','#62616d',
      '<path d="M15 44c-2-8 0-14 6-11l4 6 4-12 12-2 8 9-4 12-12 13-12-3Z" fill="url(#body)"/><path d="M24 27c-5-8 1-17 10-17l8 4 10-8 7 6-12 16-13 5Z" fill="url(#body)"/><path d="m23 23 13-6 9 5m-13 7 13-4m-16 12 15 3m-19 3 15 4m-18 3 12 5" fill="none" stroke="#f4e5c9"/><path d="m43 27 9 4m-25 6-9-7-5 4" stroke="#887068" fill="none"/>'],
    'worn-gauntlets':['#cbd8d7','#8498a2','#484953',
      '<path d="m8 50 8-18 8-5 4-13 6-5 2 4-3 13 4-12 6-3 3 5-2 12 6-12 6 1 2 5-4 14-9 12-11 2-7 10-15-4Z" fill="url(#body)"/><path d="m23 29 10 2 4 6 16-7m-34 6 14 3-4 8-15-3m16 7-11-4m19-30 6 2m4 3 8 3" fill="none" stroke="#e0e7de"/><circle cx="33" cy="40" r="2.5" fill="#ae7d65"/><circle cx="16" cy="50" r="2.5" fill="#ae7d65"/>'],
    'leather-greaves':['#e0ac73','#a76744','#553944',
      '<path d="m10 15 16-5 5 8-4 35-11 7-7-7Z" fill="url(#body)"/><path d="m33 10 16 1 8 8-5 34-10 6-8-7 3-28Z" fill="url(#body)"/><path d="m11 23 14-4m-14 14 13-3m-11 13 12-2m10-23 18 7m-18 2 17 8m-17 2 15 8" fill="none" stroke="#e9bd89"/><path d="m42 20 6 3-1 24-7-2Z" fill="#796c54"/><path d="m10 47 17-2m8 1 16 3" stroke="#f0d19f" fill="none"/>'],
    'rusty-greaves':['#c9d2c6','#7a9092','#4d4957',
      '<path d="m12 14 13-7 9 7-7 17 1 16-9 10-9-5 1-20Z" fill="url(#body)"/><path d="m39 12 12-3 8 10-8 16 1 18-10 6-7-7 1-18Z" fill="url(#body)"/><path d="m24 13-7 17-2 13 4 8M51 16l-8 16-2 17 3 5M12 24l15-2m9 23 14-2" fill="none" stroke="#e2ede0"/><path d="m20 15 5-3 1 8-4 4Zm18 18 7-3-1 7-6 4Zm5 13 6-3 1 8-5 3Z" fill="#aa6644"/>'],
    'leather-cap':['#e0aa76','#92634b','#54343a',
      '<path d="M8 40c0-15 8-30 20-32C44 5 55 16 57 33l-10 8-4 13-10 4-2-16-13 2-3 13-7-4Z" fill="url(#body)"/><path d="M8 38c14-7 26-9 48-8l-9 9-16 3-16 1-5 5Z" fill="#85745a"/><path d="M26 9c-6 10-7 18-6 27m15 3 4 12M12 39l7-2m5-2 7-2m5 0 7-1m4 0 5-1" fill="none" stroke="#f5d1a1"/><path d="m35 50 4-1-1 5-4 1Z" fill="#e0b56e"/>'],
    'dented-helm':['#d6e0da','#83979c','#444b59',
      '<path d="M8 36 11 23l7-11 16-6 16 8 8 14-1 18-13 12-17 1-14-11Z" fill="url(#body)"/><path d="m9 35 45-9 3 7-44 13Z" fill="#c4a07b"/><path d="m10 36 17-4 2 5-17 5m26-12 14-3 3 5-16 4" fill="#182731"/><path d="m33 7 3 20-6 12 6 17m-13-39 8-5 10 4m10 31-8 5m-24-8 4 7" fill="none" stroke="#ecede2"/><path d="m42 17 8 2-5 7-7-1Z" fill="#5c6977"/>']
  };
  const urls=Object.freeze({'wooden-shield':'/assets/wooden-shield-v1.svg','buckler':'/assets/buckler.svg','runed-shield':'/assets/runed-shield.svg',...Object.fromEntries(Object.entries(art).map(([id,[light,middle,dark,drawing]])=>{
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'+
      '<defs><linearGradient id="body" x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="'+light+'"/><stop offset=".53" stop-color="'+middle+'"/><stop offset="1" stop-color="'+dark+'"/></linearGradient></defs>'+
      '<ellipse cx="32" cy="58" rx="26" ry="4" fill="#050c0e" opacity=".42"/><g stroke="#241a21" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">'+drawing+'</g></svg>';
    return [id,'data:image/svg+xml,'+encodeURIComponent(svg)];
  }))});
  return Object.freeze({ids:Object.freeze(Object.keys(urls)),url:id=>Object.hasOwn(urls,id)?urls[id]:null});
});
