"""Join P11-22_GML.zip to the same municipality polygons used by the map.
Run from the project root: python3 tools/prepare-bus-localities.py P11-22_GML.zip
Optionally pass the path to GTFS stop extracts as a second argument:
  <index into public/transit/feeds.json>.csv, rows of name,longitude,latitude.
Requires shapely >= 2.0. Only the compact route membership lists are shipped.
"""
import csv, io, json, sys, zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict, Counter
from pathlib import Path
import shapely

root = Path('public')
read = lambda file: json.loads(file.read_text())
areas = read(root/'map/areas.json')
places = {name for p in areas for code, name in p['cities'] if not code.endswith('000')}
qualified = {p['name']+name: name for p in areas for code, name in p['cities']}
def municipality(op):
    label = qualified.get(op, op)
    for suffix in ['役所','役場']:
        if label.endswith(suffix):
            label = label[:-len(suffix)]
    parts = label.split('・')
    return parts if all(x in places for x in parts) else []

def clean(x):
    return ' '.join((x or '').replace('\u200b','').replace('\ufeff','').split())[:150]

feed_locations = defaultdict(list)
if len(sys.argv)>2:
    for index,(org,label,*_) in enumerate(read(root/'transit/feeds.json')):
        path = Path(sys.argv[2])/f'{index}.csv'
        if path.is_file():
            with path.open() as handle:
                feed_locations[f'{label} {org}'].extend((clean(n),float(x),float(y)) for n,x,y in csv.reader(handle))

def coordinates(z, pref, feeds):
    with zipfile.ZipFile(io.BytesIO(z.read(f'P11-22_{pref}_GML.zip'))) as data:
        document = ET.fromstring(data.read(next(f for f in data.namelist() if f.endswith('.xml') and 'META' not in f)))
    points = {next(iter(p.attrib.values())): list(map(float,p[0].text.split()))[::-1] for p in document.findall('{*}Point')}
    stops = document.findall('{*}BusStop')
    xy = [points[next(iter(s.find('{*}loc').attrib.values())).lstrip('#')] for s in stops]
    polygons = [f for f in read(root/f'map/{pref}.json')['features'] if f['properties']['name'] in places]
    shapes = [shapely.geometry.shape(f['geometry']) for f in polygons]
    tree = shapely.STRtree(shapes)
    locations = defaultdict(set)
    points = shapely.points(xy)
    for i, j in zip(*tree.query(points, predicate='intersects')):
        locations[i].add(polygons[j]['properties']['name'])
    # Coastlines and borders in this map are simplified. For boundary stops
    # only, allow a small offset inside the stop's own prefecture.
    for i in set(range(len(stops))) - locations.keys():
        j = tree.nearest(points[i])
        if points[i].distance(shapes[j]) < 0.0015:
            locations[i].add(polygons[j]['properties']['name'])
    routes = defaultdict(set)
    same_stop = defaultdict(set)
    for i,s in enumerate(stops):
        op = clean(s.findtext('{*}boc'))
        name = clean(s.findtext('{*}bsn'))
        same_stop[op,name].update(locations[i])
        for route in s.findall('{*}bri/{*}brn'):
            routes[op,clean(route.text)].update(locations[i])
    gtfs = defaultdict(set)
    for title in feeds:
        feed = feed_locations[title]
        if not feed: continue
        pts = shapely.points([(x,y) for _,x,y in feed])
        for i, j in zip(*tree.query(pts, predicate='intersects')):
            gtfs[title,feed[i][0]].add(polygons[j]['properties']['name'])
    return routes, same_stop, gtfs

stats = Counter()
with zipfile.ZipFile(sys.argv[1]) as archive:
    for area in areas:
        pref = area['id']
        file = root/f'transit/bus-{pref}.json'
        names,rows = read(file)[:2]
        routes, same_stop, gtfs = coordinates(archive,pref,{r[4] for r in rows if r[3].startswith('GTFS')})
        local = {name for code,name in area['cities']}
        index = defaultdict(list)
        sources = {}
        for i,(op,line,stops,tag,terms) in enumerate(rows):
            cities = set(routes[op,line])
            admin = municipality(op)
            if admin:
                sources[op] = admin
                cities.update(local.intersection(admin))
            if tag.startswith('GTFS'):
                # Reuse only unambiguous operator + stop pairs in this prefecture.
                for n in stops:
                    matches = gtfs[terms,names[n]] or same_stop[op,names[n]]
                    if len(matches)==1:
                        cities.update(matches)
            if not cities and admin: cities.update(admin)
            for city in cities:
                index[city].append(i)
            stats['geocoded '+tag if cities else 'unmatched '+tag] += 1
        stats['menus'] += len(index)
        file.write_text(json.dumps([names, rows, dict(sorted(index.items())), sources], ensure_ascii=False,separators=(',',':')))
print(stats)
