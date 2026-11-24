/* Physical ground-contact shapes, independent from foreground silhouettes. */
(function(root){
 'use strict';
 const poly=(id,points)=>({id,points});
 const layout={
  bounds:{left:65,top:510,right:959,bottom:1510},feet:[18,10],
  solids:[
    poly('rear-stone-ledge',[[232,510],[800,510],[800,564],[750,578],[276,578],[232,565]]),
    poly('west-root-wall',[[65,510],[232,510],[240,580],[188,650],[192,725],[163,770],[159,840],[199,880],[200,950],[150,1020],[178,1090],[200,1160],[204,1240],[213,1285],[321,1307],[321,1360],[311,1400],[288,1470],[276,1510],[65,1510]]),
    poly('east-root-wall',[[800,510],[959,510],[959,1510],[728,1510],[716,1470],[699,1400],[686,1360],[686,1300],[795,1268],[823,1220],[852,1150],[851,1080],[870,1040],[850,970],[822,910],[810,858],[823,800],[806,740],[798,680],[824,635],[802,580]]),
    poly('end-of-stairs',[[65,1488],[959,1488],[959,1510],[65,1510]])
  ],cutouts:[]
 };
 const objects={roots:{x:512,y:601},exit:{x:512,y:1376},spawn:{x:512,y:735}};
 root.WillowmereGardenRootsLayout=layout;root.WillowmereGardenRootsObjects=objects;
 if(typeof module==='object'&&module.exports)module.exports={layout,objects};
})(typeof globalThis!=='undefined'?globalThis:this);
