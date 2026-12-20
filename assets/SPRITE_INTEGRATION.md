# Approved sprite artwork

Upload and extract mammoth-sprite-pack.zip into assets/sprites/ (adam/, babyzilla/, manifest.json). Draft crops: inspect for clipped limbs, adjacent frame contamination and alignment before use. 192x192 frames, nominal anchor (96,170), 10 fps. Adam sequences: ride, carve_left, carve_right, jump, spin, backflip, crash (8 each), recovery (7). Babyzilla run (7), lunge (4), catch (4). Frontflip may reverse backflip provisionally. Preload images, use elapsed time for loops and trick progress for one-shot sequences. Avoid double rotation on baked spin/flip frames. Keep procedural fallback on load errors. Preserve V0.13 physics, controls and chase. Test startup, missing assets, animation transitions, Android performance. Binary assets not yet uploaded; this file is the handoff only.

## V0.14 integration
The extracted PNGs and manifest preserve the supplied drafts. For the corrected in-game images, see the source windows, anchors and frame selection in `sprites.js`. The last two running poses have cut-off plumes. Jump, spin and crash skip damaged poses. Both flips rotate upright tuck poses around the rider's center because the middle backflip images have overlapping bodies. Catch frames 2 and 3 include Adam. A missing required PNG falls back per sequence.

## V0.15 directional review
See [the asset requirements](directional/README.md) and [touch preview](directional/preview.html). The procedural rig replaces ride and carve playback. The physics variable edge already smooths reversals and release. Use it directly and settle the final 1.2% to neutral. Time drives knee motion only. The original jump frames remain as a fallback when the rig is unavailable.

## V0.15.1
Run `python3 assets/directional/export.py` from the root to regenerate the upper-body layer, contact sheet, atlas and offline ZIP. The torso outline samples the first neutral panel of the uploaded sheet. Its original feet and board are excluded. The runtime loads only torso.png for this layer and retains the vector fallback. Spins, flips and wipeouts still use their V0.14 illustrations.

## V0.16 animation preview
The directional renderer articulates the face and sleeves independently around the projected shoulders. Regenerate the directional package with the V0.15.1 export command. The original V0.15 ZIP remains available. The younger Babyzilla head in `assets/sprites/babyzilla/young.png` was generated from the supplied run pose. It is composited into the cached frames on load. Keep the original frames as a fallback. The last two catches restore the foreground hat and hands after compositing.

## V0.16.1
The illustrated PNGs in assets/alpine supersede the torso rig and its export instructions. See [the atlas guide](directional/README.md). The game selects full silhouettes by signed edge and uses the existing trick clips. The hand and lettering are never mirrored. The resort props use deterministic spacing and avoid nearby hazards. The lodge and gondola have no routing behavior.

## V0.16.2
GPT Image supplied three mammoth poses, three forest variants and the lift tower, using the original mammoth and cabin as references. The cabin grip is 16 px below its top at display size. Tower rollers are 137 px above each collision point. Keep the cable slope aligned with the short section in cabin.png. Background trees are clipped by the trail surface. Existing individually placed obstacle trees retain collisions.

## V0.17
GPT Image generated six wipeout poses using the approved alpine left2.png reference. Frames 0–5 in assets/wipeout are 256 px RGBA. Each draws with its own vertical offset during the stop, tumble, impact and recovery. The original crash and recovery clips remain as backups.

## V0.18
GPT Image generated the empty and occupied chairlift using assets/alpine/center.png as the visual reference. The two transparent 280 × 362 px frames in assets/alpine/chair.png and seated.png share a cable grip at about (140, 28). The boarding sequence uses the existing downhill pose and the Panorama ride uses cabin.png. The menu loads these before play and skips the sequence for reduced motion or unavailable art.

## V0.20

GPT Image produced three rear views from the original right-turn illustrations. The 256 × 256 transparent right1–3 PNGs in assets/alpine retain the binding anchor at (128, 174). The first shows a sliver of profile, the last shows the back of Adam's jacket and cap. Keep the versioned right-turn URLs in directional.js fresh when replacing frames in place.

Babyzilla's bite_0, bite_1 and bite_2 are 256 × 256 transparent PNGs generated from young.png, run_01.png and lunge_02.png. The jaws are registered separately for each image in chase.js. The 540 × 360 spray.png burst sits behind the actor. The original lunge sequence remains available during loading or on image failure.

