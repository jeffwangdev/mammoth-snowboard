# Adam's Dadchlelor Party Escape

Mobile-first, static HTML/CSS/JS game on GitHub Pages. Preserve the title spelling, relative asset URLs and minimal dependencies. The owner playtests on Android Chrome. Keep the menu scrollable, restrict gesture handling to play, and keep all play controls reachable without scrolling.

## Working agreements

- Preserve drag-and-hold steering, release to straighten, touch cancellation, jump and trick timing, chase balance, score keys and optional McCoy bypass. Keep the rider centered on wide runs.
- Use GPT Image and approved reference PNGs for new character artwork. Preserve the backward SD cap, beer, green puffer and existing fallbacks. Validate transparent frames before integrating.
- Use licensed terrain data, document simulated links and keep attribution. Never include private data or credentials.
- Test before commits. The owner requests committing and publishing changes to GitHub Pages by default. Preserve concurrent changes, update the version and changelog, and verify deployment of the pushed commit. Report untested mobile behavior.

## Load only the relevant notes

- [Current implementation and tuning](docs/GAMEPLAY.md) covers camera, collisions, control and state ownership.
- [Tests and publishing](docs/RELEASE.md) covers local checks, phone tests and Pages.
- [Map data and regeneration](terrain/README.md) covers terrain/build.py, licenses and connections.
- [Sprite integration](assets/SPRITE_INTEGRATION.md) covers reference artwork and frame anchors.
- [Changelog](CHANGELOG.md), [archived handoff](docs/DEVELOPMENT_HISTORY.md) and [milestone proposals](docs/NEXT_MILESTONES.md) provide history when needed.

Keep these topic notes current as the game changes. Use the changelog for version history.
