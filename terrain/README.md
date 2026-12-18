# Mammoth route data

[Download the derived route database](routes.js). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via [SnowBuddy ski map data](https://github.com/helee-now/snowbuddy-ski-map-data/tree/89f61ea94322597db6b599a7a130542130628f6d). Contours courtesy of [USGS 3DEP](https://www.usgs.gov/3d-elevation-program). This adapted database is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Rebuild from the repository root with Python, pmtiles, mapbox-vector-tile, shapely, NumPy, SciPy and Pillow. The script checks the archive against the published SHA-256 before use.

```sh
curl -fL https://raw.githubusercontent.com/helee-now/snowbuddy-ski-map-data/89f61ea94322597db6b599a7a130542130628f6d/data/mammoth-mountain-v4-ski.pmtiles -o /tmp/m.pmtiles
python3 terrain/build.py /tmp/m.pmtiles
```

The 18 downhill sections and ten lift lines come from zoom 14. Points use local east/north metres at equal intervals of about 15 m along the trail. The origin is the southwest corner of tile 2775/6343. Length is approximate plan distance. Profile pairs give distance along the trail and elevation in metres at descending 20 m contour crossings. Local rises are filtered. Drop spans the first to last observed contours.

The build also writes mountain.webp. Shaded relief interpolates the contour vertices. White trails and dark lifts overlay the contours. This original map places south at the top with exaggerated north–south spacing. The menu projects the chosen route and lift endpoints into the same bounds. Pin leaders run to the upper terminals. Resort labels are approximate. The in-game inset uses distance from the start for vertical position and the playable centerline for horizontal position. The dot travels from the top of the inset to the bottom on every descent.

## Playable connections

| Lift | Mapped descent options |
| --- | --- |
| 23 | Cornice Bowl → Saddle Bowl → McCoy → Stump Alley |
| Panorama Upper | Climax → Christmas Bowl → McCoy → Stump Alley, Upper Road Runner alone, or Upper and Lower Road Runner |
| 3 | Center Bowl → McCoy → Stump Alley, or St. Anton |
| 1 and 2 | Broadway and Stump Alley respectively |
| 8 and 11 | Holiday and Sesame Street West respectively |
| 15, 16 and 17 | Lupin, Follow Me → Hully Gully, and Little Bird respectively |

Only the 13 runs accessed from these lift pins are playable. All McCoy choices lead to The Mill if the player passes the station.

The orange dashed connections bridge gaps between imported paths. The lift-to-trail approach is a transfer before play. Play starts at the first piste vertex. Internal gaps, including the split between Lower Road Runner ways, are straight game links counted in the distance. McCoy uses the lower endpoint of Panorama Upper. A trail's named destination indicates its game finish area. These links, finishes and routes are for gameplay only and may cross unrideable terrain.

The game resamples connected paths by distance. A short moving average of the cross-track heading controls lateral travel. Steeper traverses reduce forward progress for Adam and Babyzilla. The McCoy approach straightens for the two lanes. The station marker on the progress bar shows the optional finish. Widths, hazards and speeds are arcade choices.
