"""Static *experimental* bridge raster: faithfully affine-warp Build 26's
original painted bridge to world coordinates, separate the front parapet into
an actor-occluding overlay. The real Canvas game remains unchanged and retains
animated water. Preview omits water animation and fine translucency changes.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageChops
import json,math
ROOT=Path(__file__).resolve().parents[1]
source=Image.open(ROOT/'public/assets/asset-5286a9d75a46840f.webp').convert('RGBA')
outdir=ROOT/'public/assets/pixi-bridge';outdir.mkdir(parents=True,exist_ok=True)

def project(u,v):return (1500+(u-v)*48,220+(u+v)*24)
a=project(13.2,22.6);b=project(14.8,22.6);d=project(13.2,19.4)
sx=source.width/1536;sy=source.height/1024
ux=270*sx;uy=130*sy;vx=960*sx;vy=-570*sy
det=ux*vy-uy*vx
ax=((b[0]-a[0])*vy-(d[0]-a[0])*uy)/det
bx=((b[1]-a[1])*vy-(d[1]-a[1])*uy)/det
ay=((d[0]-a[0])*ux-(b[0]-a[0])*vx)/det
by=((d[1]-a[1])*ux-(b[1]-a[1])*vx)/det
tx=a[0]-ax*210*sx-ay*720*sy;ty=a[1]-bx*210*sx-by*720*sy
D=ax*by-ay*bx
ia=by/D;ib=-ay/D;id_=-bx/D;ie=ax/D
matrix=(ia,ib,-ia*tx-ib*ty,id_,ie,-id_*tx-ie*ty)

def render(name,image):
    world=image.transform((3000,1900),Image.Transform.AFFINE,matrix,
     resample=Image.Resampling.BICUBIC,fillcolor=(0,0,0,0))
    bb=world.getbbox()
    if not bb:raise ValueError('Bridge image lost all alpha')
    patch=world.crop(bb)
    patch.save(outdir/(name+'.webp'),format='WEBP',lossless=True,method=4)
    return {'id':name,'url':'./assets/pixi-bridge/'+name+'.webp',
      'layer':'bridge' if name=='bridge-back' else 'overlay',
      'worldPosition':{'x':bb[0],'y':bb[1]},
      'size':{'x':bb[2]-bb[0],'y':bb[3]-bb[1]},
      'depthY':1200 if name=='bridge-back' else bb[3]-2}

# Split the painted bridge into *non-overlapping* raster regions. Previously
# the entire bridge was painted in bridge-back and the near wall was painted
# a second time in bridge-front. That double-painted translucent edges and
# caused dark seams, while leaving the near parapet physically ambiguous.
# Both halves use the same affine transform and together preserve the original.
mask=Image.new('L',source.size,0)
c=ImageDraw.Draw(mask)
c.polygon([(480*sx,850*sy),(1440*sx,280*sy),(source.width,source.height),(0,source.height)],fill=255)
front=source.copy();front.putalpha(ImageChops.multiply(source.getchannel('A'),mask))
backImage=source.copy();backImage.putalpha(ImageChops.multiply(source.getchannel('A'),ImageChops.invert(mask)))
back=render('bridge-back',backImage)
# This near parapet must share the actor's depth-sorted container; actors on
# the bridge deck pass BEHIND it, but near-bank actors can appear in front.
overlay=render('bridge-front',front)
manifest={'sprites':[back,overlay],'source':'Build 26 / W.drawRegisteredBridge affine geometry',
 'limitations':'Static painted bridge; original Canvas still owns water animation and riverbank physics'}
(ROOT/'public/preview/bridge-sprites.json').write_text(json.dumps(manifest,indent=2))
print('Generated bridge textures:',[(x['id'],x['size']) for x in [back,overlay]])
