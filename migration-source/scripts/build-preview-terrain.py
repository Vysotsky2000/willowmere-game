"""Build 26 source ground -> elevation-correct GPU preview tiles.

Inverse-map the actual two 2.5D hills, matching W.paintElevatedGround from
08-terrain-weather.js. A 600x380 bounded remap per tile avoids a single huge
GPU texture and keeps all resulting WebPs valid on mid-range phones.
The overlay stream and independent static bridge remain separate layers.
"""
from pathlib import Path
from PIL import Image
import numpy as np
import cv2
root=Path(__file__).resolve().parents[1]
original=Image.open(root/'public/assets/asset-adcc386f9448d49b.webp').convert('RGB')
src=np.asarray(original);sh,sw=src.shape[:2]
out=root/'public/assets/pixi-terrain';out.mkdir(parents=True,exist_ok=True)

def hill(u,v,cu,cv,ru,rv,height):
    d=((u-cu)/ru)**2+((v-cv)/rv)**2
    return height*np.square(np.maximum(0.0,1-d))

def elevation(x,ground_y):
    u=(x-1500)/96+(ground_y-220)/48
    v=-(x-1500)/96+(ground_y-220)/48
    return hill(u,v,7,9.5,4,2.4,36)+hill(u,v,23,7,4,4,23)

for y in range(0,1900,380):
    for x in range(0,3000,600):
        xx=np.arange(x+.5,x+600+.5,dtype=np.float32)[None,:]
        yy=np.arange(y+.5,y+380+.5,dtype=np.float32)[:,None]
        # A target screen pixel is above the original ground-plane pixel by its
        # hill elevation, so iteratively solve the inverse screen transform.
        ground=yy.copy()+np.zeros_like(xx)
        for _ in range(5):ground=yy+elevation(xx,ground)
        u=(xx-1500)/96+(ground-220)/48
        v=-(xx-1500)/96+(ground-220)/48
        mapx=np.ascontiguousarray((u*(sw/30)).astype('float32'))
        mapy=np.ascontiguousarray((v*(sh/30)).astype('float32'))
        color=cv2.remap(src,mapx,mapy,interpolation=cv2.INTER_LINEAR,
                       borderMode=cv2.BORDER_CONSTANT,borderValue=(20,32,39))
        Image.fromarray(color).save(out/f'ground-{x}-{y}.webp',format='WEBP',quality=82,method=4)
print('Generated',len(list(out.glob('ground-*.webp'))),'height-adjusted 600x380 terrain tiles')
