"""Derive navigation centerlines independently from the painted road material.

Unlike the former line-stroke-based walkability check, this measures cross-road
edges from a pixel classifier trained on the illustration itself. It preserves
junctions and the physically exact bridge center arc.
"""

import ast
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_closing, distance_transform_edt, gaussian_filter

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'dist/village-2d'
SRC = SITE / 'index.html'
ROAD_SCORE = ROOT / 'road-surface-analysis.npz'


def source_network():
    source = SRC.read_text()
    bridge = ast.literal_eval(re.search(r'const bridgeCentre=(\[.*?\]);', source, re.S).group(1))
    body = re.search(r'const authoredRoadLines=\[(.*?)\n    \];', source, re.S).group(1)
    body = re.sub(r'//[^\n]*', '', body)
    body = body.replace('[...bridgeCentre]', repr(bridge))
    return ast.literal_eval('['+body+']'), source


def score_at(field, xy):
    x,y=xy
    h,w=field.shape
    if not (0<=x<w-1 and 0<=y<h-1):return 0.
    ix,iy=int(x),int(y);dx=x-ix;dy=y-iy
    return float(field[iy,ix]*(1-dx)*(1-dy)+field[iy,ix+1]*dx*(1-dy)
                 +field[iy+1,ix]*(1-dx)*dy+field[iy+1,ix+1]*dx*dy)


def normal(a,b):
    diff=np.array(b, dtype='float64')-a
    n=np.linalg.norm(diff)
    return np.array([-diff[1],diff[0]])/max(n,1.)


def refine_line(line, painted, clearance, shared, max_offset=23, threshold=.46,
                lock=None):
    """Cross-sectional midpoints, then continuity-regularized dynamic program.

    Junction endpoints remain exactly where the network expects them; all
    intermediate points are sampled every 7px and independently corrected.
    """
    points=[np.array(q,dtype='float64') for q in line]
    samples=[points[0]];anchored={0:line[0]}
    for idx,(a,b) in enumerate(zip(points[:-1],points[1:])):
        d=np.linalg.norm(b-a);n=max(1,int(np.ceil(d/7)))
        samples.extend([a+(b-a)*j/n for j in range(1,n+1)])
        if tuple(line[idx+1]) in shared:
            anchored[len(samples)-1]=line[idx+1]
    anchored[len(samples)-1]=line[-1]
    if lock:
        for j,p in enumerate(samples):
            if lock(float(p[0]),float(p[1])):anchored[j]=p.tolist()
    if len(samples)<3:return line,[]
    # A 1-D medial calculation at each station is deliberately independent of
    # the old route width. Full mask skeletons branch unpredictably in plazas.
    normals=[];proposals=[];radii=[]
    for j,p in enumerate(samples):
        tangent=samples[min(len(samples)-1,j+2)]-samples[max(0,j-2)]
        perp=normal([0,0],tangent)
        normals.append(perp)
        offsets=np.arange(-48,49,dtype='float64')
        values=[score_at(painted,p+perp*v) for v in offsets]
        run=np.array(values)>=threshold
        # The painted road segment containing the old waypoint; if that old
        # waypoint was off road, use the nearest continuous segment instead.
        groups=[];first=None
        for k,v in enumerate(run):
            if v and first is None:first=k
            if first is not None and (not v or k==len(run)-1):
                last=(k-1 if not v else k)
                groups.append((first,last))
                first=None
        if not groups:
            proposals.append(0.);radii.append(0.);continue
        groups.sort(key=lambda ab:(max(0,ab[0]-48,48-ab[1]),abs((ab[0]+ab[1])/2-48)))
        lo,hi=groups[0]
        median=(lo+hi)/2-48
        target=float(np.clip(median,-max_offset,max_offset))
        proposals.append(target)
        radii.append((hi-lo+1)/2)
    # Dynamic program makes gentle walking curves instead of jagged zigzags.
    # Endpoint anchors keep graph connectivity exact; route geometry is
    # checked against physical collisions later in the browser.
    choices=np.arange(-30,31,2,dtype='float64')
    n=len(samples);k=len(choices)
    states=np.full((n,k),np.inf)
    prior=np.zeros((n,k),dtype='int16')
    for t in range(n):
        target=proposals[t]
        local=(choices-target)**2*.044+np.abs(choices)*.075
        for z,v in enumerate(choices):
            q=samples[t]+normals[t]*v
            sc=score_at(painted,q)
            c=score_at(clearance,q)
            if sc<threshold or c<4.5:local[z]+=350+(threshold-sc)*100
            else:local[z]+=max(0,14-c)*.32
        if t in anchored:local+=(choices**2)*24
        if t==0:
            states[t]=local
            continue
        for z,v in enumerate(choices):
            possible=states[t-1]+.30*(choices-v)**2
            best=np.argmin(possible)
            states[t,z]=possible[best]+local[z]
            prior[t,z]=best
    ix=np.argmin(states[-1]); offsets=[]
    for j in range(n-1,-1,-1):
        offsets.append(choices[ix]);ix=prior[j,ix]
    offsets=offsets[::-1]
    result=[(samples[j]+normals[j]*offsets[j]).tolist() for j in range(n)]
    for i,p in anchored.items():result[i]=p[:]
    # Extract the meaningful bends; maintain meter-ish spacing of 15 px.
    sparse=[result[0]]
    for j in range(1,len(result)-1):
        if j in anchored or j%2==0:sparse.append(result[j])
    sparse.append(result[-1])
    return [[round(float(x),1),round(float(y),1)] for x,y in sparse],list(zip(proposals,radii,offsets))