## V0.22

GPT Image generated the four infant expressions from young.png, bite_1.png and the alpine center.png reference. The transparent girl.webp sheet contains 627 px square cells in reading order for chase, open mouth, crunch and giggle. The open mouth sits at (320, 492) in its cell. The caught recap uses the last cell.

babyzilla.js draws the jointed snowsuit, bow tie and hands. The victim draws between palms and fingers, follows the grip until release and then flies to the mouth. The original run and catch clips remain available if the face sheet fails to load.

## V0.24

GPT Image supplied the transparent chase.webp smile and stances.webp wipeouts. The 1254 px smile replaces the chase cell in girl.webp. The other expressions keep their original registration. The spray splits at (270, 225) and draws in head coordinates after the face and before the bow. Rear droplets draw behind the suit. Near droplets draw over the suit before the hands. Both follow the catch zoom.

The 1536 × 1024 wipeout sheet uses alpine/right2.png, alpine/center.png and wipeout/0.png and 4.png as references. The top row is a backside tumble and the bottom row is a straight skid. Keep the last column boundary at x = 1000 to include the loose powder. The original wipeout PNGs supply the faceplant, shared recovery and loading fallback.

## V0.25

The backside tumble uses the first two rear poses in stances.webp, then the inverted body in wipeout/2.png, then the landing from stances.webp. The head comes from wipeout/0.png. The outline in sprites.js excludes nearby motion lines, the sleeve and the can. The cap and scared expression rotate as one piece. Keep the snowboard across the slope and move the rider and shadow down the screen with crashSlide().

## V0.28

GPT Image used the supplied doll reference and the original four-expression infant artwork to create doll.webp. The 1254 × 1254 transparent sheet contains the chase, open mouth, bite and giggle in reading order. All four 627 px cells share the open mouth anchor at (317, 508). The clenched teeth sit four display pixels higher. The recap still crops the lower-right cell. The jointed snowsuit, bow tie, hands and boots are drawn in babyzilla.js.

## V0.39

GPT Image generated the skier fall from alpine/skier.png and the board tap from alpine/center.png, air.png and left2.png. Both WebP sheets in assets/alpine use transparent 384-pixel cells. The two-by-two sprawl sheet progresses from upright to face-down in reading order. Rotate the prone pose so the helmet leads the slide. The horizontal stomp strip plays cells 1, 0, 2 for contact, compression and recoil. If a sheet fails to load, the original skier or rider pose stays available.

## V0.45

GPT Image used alpine/center.png, seated.png, chair.png and cabin.png as references for the occupied chair and Panorama gondola. The transparent ride-chair.webp and ride-cabin.webp frames are 520 pixels tall. Their grips sit about 7% down from the top. The ride starts with Adam seated. The original empty chair and cabin return on a second cable. The CSS clips the short wire embedded in cabin.png on the return trip. The 1800 × 600 ride-sierra.webp panorama moves more slowly than the foreground pine trees. Missing lift frames skip the ride.

The dropped cans are drawn in impacts.js with a silver body, pull tab and red stripe to match Adam's handheld can. Their height and rotation use the run clock.

## V0.47

GPT Image used alpine/skier.png and center.png for the hot dog and cheering skier. The follower sheet uses the adult skier artwork as its character reference. The WebP strips in assets/alpine have transparent 256-pixel cells. directional.js decodes each strip into separate canvases for drawing, alpha masks and grabs. Missing strips fall back to ordinary skier spawns.

- hotdog.webp has two wobbles, a board kick, a sprawl and the neutral riding pose.
- cheer.webp has three cheering poses. The animation plays 0, 1, 2, 1.
- follow.webp has left and right carves with pink star pasties, a surprised upright pose and an upright seated skid. Keep the head above the skis during the skid. crowd.js draws the flying top and collection badge.

## V0.49

GPT Image generated the refreshed follow.webp strip from the V0.47 adult follower poses and a new smiling glide reference. The four transparent cells are left carve, right carve, straight glide and seated skid. Each is 256 pixels square. The dark outlines distinguish the smaller golden-tan stars. Use the versioned strip URL in directional.js to refresh installed copies.

The cheering skier and follower now draw at 86 pixels. The standing rectangle starts 65 pixels above the bindings, and the tap surface is 62 pixels up. The follower's own smoothed lateral speed selects her pose and lean. Use the same lowered center for Babyzilla's grip.
