"""Create eight transparent isometric water-shimmer frames aligned to Build 26's
river, below the bridge. No bloom or duplicated riverbank texture. Preview only.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
import json,math,random
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/assets/pixi-water';OUT.mkdir(parents=True,exist_ok=True)
# World rectangle and a HALF-RES raster keep eight decoded mobile textures under 10 MB.
left,top,width,height=434,682,1580,800
W,H=790,400
UV_START,UV_END=20.13,21.87

def project(u,v):return (1500+(u-v)*48,220+(u+v)*24)
def local(p):return ((p[0]-left)*W/width,(p[1]-top)*H/height)
riverMask=Image.new('L',(W,H),0);d=ImageDraw.Draw(riverMask)
pts=[local(project(u,v)) for u,v in [(0,UV_START),(30,UV_START),(30,UV_END),(0,UV_END)]]
d.polygon(pts,fill=255)
seed=20261101
rng=random.Random(seed)
# Flow starts before the first bend and continues under the bridge.
particles=[(rng.uniform(.2,29.8),rng.uniform(UV_START+.09,UV_END-.09),rng.uniform(3,13),rng.uniform(.1,1),rng.randint(0,3)) for _ in range(210)]
frames=[]
for frame in range(8):
    im=Image.new('RGBA',(W,H),(0,0,0,0))
    art=ImageDraw.Draw(im,'RGBA')
    phase=frame/8
    for u,v,length,lum,kind in particles:
        # u is the physically directional downstream axis, no random full-screen drift.
        fu=(u + phase*.49)%30
        x,y=local(project(fu,v))
        length*=W/width
        a=int((13+25*lum)*(1 if kind else .65))
        art.line((x-length,y-length*.50,x+length*.5,y+length*.25),
                 fill=(146,184,185,a),width=1)
        if kind==3:
            art.point((x+length,y+length*.5),fill=(203,207,173,a+10))
    im.putalpha(Image.fromarray(__import__('numpy').minimum(__import__('numpy').asarray(im.getchannel('A')),
                                                    __import__('numpy').asarray(riverMask)).astype('uint8')))
    # One pixel brush softness only, avoid opaque circular illumination masks.
    im.save(OUT/f'flow-{frame:02d}.webp',format='WEBP',lossless=True,method=4)
    frames.append(f'./assets/pixi-water/flow-{frame:02d}.webp')
manifest={'id':'river-flow','url':frames[0],'frames':frames,'frameDurationMs':130,'layer':'water',
 'worldPosition':{'x':left,'y':top},'size':{'x':width,'y':height},'depthY':-950,
 'source':'Build26 river location: v=20.13..21.87, full u=0..30; an overlay, not a replaced gameplay surface'}
(ROOT/'public/preview/water-sprite.json').write_text(json.dumps(manifest,indent=2))
print('Generated',len(frames),'transparent low-memory water frames')
