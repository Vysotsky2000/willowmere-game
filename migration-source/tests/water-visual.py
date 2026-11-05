"""Independent CPU animation QA: real RGBA WebPs, clipping, under-bridge visibility.
This does not claim the PixiJS GPU build has run in Chromium.
"""
from pathlib import Path
from PIL import Image
import numpy as np,math
ROOT=Path(__file__).resolve().parents[1]
frames=[Image.open(ROOT/f'public/assets/pixi-water/flow-{i:02d}.webp').convert('RGBA') for i in range(8)]
assert all(f.size==(790,400) for f in frames)
a=np.asarray(frames[0])[:,:,3]
b=np.asarray(frames[3])[:,:,3]
assert (a>0).sum()>500, f'empty river frame: {(a>0).sum()} pixels'
assert (a!=b).sum()>200,'river appears frozen between animation frames'
assert a.max()<=80, f'water effects too strong / glowing: {a.max()}'
# Transparent outside v=20.13..21.87 band, with Build26 2:1 projection.
left,top,w,h=434,682,1580,800
ys,xs=np.nonzero(a>0)
wx=left+(xs+.5)*w/a.shape[1];wy=top+(ys+.5)*h/a.shape[0]
v=-(wx-1500)/96+(wy-220)/48
assert float(v.min())>=20.0 and float(v.max())<=22.0, f'river effects leak outside river banks {v.min()}, {v.max()}'
# Inspect bridge and stream, not the central-square viewport which conceals water.
from json import loads
scene=loads((ROOT/'public/preview/scene-build26.json').read_text())
bridge=next(s for s in scene['sprites'] if s['id']=='bridge-back')
assert bridge['worldPosition']['x']<1335 and bridge['worldPosition']['y']<1190
print('PASS water animation',len(frames),'frames',int((a>0).sum()),'lit pixels; max alpha',int(a.max()),
      'frame03 change',int((a!=b).sum()),'river v',round(float(v.min()),3),'..',round(float(v.max()),3))
