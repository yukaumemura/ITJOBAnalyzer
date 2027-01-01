"""Build local fare / scheduled travel profiles for the credited GTFS feeds.
Usage: python3 tools/prepare-fares.py path/to/transit (feeds.json and gt/{index}.zip).
"""
import csv,gzip,io,json,sys,zipfile
from pathlib import Path
from collections import defaultdict
from math import cos,radians
import numpy as np
from scipy.spatial import cKDTree

src=Path(sys.argv[1])
root=Path('public/transit')
output=root/'fares'
output.mkdir(exist_ok=True)
feeds=json.loads((src/'feeds.json').read_text())['body']
snapshot='2026-12-27'
credits={tuple(row[2:4]):idx for idx,row in enumerate(json.loads((root/'feeds.json').read_text())) if row[6]<=snapshot<=row[7]}
def clean(s):
    return ' '.join(s.replace('\u200b','').replace('\ufeff','').split())[:150]
def encode(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
def minute(s):
    if not s:return None
    h,m,*_=s.split(':')
    return int(h)*60+int(m)
def distances(points,path):
    if not all(y and x for y,x in points):return [None]*len(points),0
    scale=[111.195,111.195*cos(radians(points[0][0]))]
    coords=np.array(points)*scale
    if len(path)>1:
        road=np.array([p[1:] for p in sorted(path)])*scale
        gap,at=cKDTree(road).query(coords)
        if max(gap)<0.25 and np.all(np.diff(at)>=0):
            d=np.r_[0,np.linalg.norm(np.diff(road,axis=0),axis=1).cumsum()][at]
            return np.rint(d*1000).astype(int).tolist(),1
    d=np.r_[0,np.linalg.norm(np.diff(coords,axis=0),axis=1).cumsum()]
    return np.rint(d*1000).astype(int).tolist(),0
def build(z,x):
    files={p.split('/')[-1].split('.')[0]:p for p in z.namelist() if p.endswith(('.txt','.csv'))}
    def read(name,cols):
        if name not in files:return
        with z.open(files[name]) as handle:
            rows=csv.reader(io.TextIOWrapper(handle,encoding='utf-8-sig',newline=''))
            fields=[f.strip() for f in next(rows,[])]
            keys=[fields.index(k) if k in fields else -1 for k in cols.split()]
            for row in rows:
                if row:yield tuple(row[k].strip() if 0<=k<len(row) else '' for k in keys)
    agencies={k:clean(v) for k,v in read('agency','agency_id agency_name')}
    default=next(iter(agencies.values())) if len(agencies)==1 else x['organization_name']
    routes={}
    for rid,op,s,l in read('routes','route_id agency_id route_short_name route_long_name'):
        line=l if not s or l.startswith(s) else (s+' '+l).strip()
        routes[rid]=[agencies.get(op) or default,clean(line or x['feed_name'])]
    names,zones,stops={},{'':0},{}
    for sid,n,y,a,zone in read('stops','stop_id stop_name stop_lat stop_lon zone_id'):
        n=clean(n)
        stops[sid]=(names.setdefault(n,len(names)),zones.setdefault(zone,len(zones)),(float(y or 0),float(a or 0)))
    trips={t:(r,sh) for t,r,sh in read('trips','trip_id route_id shape_id') if r in routes}
    times=defaultdict(list)
    for t,s,seq,a,b,p,d in read('stop_times','trip_id stop_id stop_sequence arrival_time departure_time pickup_type drop_off_type'):
        if t in trips and s in stops:times[t].append((int(seq),s,minute(a or b),minute(b or a),int(p=='1')+2*int(d=='1')))
    patterns=defaultdict(list)
    for t,rows in times.items():
        r,sh=trips[t]
        rows.sort()
        if len(rows)>1:patterns[r,sh,tuple((s,c) for _,s,_,_,c in rows)].append(rows)
    del times
    paths=defaultdict(list)
    for sh,seq,y,a in read('shapes','shape_id shape_pt_sequence shape_pt_lat shape_pt_lon'):
        if sh and seq and y and a:paths[sh].append((int(seq),float(y),float(a)))
    result=defaultdict(list)
    for (r,sh,pattern),samples in patterns.items():
        # Pick a real trip with median duration. Keep separate arrival/departure offsets.
        rows=sorted(samples,key=lambda t:(t[-1][2] or 0)-(t[0][3] or 0))[len(samples)//2]
        dist,mode=distances([stops[s][2] for s,c in pattern],paths.get(sh,[]))
        at=rows[0][3] or 0
        result[r].append([len(samples),mode,[[*stops[s][:2],a-at if a is not None else None,b-at if b is not None else None,m,c] for (_,s,a,b,c),m in zip(rows,dist)]])
    del paths,patterns,trips
    prices={fid:int(float(p)) for fid,p,c in read('fare_attributes','fare_id price currency_type') if c=='JPY' and p.split('.')[0].isdecimal() and float(p).is_integer()}
    rules=defaultdict(lambda:defaultdict(dict))
    skip=set()
    for fid,r,a,b,contains in read('fare_rules','fare_id route_id origin_id destination_id contains_id'):
        if contains:skip.add(r)
        if a not in zones or b not in zones:continue
        group=rules[r][zones[a]]
        k=zones[b]
        value=prices.get(fid,-1)
        group[k]=value if group.get(k,value)==value else -1
    if '' in skip:rules.clear()
    else:
        for r in skip:rules.pop(r,None)
    return [list(names),rules[''],[[*routes[r],rules.get(r,{}),pats] for r,pats in result.items()]]
index=defaultdict(list)
for i,x in enumerate(feeds):
    fid=credits.get((x['organization_id'],x['feed_id']))
    if fid is None:continue
    try:
        with zipfile.ZipFile(src/'gt'/f'{i}.zip') as z: data=build(z,x)
        payload=gzip.compress(encode(data),compresslevel=6,mtime=0)
        (output/f'{fid}.bin').write_bytes(payload)
        for j,(company,line,*_) in enumerate(data[2]):index[company,line].append([fid,j])
        print(i,fid,len(payload),flush=True)
    except Exception as e: raise RuntimeError(f'feed {i} failed') from e
(output/'index.json').write_bytes(encode([[*key,val] for key,val in index.items()]))
