# Adam's Dadchlelor Party Escape

Mobile-first snowboard arcade game. Open index.html or serve the directory with a static server. No runtime dependencies or build step. [Play on GitHub Pages](https://tylerhoffman39.github.io/mammoth-snowboard/).

Drag and hold to carve, release to straighten and tap to jump. Swipe horizontally for spins or vertically for flips. Evade Babyzilla, especially after a wipeout. Skier and mammoth meals appear in the recap.

## Terrain

Holiday, St. Anton, Upper Road Runner and Dragons Tail use mapped trail lines and elevation contours. The game scales lateral movement, speeds and widths for play. Classic courses retain their fictional geometry. For entertainment only.

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), USGS 3DEP via SnowBuddy. [Derived ODbL route database and build notes](terrain/README.md).

## Development

See AGENTS.md for design constraints. Run `python3 tests/smoke.py` with Python Playwright and system Chromium installed. GitHub Pages deploys from the root of main.
