# Gameplay quick reference

V0.49 runs as classic scripts in the order listed at the end of index.html. Edit the owning source and update this note when the behavior changes.

| Area | Source | Behavior |
| --- | --- | --- |
| Start | terrain/lifts.js, style.css | Ten lift tops, 13 selectable descents. The three-second ride starts with Adam aboard. The illustrated lift, returning car, trees, peaks and map dot share the same animation clock. Skip, reduced motion and missing artwork all lead straight to play. |
| Trails | terrain/play.js | All 13 courses use mapped profiles and headings. Use [the terrain guide](../terrain/README.md) for data and access links. |
| Run | game.js | Menu → lift → play → catch or finish → results. Pause and retry retain the selected route. Hiding the page pauses the run until explicit resume. The top HUD Pause button opens the resume and guarded End run actions. There are no bottom buttons. Touch movement accumulates over 44 CSS pixels per direction. Release straightens. A ground tap or upward swipe jumps. In air, flick sideways to spin, drag and hold to steer or swipe vertically to flip. Physics steps are capped at 20 ms. |
| Chase | chase.js, babyzilla.js | Starts at 45% of the route. Isolated crashes get recovery protection. Repeated falls are dangerous. Babyzilla can eat passed skiers, snowboarders, followers and mammoths. |
| Artwork | directional.js, sprites.js | Signed edge selects the ride pose. Right carves show the back of the jacket. Physics drives air tricks and recovery. Approved PNGs live under assets. See [sprite notes](../assets/SPRITE_INTEGRATION.md). |
| Finish | game.js, results.js | Scores persist locally under `mammoth-v08-records`. The base finish uses a separate ` / Base` suffix. The recap and run history share one snapshot of all eight stats. |
| Scores | leaderboard.js, firestore.js | Scores shows recent local runs and the shared top ten per route. See [Firebase setup and ranking](FIREBASE.md). |

## Phone layout and bite timing

- style.css scales the portrait menu and recap by viewport width and height. A phone in desktop mode may report a 980 CSS pixel layout. The map and recap must use that width. Test against the wide portrait sizes in tests/smoke.py.
- At 45% of the run the pursuit starts with the usual 380-pixel lead. Babyzilla’s bow tie starts 150 pixels above the canvas. Her sprint eases into the current gap over 0.8 seconds of play time. Her feet determine the depth of the cable and obstacle layers throughout. She waits until the sprint ends before reaching for skiers or mammoths.
- The close-call warning starts below 220 gap units. Babyzilla tracks turns faster as she closes. A rider catch needs both the downhill separation and the visible torso within the 108-pixel shoulder reach. At center this occurs at roughly 114 gap units. When only one hand can reach, she swipes with it. Isolated falls preserve up to 160 gap units during recovery without increasing an existing lead. A second crash within six seconds is unprotected.
- The hand closes after 0.14 seconds. A skier or mammoth must have passed Adam by at least 16 downhill pixels and be within 108 pixels of the chosen shoulder at both approach and contact. Targets within 42 pixels of center must be reachable by both hands. The grip uses the current skier pose or mammoth jump and sway.
- Her sleeves extend up to 74 pixels. She leans into longer grabs while keeping the 108-pixel range. The cable and cabins share a layer. It moves behind the rider as the board clears the span at his lateral position, then behind Babyzilla as her feet clear it in her lane. A jump uses the board’s position on the snow for this comparison.
- Babyzilla releases at 0.41 seconds, bites at 0.76 seconds and finishes giggling at 1.27 seconds. A new grab can start 0.16 seconds after the bite. The rider catch freezes play and stretches the sequence to 1.70 seconds. Reduced motion suppresses the zoom, spin, recoil and flying droplets.
- V0.49 keeps the V0.21 run format and ruleset 1 for shared scores.

## Camera and trail

