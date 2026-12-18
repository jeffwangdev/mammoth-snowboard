"""Build terrain/routes.js and mountain.webp from the pinned SnowBuddy archive."""

import gzip
import hashlib
import json
import math
import sys
from pathlib import Path
from collections import defaultdict
from itertools import product

import numpy as np
from scipy.interpolate import griddata
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw

import mapbox_vector_tile
from pmtiles.reader import all_tiles
from shapely.affinity import translate
from shapely.geometry import LineString, Point, shape
from shapely.ops import substring

data = Path(sys.argv[1]).read_bytes()
assert (
    hashlib.sha256(data).hexdigest()
    == "c2ef3f52f95a4917baa935d461b28af9526c0af1bcee0c74ee314a90085006c8"
)
# Ordered by downhill direction. Lengths identify overlapping tile fragments
# of each individual way in the pinned archive, before removing buffers.
selection = {
    "Holiday": [739, 396],
    "St. Anton": [2129],
    "Upper Road Runner": [152, 2324, 1258],
    "Dragons Tail": [1024],
}
selection.update(
    {
        "Cornice Bowl": [448],
        "Saddle Bowl": [775],
        "Stump Alley": [682, 335],
        "Climax": [100, 432],
        "Christmas Bowl": [717],
        "Center Bowl": [621],
        "Lower Road Runner": [489, 344],
        "Lower Road Runner (green)": [164, 595],
        "Follow Me": [1039],
        "Hully Gully": [892],
        "Lupin": [528, 1138, 138],
        "Little Bird": [908, 118],
        "Sesame Street West": [322, 345],
        "Broadway": [976, 85],
    }
)
lifts = {
    "P": "Panorama Gondola Upper",
    "23": "Chair 23",
    "3": "Face Lift Express",
    "8": "Chair 8",
    "15": "Eagle Express",
    "16": "Canyon Express",
    "17": "Schoolyard Express",
    "11": "Discovery Express",
    "1": "Broadway Express",
    "2": "Stump Alley Express",
}
cables = defaultdict(list)
pistes = []
segments = {}
contours = []
for (z, x, y), blob in all_tiles(lambda offset, n: data[offset : offset + n]):
    if z != 14:
        continue
    layers = mapbox_vector_tile.decode(gzip.decompress(blob))
    for key in ["piste", "contour", "lift"]:
        for feature in layers.get(key, {}).get("features", []):
            props = feature["properties"]
            name = props.get("name")
            geom = translate(shape(feature["geometry"]), 4096 * (x - 2775), 4096 * (6343 - y))
            for line in getattr(geom, "geoms", [geom]):
                if key == "contour":
                    contours.append((line, props["ele"]))
                elif key == "lift" and name:
                    cables[name].append(line)
                else:
                    pistes.append(line)
                    if name in selection:
                        size = round(line.length * 0.473)
                        # The last short Lupin link starts exactly at the previous endpoint.
                        assert props.get("oriented") or (name, size) == ("Lupin", 138)
                        segments[name, size] = line

routes = {}
scale = 40075016.686 * math.cos(math.radians(37.635)) / 2**26
for name, parts in selection.items():
    way = name.removesuffix(" (green)")
    trail = segments[way, parts[0]]
    for part in parts[1:]:
        continuation = segments[way, part]
        # Splice where the existing endpoint projects onto the next tile.
        end = Point(trail.coords[-1])
        assert continuation.distance(end) * scale < 4
        rest = substring(continuation, continuation.project(end), continuation.length)
        trail = LineString(list(trail.coords) + list(rest.coords)[1:])
    hits = []
    for contour, elevation in contours:
        crossing = trail.intersection(contour)
        for pt in getattr(crossing, "geoms", [crossing]):
            if isinstance(pt, Point) and not pt.is_empty:
                hits.append((round(trail.project(pt) * scale), elevation))
    profile = []
    for dist, elevation in sorted(set(hits)):
        if not profile or elevation < profile[-1][1]:
            profile.append([dist, elevation])
    assert len(profile) >= 2
    length = round(trail.length * scale)
    count = math.ceil(length / 15)
    points = []
    for i in range(count + 1):
        pt = trail.interpolate(i / count, normalized=True)
        points.append([round(pt.x * scale, 1), round(pt.y * scale, 1)])
    routes[name] = dict(length=length, points=points, profile=profile)
    print(name, length, profile[0], profile[-1])


# South up so the summit is above the lodges. Rejoin lift fragments by
# choosing the most distant loading and unloading endpoints.
def terminals(name):
    parts = cables[name]
    a, b = max(
        product([p.coords[0] for p in parts], [p.coords[-1] for p in parts]),
        key=lambda pair: math.dist(*pair),
    )
    return [[round(v * scale, 1) for v in pt] for pt in (a, b)]


bounds = [7200, 10500, -5700, 17900]
network = dict(
    bounds=[round(b * scale, 1) for b in bounds],
    lifts={key: dict(name=name, ends=terminals(name)) for key, name in lifts.items()},
)
Path(__file__).with_name("routes.js").write_text(
    "// © OpenStreetMap contributors, USGS 3DEP via SnowBuddy. ODbL 1.0. See README.md.\n"
    + "const mappedRuns = "
    + json.dumps(routes, separators=(",", ":"))
    + ";\n"
    + "const mountain = "
    + json.dumps(network, separators=(",", ":"))
    + ";\n"
)

# Rasterize an original shaded-relief map from the same contour vertices.
w, h = 1200, 960
east, south, west, north = bounds
vertices = {(x, y): z for line, z in contours for x, y in line.coords}
xs, ys = np.meshgrid(np.linspace(east, west, w), np.linspace(south, north, h))
height = griddata(list(vertices), list(vertices.values()), (xs, ys))
assert np.isfinite(height).all()
dy, dx = np.gradient(gaussian_filter(height, 4))
light = np.clip(0.52 + 0.23 * dx - 0.19 * dy + (height - 3000) / 1350, 0, 1)
low = np.array([47, 108, 124])
high = np.array([206, 232, 239])
image = Image.fromarray((low + (high - low) * light[:, :, None]).astype("uint8"))
draw = ImageDraw.Draw(image, "RGBA")


def stroke(line, color, width):
    draw.line(
        [((x - east) * w / (west - east), (y - south) * h / (north - south)) for x, y in line.coords],
        fill=color,
        width=width,
        joint="curve",
    )


for line, z in contours:
    stroke(line, (22, 75, 99, 55), 2 if z % 100 == 0 else 1)
for line in pistes:
    stroke(line, (248, 255, 255, 185), 4)
for parts in cables.values():
    for line in parts:
        stroke(line, (20, 57, 77, 180), 3)
image.save(Path(__file__).with_name("mountain.webp"), quality=92)
