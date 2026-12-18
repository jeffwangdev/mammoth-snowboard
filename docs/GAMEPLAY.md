# Gameplay quick reference

V0.24 runs as classic scripts in the order listed at the end of index.html. Edit the owning source and update this note when the behavior changes.

| Area | Source | Behavior |
| --- | --- | --- |
| Start | terrain/lifts.js, style.css | Ten lift tops, 13 selectable descents. The three-second ride has skip and reduced-motion paths. |
| Trails | terrain/play.js | All 13 courses use mapped profiles and headings. Use [the terrain guide](../terrain/README.md) for data and access links. |
| Run | game.js | Menu → lift → play → catch or finish → results. Pause and retry retain the selected route. Touch movement accumulates over 44 CSS pixels per direction. Release straightens. A ground tap jumps. In air, swipe sideways to spin or vertically to flip. Physics steps are capped at 20 ms. |
| Chase | chase.js, babyzilla.js | Starts at 45% of the route. Isolated crashes get recovery protection. Repeated falls are dangerous. Babyzilla can eat passed skiers and mammoths. |
| Artwork | directional.js, sprites.js | Signed edge selects the ride pose. Right carves show the back of the jacket. Physics drives air tricks and recovery. Approved PNGs live under assets. See [sprite notes](../assets/SPRITE_INTEGRATION.md). |
| Finish | game.js, results.js | Scores persist locally under `mammoth-v08-records`. The base finish uses a separate ` / Base` suffix. The recap and run history share one snapshot of all eight stats. |
| Scores | leaderboard.js, firestore.js | Scores shows recent local runs and the shared top ten per route. See [Firebase setup and ranking](FIREBASE.md). |

## Phone layout and bite timing

- style.css scales the portrait menu and recap by viewport width and height. A phone in desktop mode may report a 980 CSS pixel layout. The map and recap must use that width. Test against the wide portrait sizes in tests/smoke.py.
- The hand closes after 0.14 seconds. A skier or mammoth must have passed Adam by at least 16 downhill pixels and be within 108 pixels of the chosen shoulder at both approach and contact. Targets within 42 pixels of center must be reachable by both hands. The grip uses the current skier pose or mammoth jump and sway.
- Her sleeves extend up to 74 pixels. She leans into longer grabs while keeping the 108-pixel range. The wire and gondolas switch layers together when the crossing at her lateral position passes her feet.
- Babyzilla releases at 0.41 seconds, bites at 0.76 seconds and finishes giggling at 1.27 seconds. A new grab can start 0.16 seconds after the bite. The rider catch freezes play and stretches the sequence to 1.70 seconds. Reduced motion suppresses the zoom, spin, recoil and flying droplets.
- V0.24 keeps the V0.21 run format and ruleset 1 for shared scores.

## Camera and trail

- World coordinates use lateral x and downhill z. Distance is 0.14 m per downhill pixel. The canvas shows 600 world pixels across. Height adapts to the play area between 760 and 1200. `sx(v)` keeps the rider at half width. The board sits 26 pixels below mid-height to center the standing pose.
- `width(z)` adds 465 to each course width before the existing 80–100% variation. Even the narrowest section exceeds the viewport. Grooming lines show the turn when the banks are offscreen. Keep spawn and cleanup distances relative to the visible area above and below the board.
- McCoy's divider sits 85 world pixels left of the centerline. Cross to the left on the snow to stop. Riding through carries time, chase, rings and score onto Stump Alley.

## Crash timing

The same 0.19 steering threshold selects both the visible turn and the crash. Before steering resets, a negative edge at or beyond the threshold selects a frontside faceplant. A positive edge selects the backside somersault. Inside the neutral range Adam skids feet first. The stop lasts 0.43 seconds, the shared get-up starts at 1.03 seconds and recovery ends at 1.65 seconds. The catch uses the height of the current crash pose to place the hands.

## Collision tuning

`touchesHazard` in game.js tests an ellipse around the snow contact point. The following radii are in world pixels. Artwork offsets and shadows do not expand the contact area.

| Object | Across | Downhill |
| --- | ---: | ---: |
| Tree | 16 | 10 |
| Rock | 19 | 11 |
| Skier | 14 | 9 |
| Lift tower | 16 | 10 |

A missing obstacle sprite cannot cause a crash. Rocks are drawn directly. At 20 units of air or higher only towers remain solid. Ramps and rings use their own 55-pixel horizontal reach. Forest layers, lodge artwork and mammoths are decorative.