- World coordinates use lateral x and downhill z. Each course converts downhill pixels to map distance using `r.metersPerPixel`. The default is 0.02625 m per pixel. Upper Road Runner and Full Road Runner use 92.5% and 60.5% of the default playable length respectively, giving clean rides of about five minutes each. A slower rider can still finish. Obstacle and park placement use the course finish at `r.finishZ`.
- The playable centerline uses the mapped heading over approximately 90 m and scales its lateral component by 0.76. Interpolating the heading and integrating it for the centerline keeps the banks smooth through transitions. The inset tracks those bends. The original map distances, drop and McCoy fork stay intact.
- Cruising speed is 1.26 times the base course speed, down 10% from V0.34. The HUD and run snapshot both call `riderMph`, which removes this multiplier before converting downhill speed to MPH. Previous snapshots retain their recorded peak.
- Above 75% of a ground swipe, the board gradually cuts farther across the slope. At full edge the target downhill speed falls to 48% of local cruising pace while lateral speed approaches 90%, capped at 550 pixels per second. Release straightens the board.
- The chase uses the original gap scale and normalizes closing speed by the speed multiplier. At 85% zoom the canvas shows 706 world pixels across and 894–1412 vertically. The progress bar and route inset use a separate 600-pixel coordinate system to keep the same on-screen size. `sx(v)` keeps the rider at half width. The board sits 26 pixels below mid-height to center the standing pose.
- `width(z)` increases the V0.43 groomed width by 8% throughout the existing 80–100% variation. Even the narrowest section exceeds the viewport. Grooming lines show the turn when the banks are offscreen. Keep spawn and cleanup distances relative to the visible area above and below the board.
- The decorative forest starts at the groomed edge. Riding up to 155 pixels off the trail slows the board to 27% of normal downhill pace, with faster braking at entry and normal acceleration on return. Babyzilla holds her last on-trail pursuit speed while the rider is beyond either edge. If the chase starts there, she uses the starting section’s normal pursuit speed. On re-entry, the current grade, bends and gap determine her pace again. Crash recovery rules still apply. Individually placed trees on the groomed course are still solid.
- McCoy's divider sits 85 world pixels left of the centerline. Cross to the left on the snow to stop. Riding through carries time, chase, rings and score onto Stump Alley.

## Crash timing

The same 0.19 steering threshold selects both the visible turn and the crash. Before steering resets, a negative edge at or beyond the threshold selects a frontside faceplant. A positive edge selects the backside somersault. Inside the neutral range Adam skids feet first. The stop lasts 0.43 seconds, the shared get-up starts at 0.88 seconds and recovery ends at 1.45 seconds. During grounded recovery, downhill and lateral speed targets are 70% of normal. The slide moves 100 pixels down the screen on a turn and 68 pixels on a straight skid. It eases back to center as speed returns. The catch, shadow and snow burst use the same offset. The slide does not advance the score or chase simulation.

Each crash drops two silver beer cans from opposite pockets. They inherit some sideways momentum, bounce once and stay at their landing coordinates until offscreen. Reduced motion skips straight to the resting poses. The cans use the normal depth order and stay out of course generation, collisions and scoring.

## Collision tuning

For a grounded rider, `touchesHazard` checks the visible outlines of signs, lift poles, skiers, hot dogs and mammoths. The mammoth mask follows the current animation frame, facing, sway and hop. The rider mask includes the board, hands and can. Skiers use their current pose including ski poles. The masks ignore shadows, overhead rollers and pixels below half opacity. The comparison runs only when the obstacle base is between 32 pixels behind and 48 ahead. At other depths a tall object may briefly hide the rider.

The masks use the same drawing rectangles as the game and are cached by image and rotation rounded to 0.01 radians. Keep a clear lane for moving skiers when placing signs and towers, including on short screens.

For other obstacles, airborne checks and browsers that block canvas reads, the game expands each solid footprint by the rider's reach and rounds the corners. The table gives the object dimensions in world pixels before adding the board. The board extends 18 pixels to each side, 26 ahead and 12 behind when straight. At full edge those distances are 41, 15 and 16 respectively.

| Object | Half-width | Half-depth |
| --- | ---: | ---: |
| Tree | 33 | 13 |
| Rock | 24 | 12 |
| Skier | 17 | 14 |
| Hot dog | 23 | 14 |
| Cheering skier | 17 | 15 |
| Mammoth | 40 | 19 |
| Rail | 10.5 | 85 |
| Fun box | 27.5 | 65 |
| Lift tower | 15 | 10 |
| Mammoth sign | 47 | 10 |
| Parked groomer | 44 | 22 |

Signs and groomers alternate every 1200 pixels starting at 180. Lift crossings use the same spacing. Mammoths appear every 2400 pixels where a lane is clear. Each gets a fixed position on a clear side of the trail, away from the station and finish. The drawing and hit test use the same object. A struck obstacle draws behind the rider during the tumble.

A missing obstacle sprite cannot cause a crash. Rocks are drawn directly. At 20 units of air or higher the rider clears ordinary ground collisions. Tower shafts remain solid up to their rollers. Ramp chevrons point down the screen toward the landing. Ramps use their drawn width and rings have a 55-pixel horizontal reach. Forest layers and lodge artwork are decorative.

