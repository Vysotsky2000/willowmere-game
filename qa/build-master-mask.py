"""Trace collision data against the master illustration; never modifies artwork."""
from PIL import Image,ImageDraw
import json
from pathlib import Path
paths={
 'bridge':([[244,870],[279,823],[340,768],[401,740],[468,710],[537,692],[595,686],[653,663],[724,633],[792,608],[825,622],[920,630]],30),
 'square':([[735,610],[795,575],[825,540],[850,608],[920,630],[995,620],[1080,650],[1148,640],[1160,598],[1090,565],[1010,550],[955,575],[920,630]],35),
 'tavern':([[1010,550],[1060,535],[1090,518]],19),
 'alchemist':([[770,630],[715,603],[650,580],[620,563]],23),
 'stairs':([[825,540],[795,495],[784,449],[756,414],[725,388],[717,372],[743,340],[772,317],[810,300],[870,269],[925,234],[1000,198],[1080,167],[1140,159]],18),
 'upperhouse':([[810,300],[755,306],[696,309],[638,319],[593,337],[557,335],[536,315],[511,296],[488,284]],15),
 'shrine':([[903,247],[868,228],[846,207],[821,181],[790,163],[752,165]],16),
 'stables':([[1148,640],[1156,684],[1190,708],[1215,720]],21),
 'dock':([[1156,684],[1171,733],[1210,776],[1268,814],[1340,835]],22)
}
im=Image.new('RGBA',(1536,1024),(0,0,0,255));d=ImageDraw.Draw(im)
for points,width in paths.values():
 d.line([tuple(p) for p in points],fill='white',width=width,joint='curve')
 for x,y in points:d.ellipse((x-width/2,y-width/2,x+width/2,y+width/2),fill='white')
# Broader open paving in the village square; excludes the well and buildings.
d.polygon([(730,615),(790,590),(850,612),(930,615),(994,575),(1080,581),(1139,615),(1142,655),(1085,675),(1000,648),(920,656),(820,649)],fill='white')
d.ellipse((860,536,944,594),fill='black') # well and its stone base
im.save('dist/village/walkable-rpg.png')
Path('dist/village/rpg-floor-routes.json').write_text(json.dumps(paths,indent=2))
print('RPG floor mask generated')
