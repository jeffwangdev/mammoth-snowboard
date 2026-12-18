// Evaluate in the game page with Playwright after sprite preloading.
// A deterministic controller steers ahead along the actual course.
() => {
  const check = (ok, reason) => {
    if (!ok) throw Error(r.name + ' · ' + reason);
  };
  function isolate(trail) {
    start(trail);
    objects = [];
    next = nextCrossing = nextMammoth = Infinity;
  }
  function follow() {
    input = clamp((center(world + speed * 0.45) - x) / 92, -1, 1);
    update(0.02);
  }
  for (const route of TRAILS) {
    isolate(route);
    chase = true;
    gap = 380;
    crash();
    for (let i = 0; i < 90; i++) {
      follow();
      if (i < 20) check(speed === 0, 'did not stop');
      if (i % 6 === 0) draw();
    }
    check(state === 'play' && gap < 380 && speed > 0, 'single fall recovery');
    crash();
    for (let i = 0; i < 90 && state === 'play'; i++) follow();
    check(caught, 'repeated crashes');
  }
  for (const route of realRuns) {
    isolate(route);
    let traverse = 0,
      longest = 0,
      last = 0;
    while (state === 'play' && rideTime < 180) {
      if (!crashes && d > r.len * 0.55) crash();
      follow();
      const heading = routeSample(world, 'sideways');
      traverse = heading * last > 0 && Math.abs(heading) > 0.57 ? traverse + 0.02 : 0;
      longest = Math.max(longest, traverse);
      last = heading;
      check(Math.abs(x - center(world)) < width(world) * 0.5, 'unreachable bend');
    }
    check(state === 'done' && d >= r.len && !caught, 'mapped finish');
    check(best() >= Math.floor(score), 'personal best');
    if (route.name === 'Upper Road Runner' || route.pin === '16') check(longest > 10, 'short traverse');
  }
  for (const route of TRAILS.filter((t) => t.station)) {
    for (const stop of [false, true]) {
      isolate(route);
      d = r.station - 35;
      world = d / 0.14;
      x = cam = center(world);
      score = 725;
      rings = 4;
      chase = true;
      gap = 410;
      check(routeHint().includes('McCoy'), 'missing directions');
      draw();
      for (let i = 0; i < 100 && state === 'play' && d < r.station; i++) {
        input = stop ? clamp((stationExit() - 32 - x) / 72, -1, 1) : 0;
        update(0.02);
      }
      check(stoppedAtLodge === stop && score > 725 && rings === 4, 'lodge transition or scoring');
      if (stop) {
        check(
          state === 'done' && d === r.station && $('courseName').textContent.includes('McCoy'),
          'lodge finish',
        );
      } else {
        check(state === 'play' && chase && d >= r.station && legName(d) === 'Stump Alley', 'lodge bypass');
        check(recordKey() !== r.lift, 'score separation');
      }
    }
  }
  isolate(TRAILS[0]);
  add(95, x, 'skier');
  herd.push({ x: x + 110, z: 460, bank: 1, type: 'mammoth' });
  update(0.02);
  check(!snack, 'inactive chase ate target');
  chase = true;
  gap = 400;
  update(0.02);
  check(!snack && !objects[0].eaten, 'skier disappeared ahead of rider');
  for (let i = 0; i < 165; i++) {
    follow();
    draw();
  }
  check(crashes === 1, 'skier collision');
  check(skierMeals === 1 && mammothMeals === 1, 'one of each meal');
  finish(false);
  check($('resultStats').children.length === 8, 'missing stats');
  return { routes: TRAILS.length, mapped: realRuns.length, skierMeals, mammothMeals };
};