An airborne board can tap a visible top. `boardTapHeight` adds 25 pixels of sideways reach to the upper surface and accepts the board from 28 pixels below to 16 above it. On ascent, the lower bound includes up to 0.25 seconds of projected rise, capped at the apex. The contact pose compensates for early taps by up to 28 pixels. Level and descending taps still require at least 20 units of air. The obstacle base must be within 24 pixels behind or 48 ahead and the projected board must be close enough to the top. Leaning helmets, swaying mammoths and varying tree heights follow the drawn poses. Rail and box taps extend 25 pixels beyond either side of the deck and up to 16 pixels above it on ascent or 10 on descent. A tap consumes the obstacle once, plays its reaction, and lifts the board with a minimum upward speed of 48. Each distinct obstacle, rail or box tapped pays 200 base points immediately, even if the rider later crashes. Each new contact restarts the animation and increments the tap count, which resets at takeoff. There is no cooldown between different obstacles. Tap points are separate from the landing multiplier and grind combo bonus. Steering and pending trick points continue. Starting another trick takes priority over the 0.28-second tap animation.

impacts.js uses the ride clock for collision reactions. Struck trees shake and drop clumps of snow. Skiers fall prone and slide downhill along the combined approach and contact direction. They shout and become available for grabs again after standing up at 0.88 seconds. Exploded mammoths cannot be grabbed. Reduced motion shortens the slide, holds the board contact pose and limits shaking and particles.

## Skiers and followers

The three moving guest types share collision masks, board taps, directional falls, angry reactions and Babyzilla’s reach and grip checks. The bunless hot dog wobbles side to side and kicks the snowboard up on impact. A cheering skier pumps her fists and skids into a seated pose. Only a barrel tap collects her top and moves her into the follower formation. Her top spins toward the upper-left badge. A ground collision leaves the skier behind and sends her top onto the snow without changing the collection or multiplier. Reduced motion skips both flying animations.

crowd.js stores the lifetime count under `mammoth-bikini-tops` in browser local storage. If storage is unavailable the total lasts for the session. Followers reset on a new run. After the initial slide, followers ski staggered lines behind Adam. Each samples his recent path by downhill distance, including jumps. The first pair skis 92 pixels back. Left and right track slightly different points along the line. Lateral motion controls the carve pose, with two short ski tracks behind each follower. They cannot collide with the rider again.

Babyzilla checks reachable followers before the rider, mammoths and other guests. She finishes a follower bite before starting a rider catch. A successful grip removes only that follower and her 0.1× bonus. A missed swipe leaves the bonus intact. Collected tops remain in the collection.

The badge shows the total and the current multiplier. Each follower adds 0.1× to distance, taps, clean landings and grind earnings. The recruiting tap pays at the previous multiplier. A grind tracks the rate as each part of the deck is ridden. Shared scores include bonuses in the existing score field. The existing skier meal field counts all skiers and snowboarders.

## Terrain park

The run opens with a small center jump. Further down, park slots alternate with hazards. The layout keeps the V0.40 park and obstacle spacing. The opposite lane cycles through a skier, a hot dog and a cheering skier. If the usual landmark sites are blocked, the generator checks wider positions for signs, groomers and mammoths. A hazard within 125 pixels of the feature lane leaves at least 120 pixels for the approach. The reserved lane covers 1.375 times the flight at full speed plus 120 pixels. Ride through a small, medium, or big ramp to launch automatically for about 1.27, 1.51 or 1.86 seconds respectively. An ollie lasts about 1.08 seconds and a hop just after a grind lasts about 1.17. Vertical travel uses constant acceleration within each physics step. The time to the apex and local cruising pace determine each golden ring's position. Rings add points on a clean landing. Line up with the entry wedge to ride a rail or fun box automatically. After missing the entrance, the board can still strike either side along the full deck. Jump above the 15-pixel rail or 8-pixel box to clear it. A full grind awards 450 or 250 points respectively, and hopping off early keeps points already earned. Hop off after riding a quarter of the deck (or within 0.24 seconds after the end) and land a spin or flip for a 150-point combo bonus. Features leave space to bypass and stay clear of the McCoy fork and finish.

Drag to carve. Tap or swipe up on the hill or steering strip to ollie. A swipe-up ollie requires at least 36 CSS pixels of upward travel and more upward than horizontal displacement from the original touch. The check runs throughout the ground swipe, so a drag that starts sideways can cross the diagonal and jump. Exactly 45° keeps steering. The launch stroke is consumed so a flip needs a fresh swipe. In the air, release a horizontal swipe of more than 26 CSS pixels within 180 ms to spin. A shorter flick over 6 pixels nudges the landing. Vertical swipes trigger flips as soon as they cross the trick threshold.

Hold a sideways drag for 180 ms to steer continuously. The rider moves up to 110 world pixels per second at 44 CSS pixels of drag. Move back to center to stop or across it to reverse. A held carve carries over a ramp. On landing, the active finger keeps control of the ground carve at the same steering strength. Releasing the drag, cancelling the touch, pausing or crashing clears the hold. The steering indicator follows the held direction.

On a keyboard, use the arrows to steer on snow or spin in air, Space to jump, Z/X to flip and Escape to pause.