def main():
    lines,source=source_network()
    count={}
    for line in lines:
        for p in line:
            key=tuple(p);count[key]=count.get(key,0)+1
    shared={p for p,n in count.items() if n>1}
    source_scores=np.load(ROAD_SCORE)['smooth']
    # Uncertain dark grout/bush shadows should not split visible paths into
    # islands; a local closing repairs tiny holes without bridging gardens.
    surface=binary_closing(source_scores>.49,iterations=2)
    mask=gaussian_filter(surface.astype('float32'),sigma=2)
    clearance=distance_transform_edt(surface).astype('float32')
    result=[];stats=[]
    for i,line in enumerate(lines):
        if i==11: # arched bridge is an artist-surveyed protected special case
            refined=line
            meta=[]
        else:
            # Garden fences, the rocky bank, and cottage stairs impose a
            # stricter physical corridor than colour segmentation alone.
            limit={8:10,12:12,15:11,16:5}.get(i,23)
            keep={
                8:lambda x,y:140<x<280 and y>545,
                # Pine needles are now handled with depth-sorted foreground
                # foliage, so the river road need not detour around the crown.
                16:lambda x,y:1260<x<1335 and 410<y<610,
            }.get(i)
            refined,meta=refine_line(line,mask,clearance,shared,
                                      max_offset=limit,lock=keep)
        result.append(refined)
        shifts=[np.linalg.norm(np.array(a)-np.array(b)) for a,b in zip(
            refined,[line[0]]+line[1:])] if len(line)==len(refined) else []
        stats.append({'index':i,'old_points':len(line),'new_points':len(refined),
                      'max_survey_midpoint':round(max([abs(a) for a,_,_ in meta],default=0),1),
                      'median_road_half_width':round(float(np.median([b for _,b,_ in meta])),1) if meta else None})
    (ROOT/'road-centerline-candidates.json').write_text(json.dumps(result,indent=2))
    (ROOT/'road-centerline-survey.json').write_text(json.dumps(stats,indent=2))
    (SITE/'road-centerlines-v1.js').write_text(
        '// Willowmere: image-measured dirt/cobble centreline survey; generated by refine_road_centerlines.py.\n'
        + 'window.preciseRoadLines=' + json.dumps(result,separators=(',',':')) + ';\n')
    im=Image.open(SITE/'willowmere-overworld-lamps-v2.png').convert('RGBA')
    for series,colour in [(lines,(255,85,75,175)),(result,(85,225,235,220))]:
        draw=ImageDraw.Draw(im,'RGBA')
        for line in series:
            draw.line([(int(a),int(b)) for a,b in line],fill=colour,width=3,joint='curve')
    im.resize((768,512)).save(ROOT/'road-centerline-comparison.png')
    print(json.dumps(stats,indent=2))


if __name__=='__main__':main()
