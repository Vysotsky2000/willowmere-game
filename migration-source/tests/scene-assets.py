"""Checks all Pixi preview sprite paths and atlas frames against *real* image files.
Catches the Build-25-style disappearance and Build-26 cliff crop mistakes before
rendering. Does not claim GPU verification.
"""
from pathlib import Path
from PIL import Image
import json
ROOT=Path(__file__).resolve().parents[1]
scene=json.loads((ROOT/'public/preview/scene-build26.json').read_text())
assert len(scene['sprites'])>=99 and len(scene['lights'])==7 and sum(l['id'].startswith('streetlamp-') for l in scene['lights'])==6
assert len({s['id'] for s in scene['sprites']})==len(scene['sprites'])
assert len([s for s in scene['sprites'] if s['layer']=='actor'])==1
seen={}
for s in scene['sprites']:
    assert s['url'].startswith('./assets/'),s
    asset=ROOT/'public'/s['url'].removeprefix('./')
    assert asset.exists(),f'Missing asset for {s["id"]}: {asset}'
    if asset not in seen:
        with Image.open(asset) as im:seen[asset]=im.size
    w,h=seen[asset]
    if (r:=s.get('frame')):
        assert r['width']>0 and r['height']>0 and r['x']>=0 and r['y']>=0
        assert r['x']+r['width']<=w and r['y']+r['height']<=h, f'Invalid atlas crop {s["id"]} at {asset.name}: {r} vs {w}x{h}'
    assert s['size']['x']>0 and s['size']['y']>0
cliffs=[s for s in scene['sprites'] if 'asset-51837aaf7f58833f' in s['url']]
assert len(cliffs)==1 and 'frame' not in cliffs[0], 'Cliff must use standalone bitmap, not neutral buildings atlas'
bridge=[s for s in scene['sprites'] if s['id'].startswith('bridge-')]
assert len(bridge)==2 and {s['layer'] for s in bridge}=={'bridge','overlay'}
assert all(s['url'].startswith('./assets/pixi-bridge/') for s in bridge)
assert bridge[0]['worldPosition'] != bridge[1]['worldPosition']
# Regression gate for bridge depth integration: the near parapet is a
# separate alpha region, not a second copy painted over the entire deck.
# Test actual generated WebP pixels at their common world-space positions.
back=next(s for s in bridge if s['id']=='bridge-back')
front=next(s for s in bridge if s['id']=='bridge-front')
with Image.open(ROOT/'public'/back['url'].removeprefix('./')) as bimg, Image.open(ROOT/'public'/front['url'].removeprefix('./')) as fimg:
    b_alpha=bimg.convert('RGBA').getchannel('A')
    f_alpha=fimg.convert('RGBA').getchannel('A')
    left=min(back['worldPosition']['x'],front['worldPosition']['x'])
    top=min(back['worldPosition']['y'],front['worldPosition']['y'])
    right=max(back['worldPosition']['x']+bimg.width,front['worldPosition']['x']+fimg.width)
    bottom=max(back['worldPosition']['y']+bimg.height,front['worldPosition']['y']+fimg.height)
    canvas_size=(right-left,bottom-top)
    a=Image.new('L',canvas_size)
    b=Image.new('L',canvas_size)
    a.paste(b_alpha,(back['worldPosition']['x']-left,back['worldPosition']['y']-top))
    b.paste(f_alpha,(front['worldPosition']['x']-left,front['worldPosition']['y']-top))
    pixels=list(zip(a.getdata(),b.getdata()))
    overlap=sum(x>40 and y>40 for x,y in pixels)
    coverage=sum(max(x,y)>8 for x,y in pixels)
    assert overlap<=30,f'Near parapet is painted twice: {overlap} overlapping pixels'
    assert 26000<coverage<28000,f'Bridge geometry disappeared or became duplicated: {coverage} pixels'
    assert sum(x>200 for x in f_alpha.getdata())>4500,'Front parapet missing solid stonework'
assert sum(bool(l.get('occluders')) for l in scene['lights'])>=4
assert all(len(p)>=3 for l in scene['lights'] for p in l.get('occluders',[]))
print(f'PASS scene asset QA: {len(scene["sprites"])} sprites, {len(seen)} unique image files, '
      f'{len(cliffs)} correctly mapped cliff, 2 bridge layers, {len(scene["lights"])} local light sources')
