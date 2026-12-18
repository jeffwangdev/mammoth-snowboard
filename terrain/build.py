"""Build terrain/routes.js with pmtiles, mapbox-vector-tile and shapely."""
import gzip
import hashlib
import json
import math
import sys
from pathlib import Path

import mapbox_vector_tile
from pmtiles.reader import all_tiles
from shapely.affinity import translate
from shapely.geometry import LineString, Point, shape
from shapely.ops import substring

data = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(data).hexdigest() == 'c2ef3f52f95a4917baa935d461b28af9526c0af1bcee0c74ee314a90085006c8'
# Ordered by downhill direction. Lengths identify overlapping tile fragments
# of each individual way in the pinned archive, before removing buffers.
selection = {'Holiday': [739,396], 'St. Anton': [2129],
             'Upper Road Runner': [152,2324,1258], 'Dragons Tail': [1024]}
segments = {}
contours = []
for (z,x,y), blob in all_tiles(lambda offset,n: data[offset:offset+n]):
    if z != 14:
        continue
    layers = mapbox_vector_tile.decode(gzip.decompress(blob))
    for key in ['piste','contour']:
        for feature in layers.get(key,{}).get('features',[]):
            props = feature['properties']
            name = props.get('name')
            if key == 'piste' and name not in selection:
                continue
            geom = translate(shape(feature['geometry']),4096*(x-2775),4096*(6343-y))
            for line in getattr(geom,'geoms',[geom]):
                if key == 'contour':
                    contours.append((line,props['ele']))
                else:
                    assert props['oriented']
                    segments[name,round(line.length*.473)] = line

routes = {}
scale = 40075016.686 * math.cos(math.radians(37.635)) / 2**26
for name, parts in selection.items():
    trail = segments[name,parts[0]]
    for part in parts[1:]:
        continuation = segments[name,part]
        # Splice where the existing endpoint projects onto the next tile.
        end = Point(trail.coords[-1])
        assert continuation.distance(end)*scale < 4
        rest = substring(continuation,continuation.project(end),continuation.length)
        trail = LineString(list(trail.coords)+list(rest.coords)[1:])
    hits = []
    for contour, elevation in contours:
        crossing = trail.intersection(contour)
        for pt in getattr(crossing,'geoms',[crossing]):
            if isinstance(pt,Point) and not pt.is_empty:
                hits.append((round(trail.project(pt)*scale),elevation))
    profile = []
    for dist, elevation in sorted(set(hits)):
        if not profile or elevation < profile[-1][1]:
            profile.append([dist,elevation])
    assert len(profile)>=4
    length = round(trail.length*scale)
    count = math.ceil(length/15)
    points = []
    for i in range(count+1):
        pt = trail.interpolate(i/count,normalized=True)
        points.append([round(pt.x*scale,1),round(pt.y*scale,1)])
    routes[name] = dict(length=length,points=points,profile=profile)
    print(name,length,profile[0],profile[-1])
Path(__file__).with_name('routes.js').write_text(
    '// © OpenStreetMap contributors, USGS 3DEP via SnowBuddy. ODbL 1.0. See README.md.\nconst mappedRuns = '+
    json.dumps(routes,separators=(',',':'))+';\n')
