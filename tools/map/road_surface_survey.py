"""Experimental pixel-material survey for Willowmere's illustrated roads.

This is diagnostic, not a replacement for collision geometry. Positive and
negative samples are deliberately independent of the existing road graph, so
misplaced graph lines cannot justify themselves as 'walkable ground'.
"""

from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, sobel, distance_transform_edt
from sklearn.ensemble import ExtraTreesClassifier

ROOT = Path(__file__).resolve().parents[2]
IMG = ROOT / 'dist/village-2d/willowmere-overworld-lamps-v2.png'

# Small, verified patches of stone, dirt and bridge deck.
ROAD = [
    (251,215),(291,253),(329,319),(360,356),(420,368),(500,379),
    (196,429),(161,469),(144,527),(212,572),(301,580),(344,640),
    (346,701),(287,774),(210,791),(570,320),(560,435),(563,487),
    (620,549),(705,560),(750,541),(790,471),(923,334),(963,365),
    (1015,367),(1083,386),(1162,404),(1204,405),(1217,369),
    (950,562),(1053,597),(1108,678),(1200,670),(1260,661),
    (1350,681),(1420,673),(1478,656),(1308,484),(1308,539),
    (1274,590),(1060,706),(1010,725),(936,723),(866,733),
    (791,766),(700,809),(622,814),(560,799),(414,765),(464,778),
    (546,852),(530,908),(478,952),(738,203),(742,277),(743,340),
    (832,375),(683,536),(910,528),(790,558),
]

# Flower beds, grass, trees, roofs, fence, wall and river. Keep these off-road.
OTHER = [
    (296,461),(303,524),(203,504),(250,358),(460,315),
    (590,359),(656,339),(690,344),(720,446),(620,458),
    (760,710),(812,698),(743,748),(838,787),(875,802),
    (1038,654),(1097,764),(1170,580),(1220,585),(1200,510),
    (1150,485),(1270,520),(1080,475),(1112,465),(1270,555),
    (1410,520),(1410,612),(1218,753),(1030,916),
    (566,128),(919,149),(1230,213),(458,469),(962,455),
    (593,680),(399,881),(365,837),(205,691),(553,635),
    (458,625),(380,420),(1130,630),(1196,631),(1238,629),
    (1010,500),(830,428),(785,298),(1360,491),
]

def features(img):
    rgb = np.asarray(img.convert('RGB'), np.float32) / 255
    lab = np.asarray(img.convert('LAB'), np.float32) / 255
    # Local colour makes small lamp highlights and painted individual stones
    # less likely to dominate the semantic material classification.
    blur = np.stack([gaussian_filter(rgb[:,:,k], sigma=2) for k in range(3)], axis=-1)
    gray = rgb @ np.array([.299,.587,.114], np.float32)
    grad = np.hypot(sobel(gray, 0), sobel(gray, 1))
    var = gaussian_filter(gray*gray, 2) - gaussian_filter(gray, 2)**2
    return np.concatenate([rgb,lab,blur,grad[:,:,None],np.clip(var,0,1)[:,:,None]], axis=-1)

def survey():
    im = Image.open(IMG).convert('RGB')
    f = features(im)
    h,w = f.shape[:2]
    rng = np.random.default_rng(13)
    xx, yy, labels = [], [], []
    for lab, seeds in [(1,ROAD),(0,OTHER)]:
        for x,y in seeds:
            for dx,dy in rng.integers(-4,5,size=(35,2)):
                qx,qy=x+int(dx),y+int(dy)
                if 0<=qx<w and 0<=qy<h:
                    xx.append(qx);yy.append(qy);labels.append(lab)
    X = f[np.array(yy),np.array(xx)]
    model=ExtraTreesClassifier(n_estimators=120,min_samples_leaf=3,n_jobs=-1,
                               random_state=13,class_weight='balanced')
    model.fit(X,labels)
    scores=model.predict_proba(f.reshape((-1,f.shape[-1])))[:,1].reshape(h,w)
    # Painted material is uncertain at shadows and edge highlights. This
    # diagnostic intentionally shows continuous likelihood, not binary truth.
    likelihood=(np.clip(scores,0,1)*255).astype('uint8')
    Image.fromarray(likelihood).save(ROOT/'road-likelihood-diagnostic.png')
    rgb=np.asarray(im).copy().astype('float32')
    tint=np.stack([np.ones_like(scores)*254,np.ones_like(scores)*214,
                   np.ones_like(scores)*124],axis=-1)
    alpha=np.clip((scores-.4)*1.3,0,.48)[:,:,None]
    out=(rgb*(1-alpha)+tint*alpha).clip(0,255).astype('uint8')
    Image.fromarray(out).save(ROOT/'road-material-overlay-diagnostic.png')
    # Neighbourhood aggregation captures semantic *surface* rather than
    # individual stones, grout, fallen leaves, or lamp highlights.
    smooth=gaussian_filter(scores,sigma=5)
    roadmask=smooth>.55
    np.savez_compressed(ROOT/'road-surface-analysis.npz', smooth=smooth.astype('float32'),
                        scores=scores.astype('float32'), roadmask=roadmask)
    Image.fromarray((roadmask*255).astype('uint8')).save(ROOT/'road-surface-mask-diagnostic.png')
    d=distance_transform_edt(roadmask)
    for p in [(1102,656),(1085,383),(840,744),(735,204),(1260,611)]:
        x,y=p
        print(f'{p}: raw={scores[y,x]:.3f}, smoothed={smooth[y,x]:.3f}, clearance={d[y,x]:.1f}')

if __name__ == '__main__':
    survey()
