"""Reference-only Pillow composite from the Pixi scene registry.
Checks layer coordinates, atlas crops, transparency and camera framing without
requiring browser WebGL/PixiJS. It does NOT verify GPU rendering or gameplay.
"""
from pathlib import Path
from PIL import Image, ImageChops
import json
ROOT=Path(__file__).resolve().parents[1]
scene=json.loads((ROOT/'public/preview/scene-build26.json').read_text())
W,H=393,852
import os
hero=next(a for a in scene['sprites'] if a['id']=='preview-hero')
bridge=next(a for a in scene['sprites'] if a['id']=='bridge-back')
focus=bridge if os.getenv('MQ_PREVIEW_TARGET')=='bridge' else hero
left=round(focus['worldPosition']['x']+focus['size']['x']/2-W/2)
top=round(focus['worldPosition']['y']+focus['size']['y']/2-H/2)
canvas=Image.new('RGBA',(W,H),(17,27,30,255))
images={}
def layer_sprite(s):
    global canvas
    x=round(s['worldPosition']['x'])-left
    y=round(s['worldPosition']['y'])-top
    w=round(s['size']['x']);h=round(s['size']['y'])
    if x+w<0 or y+h<0 or x>=W or y>=H:return
    path=ROOT/'public'/s['url'].removeprefix('./')
    if path not in images:images[path]=Image.open(path).convert('RGBA')
    im=images[path]
    if f:=s.get('frame'):
        im=im.crop((f['x'],f['y'],f['x']+f['width'],f['y']+f['height']))
    im=im.resize((w,h),Image.Resampling.LANCZOS)
    tint=(0xb1b6bd if s['layer']=='actor' else 0x8d9fab if s['layer']=='water' else 0xe4d1b0 if 'streetlamp' in s['url'] else 0x919aa7)
    # CPU visual geometry fixture emulates Pixi v8 per-sprite tint, not GPU.
    red,green,blue,alpha=im.split()
    im=Image.merge('RGBA',(red.point(lambda x:x*((tint>>16)&255)//255),green.point(lambda x:x*((tint>>8)&255)//255),blue.point(lambda x:x*(tint&255)//255),alpha))
    paste=Image.new('RGBA',(W,H))
    paste.paste(im,(x,y))
    canvas=Image.alpha_composite(canvas,paste)
for group in [
    [s for s in scene['sprites'] if s['layer']=='terrain'],
    [s for s in scene['sprites'] if s['layer']=='water'],
    [s for s in scene['sprites'] if s['layer']=='bridge'],
    sorted([s for s in scene['sprites'] if s['layer'] in ('actor','scenery')],key=lambda s:s['depthY']),
    [s for s in scene['sprites'] if s['layer']=='overlay']]:
    for s in group:layer_sprite(s)
path=ROOT/('tests/pixi-bridge-portrait-reference.png' if os.getenv('MQ_PREVIEW_TARGET')=='bridge' else 'tests/pixi-scene-portrait-reference.png')
canvas.convert('RGB').save(path)
print('Rendered',path,'from',len(scene['sprites']),'registered GPU-scene assets')
