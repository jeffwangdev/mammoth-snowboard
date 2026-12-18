# Gameplay quick reference

V0.19 runs as classic scripts in the order listed at the end of index.html. Edit the owning source and update this note when the behavior changes.

| Area | Source | Behavior |
| --- | --- | --- |
| Start | terrain/lifts.js, style.css | Ten lift tops, 13 selectable descents. Dragons Tail and seven arcade options live under the expanding menu. The three-second ride has skip and reduced-motion paths. |
| Trails | trails.js, terrain/play.js | The 14 mapped courses use profiles and headings. The seven classic courses use arcade curves. Use [the terrain guide](../terrain/README.md) for data and access links. |
| Run | game.js | Menu → lift → play → catch or finish → results. Pause and retry retain the selected route. Touch movement accumulates over 44 CSS pixels per direction. Release straightens. A ground tap jumps. In air, swipe sideways to spin or vertically to flip. Physics steps are capped at 20 ms. |
| Chase | chase.js | Starts at 45% of finite distance or 900 m in endless. Isolated crashes get recovery protection. Repeated falls are dangerous. Babyzilla can eat passed skiers and mammoths. |
| Artwork | directional.js, sprites.js | Signed edge selects the ride pose. Physics drives air tricks and recovery. Approved PNGs live under assets. See [sprite notes](../assets/SPRITE_INTEGRATION.md). |
| Finish | game.js, results.js | Scores persist locally under `mammoth-v08-records`. The base finish uses a separate ` / Base` suffix. The recap shows eight stats. |

## Camera and trail

- World coordinates use lateral x and downhill z. Distance is 0.14 m per downhill pixel. The canvas shows 600 world pixels across. Height adapts to the play area between 760 and 1200. `sx(v)` keeps the rider at half width. The board sits 26 pixels below mid-height to center the standing pose.
- `width(z)` adds 465 to each course width before the existing 80–100% variation. Even the narrowest section exceeds the viewport. Grooming lines show the turn when the banks are offscreen. Keep spawn and cleanup distances relative to the visible area above and below the board.
- McCoy's divider sits 85 world pixels left of the centerline. Cross to the left on the snow to stop. Riding through carries time, chase, rings and score onto Stump Alley.

## Collision tuning

`touchesHazard` in game.js tests an ellipse around the snow contact point. The following radii are in world pixels. Artwork offsets and shadows do not expand the contact area.

| Object | Across | Downhill |
| --- | ---: | ---: |
| Tree | 16 | 10 |
| Rock | 19 | 11 |
| Skier | 14 | 9 |
| Lift tower | 16 | 10 |

A missing obstacle sprite cannot cause a crash. Rocks are drawn directly. At 20 units of air or higher only towers remain solid. Ramps and rings use their own 55-pixel horizontal reach. Forest layers, lodge artwork and mammoths are decorative.
