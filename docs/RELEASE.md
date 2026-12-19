# Test and publish

Run from the repository root. The game needs no build step. Browser checks require Python Playwright and Chromium at /usr/bin/chromium.

```sh
for file in *.js terrain/*.js tests/*.js; do node --check "$file" || exit 1; done
python3 tests/smoke.py
git diff --check
```

The browser suite serves an ephemeral localhost site. It exercises art loading, ten pins, the lift animation, skip, reduced motion, pause, retry and score storage. It also exercises real touch cancellation, midair flicks and holds in both directions, reversals, held ramp entries, full and partial turns through landing, vertical flips, camera zoom, background pause, guarded finish from the top HUD, and diagonal carves, reversals through center, and deliberate tap and swipe-up ollies on the hill and steering strip. It checks portrait layouts from 320 × 568 through 430 × 932 and landscape at 667 × 375 and 844 × 390. Wide portrait checks at 591 × 1096, 768 × 1024 and 980 × 1840 cover the map width, recap size and action buttons. tests/gameplay.js runs inside that browser. It isolates steering from random hazards to test mapped completion after a fall, clean Road Runner finishes in 280–300 seconds, smooth turn transitions, trail width, partial and full carves on each side, speed recovery on release, HUD and peak MPH, all three station choices, downhill dot progress, gondola layering for both the rider and Babyzilla, sign placement, skier drift, visible contact and clear passes on both sides of all seven rider stances, jump clearance, the new groomed width, three ramp launch heights, V0.40-relative skier, park and obstacle counts on seeded layouts, forest coverage on both banks, slowdown and re-entry, jump landing clearance, generated ring pickup across speeds, rail/box side impacts, bypasses, entry and hop-off combo scoring, mirrored mammoth masks, taps and clearances on each obstacle type, ordinary ollies and late takeoff taps on every route, rising and descending rail and box taps, directional skier sprawls, explosions and tree snow, downhill chevrons on fresh and used ramps, all seven directional sprites, downhill travel for all three crash styles, spray placement, offscreen chase entry with both current and fallback art, chase recovery, center and side catches, airborne projection, arm reach at pickup, missed swipes, throw trajectories, rider catches and meal counts.

The smoke test forces local mode even when a project is configured. For shared ranking, offline retry and access checks, run the [Firebase integration test](FIREBASE.md#local-integration-test).

## Phone checks

1. Start at Chair 23. Verify the map and ride button are easy to tap. Try a short drag, then a full swipe in each direction. Drift upward and reverse through center without lifting. Check that the board stays grounded, then lift and swipe straight up to ollie. Check that speed drops through the sharper turn and recovers on release. Jump and flick sideways to spin. Repeat the same drag and hold to steer. Keep your finger still through landing and check that the turn continues. Try both a partial and a full drag. Reverse across center and release to straighten. Check that the recap shows the highest MPH seen.
2. Finish at McCoy on the left. Replay through the green lane and check that the score continues.
3. Ride Panorama → Full Road Runner. Hold a long traverse and watch the rider stay centered. Pass a tree closely, then hit a rock directly. Compare falls on both turns and while riding straight. Check the mismatched eyes, pink bows, bite and caught recap.
4. On Holiday, line up with the wedge to grind, tap to hop, then swipe for a trick. Check partial grind and landing combo points. Ride each jump size through its ring and try the bypass. Check the result buttons, score and all eight stats. Rotate the phone and try the installed PWA. Record real hardware results separately from browser emulation.
5. Jump so the board brushes a skier’s helmet. Check for a board tap, a forward sprawl and a clean landing. Hit skiers from each side on the snow and check the slide direction. Check the close-call warning before Babyzilla reaches out, then try recovering from one fall and repeating the fall within six seconds.
6. Swipe up to ollie just before a skier, sign, rail or box. Look for a board tap on the way up. Check that continuing the swipe leaves the rider upright and a separate swipe up starts a backflip. Carve into the forest along either edge, check that the board slows without hitting a tree and return to the groomed trail. Check that the rider accelerates again.

## GitHub Pages

Update the visible version and CSS/JS query strings in index.html, the changelog and affected topic notes. Inspect the diff and remote main for other work. Commit only intended files. Push the tested commit to main with a fast-forward update. Verify the remote SHA and the successful Pages deployment for that SHA in GitHub Actions. Use the [published game](https://jeffwangdev.github.io/mammoth-snowboard/) with the current version query when sharing a test link.
