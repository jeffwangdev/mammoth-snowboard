# Archived development notes through V0.18

Historical decisions and prototype values. See [the current handoff](../AGENTS.md) for active guidance.

Build a mobile-first browser snowboard arcade game inspired by SkiFree, set at Mammoth Mountain. Player Adam is a goofy illustrated cartoon snowboarder in orange jacket, teal beanie and yellow board. User playtests on Android Chrome. Keep dependencies minimal; static GitHub Pages hosting.

## Existing prototype and feedback
V0.1–V0.6 were inline ChatGPT prototypes, not yet committed source. V0.5 steering was explicitly approved. V0.6 introduced winding courses but the embedded lift menu could not scroll. First priority is standalone V0.7 preserving mechanics, not a redesign.

- Angled top-down camera, downhill toward bottom of screen, lateral camera follow.
- Drag left/right and hold to maintain carve; reverse drag without lifting for S turns; release straight. No persistent direction after release or left/right buttons as primary controls. Prior incremental input sensitivity 44 CSS px from neutral to full edge, 88 full reversal. Avoid dropping small incremental moves. Ground tap or Jump button ollies.
- Board points into carve, up to ~72 degrees from downhill, whole rider rotates with board. Carving reduces top speed by up to 35%; acceleration coefficient 3.25/s, braking ~1.9/s. Prior max world speeds 220–475 px/s by trail, initial 55% max. Arcade units, not physical speeds.
- Airborne horizontal swipe triggers one 360 if enough airtime; vertical swipe triggers grab, with Grab button fallback. No automatic multiple rotations or flips. Whole body rotates. Normal jump initial vertical speed 250, ramp 350, gravity 370, spin 13 rad/s, require .56s remaining. Clean spin 350 points, grab 150, combo multiplier 1.25. Crash slows to 42%, short invulnerability, no automatic game over. Resume steering after landing.
- Wide winding groomed routes, visible upcoming turns, deep snow slows off-trail to 45% target speed. Trees, rocks, skiers, jumps, bonus stars, snow spray and tracks. Fewer obstacles than early prototypes. Distinct trail difficulty, personal high scores per route persisted locally. Endless mode with manual finish.
- V0.6 route approximations (not geographic data): Discovery Express 11 / Sesame Street / Main Lodge; Broadway Express 1 / Broadway / Main Lodge; Stump Alley Express 2 / Stump Alley / The Mill; Canyon Express 16 / Downhill / Canyon Lodge; Eagle Express 15 / Sleepy Hollow / Eagle Lodge; Upper Panorama Gondola / Cornice Bowl / McCoy Station; Endless Freeride. Verify actual connectivity and ratings before presenting as accurate. Prior lengths 450,950,1400,1550,1250,1800 m respectively were invented gameplay lengths.
- Prior course center formula: 300 + amplitude*(.72*sin(z/wavelength*2pi)+.65*sin(z/wavelength*3.1)); widths vary; camera follows player. Route parameters (length,max,width,amplitude,wavelength,obstacle gap): Discovery 450,220,440,55,1000,280; Broadway 950,285,385,110,1400,245; Stump 1400,320,350,150,1800,235; Canyon 1550,340,320,170,1600,210; Eagle 1250,270,365,180,1800,250; Cornice 1800,475,285,130,1450,175; endless Infinity,305,355,165,1550,210. These are starting values, not requirements for geographic accuracy.

## V0.7 acceptance
Standalone HTML/CSS/JS, mobile responsive. Menu must scroll naturally and show all lifts; restrict touch-action:none to active play surfaces, not menu. Keep controls accessible without page scroll during play; handle pointer cancellation and release. Preserve steering feel, tricks, score tracking and winding courses. Test syntax and gameplay where possible; disclose untested mobile behavior. Use relative asset URLs for GitHub Pages project path. Keep commits small and maintain changelog. Do not claim actual geographic geometry until imported and verified. Do not include private data or credentials.

## Future
Real trail geometry/elevation from appropriately licensed sources, connected lift/trail network, branching intersections, ride lifts again, terrain parks/rails, varied terrain, PWA offline/home screen, audio. Prioritize playability over feature count. No exact map reproduction without checking rights.

## V0.8 feedback and decisions
Title is Adam's Dadchlelor Party Escape (user spelling). Wider courses, longer runs, faster green starts, airborne rings instead of coins, additional grabs, giant baby yeti chase. Preserve steering. Chase starts 58% through finite routes or 1200m endless. V0.8 scores separate from older scores. Test ring alignment and chase balance on phone.

## V0.9
User requested adult sci-fi cartoon aesthetic, nervous Jerry-inspired Adam, scarier mutant baby and harder chase. Chase starts at 45% or 900m endless; speed 89–96% of trail max. Keep approved steering.

## V0.10
Fix startup regression, prioritize full-width mobile layout. Replace grabs with front/back flips. Next art milestone: actual character sprites with consistent poses and animation frames. Run syntax and startup smoke checks before commits.

## V0.11
User supplied character references: Adam is the man holding beer, backward light cap, white shirt, dark shorts. Baby red alien toddler, brown hair, yellow shirt, blue overalls, extra appendages. Preserve beer prop. Chase must allow recovery with clean riding. Sprite artwork still pending.

## V0.12
Prevent gameplay zoom, faster downhill speeds, snow motion cues, recognizable backward brown/gold Padres-inspired SD cap. Preserve drag steering and relative chase balance. Account for low frame rate with bounded simulation substeps.

## V0.13
Creepy puppet-inspired baby, green puffer palette, riskier late tricks and tighter landing tolerance. Procedural art interim; illustrated sprite integration pending. Syntax checked; Android testing pending.

## V0.14
Sprite playback and crop corrections live in sprites.js. Keep procedural rendering available during loading and on asset errors. Mobile Chromium emulation tested. Physical Android playtesting pending.

## V0.17
The owner requested that future changes be tested, committed and published to GitHub Pages by default. Verify the deployment for the pushed commit. Preserve concurrent work. See terrain/README.md for licensed data and tests/smoke.py for browser checks. V0.17 covers the chase, results and four mapped courses. Online leaderboard and branching lift connections remain future work.

## V0.18
Use terrain/build.py to rebuild the lift terminals, trail database and shaded map from the pinned archive. See terrain/README.md for projection and game links. Keep the station finish optional and the through run continuous. The default release workflow in V0.17 still applies.
