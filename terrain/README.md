# Mammoth route data

[Download the derived route database](routes.js). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via [SnowBuddy ski map data](https://github.com/helee-now/snowbuddy-ski-map-data/tree/89f61ea94322597db6b599a7a130542130628f6d). Contours courtesy of [USGS 3DEP](https://www.usgs.gov/3d-elevation-program). This adapted database is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Rebuild from the repository root with Python, pmtiles, mapbox-vector-tile and shapely. The script checks the archive against the published SHA-256 before use.

```sh
curl -fL https://raw.githubusercontent.com/helee-now/snowbuddy-ski-map-data/89f61ea94322597db6b599a7a130542130628f6d/data/mammoth-mountain-v4-ski.pmtiles -o /tmp/m.pmtiles
python3 terrain/build.py /tmp/m.pmtiles
```

The four named downhill lines come from zoom 14. Each points array contains local east/north metres at equal intervals of about 15 m along the mapped line. The origin is the southwest corner of tile 2775/6343. Length is approximate plan distance. Profile pairs give distance along the trail and elevation in metres at descending 20 m contour crossings. Local rises are filtered. The displayed drop covers only the first to last observed contours.

The inset shows the north-up trace. Gameplay rotates each course to run down the screen, uses distance as forward progress and scales cross-track travel to fit steering. Widths, hazards, scenery and speeds are arcade choices. The game ends at the last mapped point. This is not a surveyed map or navigation aid.
