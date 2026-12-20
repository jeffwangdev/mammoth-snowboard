// Evaluate in the game page with Playwright after sprite preloading.
// A deterministic controller steers ahead along the actual course.
() => {
  const check = (ok, reason) => {
    if (!ok) throw Error(r.name + ' · ' + reason);
  };
  function isolate(trail) {
    start(trail);
    objects = [];
    next = nextLandmark = nextCrossing = nextMammoth = Infinity;
  }
  function follow() {
    input = clamp((center(world + speed * 0.45) - x) / 92, -1, 1);
    update(0.02);
  }
  // Verify the renderer selects the correct full-body art on both edges.
  const poses = [];
  const probe = {
    save() {},
    translate() {},
    rotate() {},
    restore() {},
    drawImage(image) {
      poses.push(image);
    },
  };
  for (const tilt of [-1, -0.7, -0.3, 0, 0.3, 0.7, 1]) drawRider(probe, 0, 0, tilt, 0);
  check(poses.length === 7 && poses.every((p, i) => p === alpine.get(angles[i])), 'directional sprites');
  // A second hit or fresh steering during recovery must not change the fall.
  for (const [tilt, style] of [[-1, 'frontside'], [-0.19, 'frontside'], [-0.18, 'straight'],
    [0, 'straight'], [0.18, 'straight'], [0.19, 'backside'], [1, 'backside']]) {
    isolate(realRuns[0]);
    check(crashStyle === 'straight', 'stale fall on retry');
    edge = tilt;
    crash();
    check(edge === 0 && crashStyle === style && inv === recoveryTime, 'impact stance ' + tilt);
    edge = tilt > 0 ? -1 : 1;
    crash();
    check(crashStyle === style && crashes === 1, 'changed stance during recovery');
    check(droppedBeers.length === 2 && droppedBeers[0].x < x && droppedBeers[1].x > x,
      'expected one can from each pocket, once per fall');
    let lastY = P - 40;
    for (let frame = 1; frame <= 20; frame++) {
      inv = recoveryTime - stopTime * frame / 20;
      const torso = riderY() - riderGripHeight();
      check(torso > lastY, 'uphill wipeout ' + style);
      lastY = torso;
    }
    check(riderY() >= P + 65, 'short slide ' + style);
    for (const t of [0.04, 0.22, 0.46, 0.8, 1.1, 1.21, 1.31, 1.41]) {
      inv = recoveryTime - t;
      g.clearRect(0, 0, W, H);
      check(riderPose(), 'missing ' + style + ' pose');
      const pixels = g.getImageData(W / 2 - 90, riderY() - 125, 180, 160).data;
      check(pixels.some((v, i) => i % 4 === 3 && v > 200), 'empty fall frame');
      if (t === 0.22) {
        // Only the backside somersault lifts both board tips over the head.
        const tips = [0, 0];
        for (let i = 0; i < 46 * 180 * 4; i += 4) {
          const dx = (i / 4) % 180 - 90;
          if (Math.abs(dx) > 22 && pixels[i] > 210 && pixels[i + 1] > 135 && pixels[i + 2] < 55)
            tips[dx < 0 ? 0 : 1]++;
        }
        check(tips.every(n => n > 35) === (style === 'backside'), 'board position ' + style + ' ' + tips);
        if (style === 'backside') check(riderGripHeight() > 50, 'mid-flip pickup');
      }
    }
  }
  isolate(realRuns[0]);
  check(!droppedBeers.length, 'beer carried over to a new run');
  crash();
  for (let i = 0; i < 10; i++) update(0.02);
  check(droppedBeers.every(can => can.height > 30 && Math.abs(can.x - x) > 35), 'cans did not tumble');
  for (let i = 0; i < 40; i++) update(0.02);
  check(droppedBeers.length === 2 && droppedBeers.every(can => can.settled && !can.height),
    'cans did not land');
  const beforeTurn = x;
  const resting = droppedBeers.map(can => [can.x, can.z, can.angle]);
  input = 1;
  for (let i = 0; i < 20; i++) update(0.02);
  check(world > 100 && Math.abs(x - beforeTurn) > 15 && droppedBeers.length === 2 &&
    droppedBeers.every((can, i) => can.x === resting[i][0] && can.z === resting[i][1] &&
      can.angle === resting[i][2] && !objects.includes(can)), 'debris moved with rider');
  for (let i = 0; i < 500 && world < P + 250; i++) update(0.02);
  check(!droppedBeers.length && crashes === 1, 'offscreen debris cleanup');
  for (const [type, across, ahead] of [
    ['tree', 51, 39], ['rock', 42, 38], ['groomer', 62, 48],
  ]) {
    isolate(realRuns[0]);
    const hit = (dx, dz) => touchesHazard({ type, x: x + dx, z: world + dz });
    for (const side of [-1, 1]) {
      edge = 0;
      check(hit(side * (across - 2), 0), type + ' clipped side');
      check(!hit(side * (across + 2), 0), type + ' lateral near miss');
      check(!hit(side * (across - 2), ahead - 2), type + ' empty corner');
      edge = side;
      check(hit(side * (across + 18), 0), type + ' missed board tip');
      check(!hit(side * (across + 26), 0), type + ' turn near miss');
    }
    edge = 0;
    check(hit(0, ahead - 2) && !hit(0, ahead + 2), type + ' approach');
    air = 65;
    check(hit(0, 0) === (type === 'tower'), type + ' jump clearance');
    air = 0;
    add(52, x + across + 10, type);
    for (let i = 0; i < 14; i++) update(0.02);
    check(crashes === 0, type + ' glancing pass');
    add(world + 50, x + 24, type);
    for (let i = 0; i < 8; i++) update(0.02);
    check(crashes === 1, type + ' offset hit');
  }
  // Compare collision results with the actual canvas art. Scan the outer
  // rows of each independent drawing, ignoring translucent snow shadows.
  isolate(realRuns[0]);
  const silhouette = (paint) => {
    g.clearRect(0, 0, W, H);
    paint();
    const pixels = g.getImageData(W / 2 - 64, P - 100, 128, 136).data;
    return Array.from({ length: 136 }, (_, row) => {
      let left = 128, right = -1;
      for (let col = 0; col < 128; col++) {
        if (pixels[(row * 128 + col) * 4 + 3] < 190) continue;
        left = Math.min(left, col);
        right = col;
      }
      return { left, right };
    });
  };
  const riders = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1].map(tilt => {
    edge = tilt;
    return { tilt, rows: silhouette(riderPose) };
  });
  for (const [type, z] of [['sign', 100], ['tower', 100], ['skier', 99], ['skier', 100], ['skier', 102],
    ['hotdog', 100], ['hotdog', 157], ['hotdog', 200], ['cheer', 100], ['cheer', 132], ['cheer', 165]]) {
    world = z;
    const rows = silhouette(() => obj({ type, x, z }));
    const hit = dx => touchesHazard({ type, x: x + dx, z });
    for (const rider of riders) {
      edge = rider.tilt;
      for (const side of [-1, 1]) {
        const limit = Math.max(...rows.map((o, i) => side > 0
          ? rider.rows[i].right - o.left : o.right - rider.rows[i].left));
        check(hit(side * limit), type + ' missed visible edge ' + side + '/' + edge);
        check(!hit(side * (limit + 3)), type + ' hit transparent gap ' + side + '/' + edge);
      }
    }
    edge = 0;
    check(!touchesHazard({ type, x, z: z + 75 }), type + ' premature impact');
    air = 65;
    check(hit(0) === (type === 'tower'), type + ' jump clearance');
    air = 0;
  }
  // Use the actual animated and mirrored mammoth outline, including tusks.
  for (const bank of [-1, 1]) {
    for (const phase of [0.04, 0.18, 0.3]) {
      isolate(realRuns[0]);
      world = 100;
      rideTime = phase;
      const mammoth = { type: 'mammoth', x, z: world, bank };
      mammoth.x -= mammothPose(mammoth).x - W / 2;
      const rows = silhouette(() => obj(mammoth));
      for (const { tilt, rows: board } of riders) {
        edge = tilt;
        for (const side of [-1, 1]) {
          const limit = Math.max(...rows.map((o, i) => side > 0
            ? board[i].right - o.left : o.right - board[i].left));
          const hit = pixels => touchesHazard({ ...mammoth, x: mammoth.x + side * pixels });
          check(hit(limit - 1), 'mammoth visible contact ' + [bank, phase, tilt, side]);
          check(!hit(limit + 4), 'mammoth transparent gap ' + [bank, phase, tilt, side]);
        }
      }
      air = 65;
      check(!touchesHazard(mammoth), 'mammoth jump clearance');
    }
  }
  for (const type of ['mammoth', 'skier', 'hotdog', 'cheer', 'tree']) {
    isolate(realRuns[0]);
    const obstacle = { x: x + 16, z: 88, bank: 1, type };
    (type === 'mammoth' ? herd : objects).push(obstacle);
    for (let i = 0; i < 15 && !crashes; i++) update(0.02);
    check(crashes === 1 && obstacle.used && obstacle.hit, type + ' missing impact');
    const pixels = () => {
      g.clearRect(0, 0, W, H);
      obj(obstacle);
      return g.getImageData(0, 0, W, H).data;
    };
    const initial = pixels();
    for (let i = 0; i < 22; i++) update(0.02);
    const after = pixels();
    check(after.some((v, i) => v !== initial[i]), type + ' frozen reaction');
    if (isGuest(obstacle)) {
      check(obstacle.x > x + 55 && after.some((v, i) => i % 4 === 0 &&
        v === 193 && after[i + 1] === 40 && after[i + 2] === 57), type + ' skid and angry balloon');
    }
    if (type === 'tree') {
      const powder = g.getImageData(W / 2 - 80, P + obstacle.z - world + 5, 200, 26).data;
      check(powder.some((v, i) => i % 4 === 0 && v === 255 && powder[i + 3] === 255), 'no fallen snow');
    }
    if (type === 'mammoth') {
      for (let i = 0; i < 25; i++) update(0.02);
      check(!pixels().some(Boolean) && !mammothMeals, 'exploded mammoth still present');
      chase = true;
      gap = 380;
      obstacle.z = world + babyY() - P + 39;
      updateMeals(0);
      check(!snack, 'exploded mammoth was grabbed');
    }
    check(crashes === 1, type + ' hit twice');
  }
  for (const [type, dx] of [['sign', -66], ['tower', -34], ['skier', -36]]) {
    isolate(realRuns[0]);
    add(99, x + dx, type);
    for (let i = 0; i < 20; i++) update(0.02);
    check(crashes === 1 && objects[0].used, type + ' glancing contact');
  }
  for (const [type, distance] of [['sign', 78], ['tower', 52]]) {
    isolate(realRuns[0]);
    add(100, x, type);
    add(100, x + distance + 2, 'skier');
    for (let i = 0; i < 30; i++) moveSkier(objects[1], 0.02);
    check(objects[1].x >= x + distance && objects[1].x < x + distance + 2, type + ' skier drift');
  }
  // Approach each top at board height, well above it and wide of it.
  // Check the whole path through the collision strip, not just a single frame.
  for (const [type, height] of [['rock', 26], ['tree', 84], ['sign', 74], ['skier', 44], ['hotdog', 55], ['cheer', 56],
    ['groomer', 74], ['mammoth', 77], ['tower', 149]]) {
    for (const mode of ['tap', 'high', 'wide']) {
      isolate(realRuns[0]);
      const beforeTops = topCount;
      const o = { type, x: x + (mode === 'wide' ? 102 : 0), z: 50, bank: 1 };
      if (type === 'mammoth') herd.push(o);
      else objects.push(o);
      jump(parkJumps.large);
      air = (height + (mode === 'high' ? 42 : 0)) / airScale;
      az = -18;
      points = 500;
      let tapWorld;
      for (let i = 0; i < 20 && world < 90; i++) {
        update(0.02);
        if (o.used && tapWorld === undefined) tapWorld = world;
      }
      check(!crashes && speed > 0 && !inv && air && points === 500, type + ' disrupted jump ' + mode);
      check(!!o.used === (mode === 'tap') && Number.isFinite(stompTime) === !!o.used, type + ' ' + mode);
      const bonus = mode === 'tap' ? 200 : 0;
      const collected = Number(type === 'cheer' && mode === 'tap');
      check(topCount === beforeTops + collected && followers.length === collected, type + ' pickup ' + mode);
      const boostedDistance = collected ? (world - tapWorld) * 0.0035 : 0;
      check(Math.abs(score - world * 0.035 - boostedDistance - bonus) < 0.01, type + ' tap score ' + mode);
      if (mode !== 'tap') continue;
      if (['tree', 'skier', 'hotdog', 'cheer', 'mammoth'].includes(type)) check(o.hit?.time === stompTime, type + ' tap reaction');
      const first = stompTime;
      draw();
      for (let i = 0; i < 100 && air; i++) update(0.02);
      check(!air && landings === 1 && !crashes && stompTime === first, type + ' stomp landing');
    }
  }
  // Play an ordinary ollie all the way through a sign skim at each pace.
  for (const route of realRuns) {
    isolate(route);
    speed = route.max;
    const sign = add(0.60 * speed, x + 56, 'sign');
    jump();
    for (let i = 0; i < 120 && air; i++) update(0.02);
    check(sign.used && Number.isFinite(stompTime) && !crashes && !air, 'ollie missed sign top');
  }
  // Ollie late enough that the old static height window would miss.
  // The tap must fire once on ascent, with the takeoff velocity intact.
  for (const route of realRuns) {
    for (const [type, lead] of [['skier', 0.12], ['hotdog', 0.12], ['cheer', 0.12], ['rock', 0.11], ['sign', 0.20], ['tree', 0.26]]) {
      isolate(route);
      speed = route.max;
      const obstacle = add(lead * speed, x, type);
      jump();
      for (let i = 0; i < 25 && !obstacle.used; i++) update(0.02);
      check(obstacle.used && !crashes && stompTime === rideTime && az > 0, type + ' late ollie');
      const first = stompTime;
      update(0.02);
      check(first === stompTime && !crashes, type + ' repeated ascent tap');
    }
  }
  // Check the new lower, upper and lateral limits independently.
  for (const side of [-1, 1]) {
    isolate(realRuns[0]);
    jump();
    const sign = add(32, x + side * 60, 'sign');
    air = 82;
    az = 0;
    update(0.02);
    check(sign.used && stompTime === rideTime && !crashes, 'low sign skim ' + side);
    isolate(realRuns[0]);
    jump();
    const rock = add(0, x + side * 36, 'rock');
    air = 58;
    az = -60;
    update(0.02);
    check(rock.used && stompTime === rideTime && !crashes, 'high rock skim ' + side);
    isolate(realRuns[0]);
    air = 58;
    check(!boardTapHeight({type: 'rock', z: world, x: x + side * 44}), 'tapped outside board');
    air = 10;
    check(!boardTapHeight({type: 'rock', z: world, x}), 'low jump tapped rock');
  }
  // Off-center impacts and the rider's incoming velocity both affect the slide.
  for (const side of [-1, 0, 1]) {
    for (const mode of ['carve', 'offset', 'tap']) {
      isolate(realRuns[0]);
      if (mode === 'carve') vx = side * speed;
      const skier = add(0, x + (mode === 'carve' ? 0 : side * 14), 'skier');
      if (mode === 'tap') { jump(); air = 62; }
      hitObstacle(skier, mode === 'tap');
      rideTime = 0.4;
      slideSkier(skier);
      check(skier.z > 0 && Math.sign(skier.x - skier.hit.startX) === side, 'skier slide ' + side + mode);
      check(Math.sign(skier.hit.angle) === side && Math.abs(skier.hit.angle) < Math.PI / 2,
        'skier sprawl heading ' + side + mode);
      check(!!crashes === (mode !== 'tap'), 'skier crash ' + mode);
      draw();
    }
  }
  // Check a generated sign, including its position after a skier moves nearby.
  start(realRuns[0]);
  const sign = objects.find(o => o.type === 'sign');
  check(sign && sign.z === 180, 'missing first sign');
  const signX = sign.x;
  add(sign.z + 80, signX, 'skier');
  x = signX + 54;
  for (let i = 0; i < 30; i++) update(0.02);
  check(sign.x === signX && sign.used && crashes === 1, 'missed or moved sign');
  isolate(realRuns[0]);
  for (const [type, key] of [['tree', 'fir'], ['sign', 'sign'], ['tower', 'tower'], ['groomer', 'groomer']]) {
    const image = alpine.get(key);
    alpine.delete(key);
    check(!touchesHazard({ x, z: world, type }), 'invisible ' + type);
    alpine.set(key, image);
  }
  // Both ramp chevrons point downhill, including the muted ones after takeoff.
  for (const used of [false, true]) {
    obj({ type: 'ramp', x, z: world, used });
    const painted = (dx, dy) => {
      const rgb = g.getImageData(W / 2 + dx, P + dy, 1, 1).data;
      return Math.min(rgb[0], rgb[1], rgb[2]) < 210;
    };
    for (const tip of [-16, -2]) {
      check(painted(0, tip) && !painted(0, tip - 8), 'uphill ramp tip');
      check(painted(-14, tip - 8) && painted(14, tip - 8), 'missing ramp chevron');
    }
  }
  add(6, x + 50, 'ramp');
  update(0.02);
  check(air > 0, 'ramp width');
  air = 80;
  add(world + 6, x + 50, 'ring');
  update(0.02);
  check(rings === 1, 'ring width');
  // Every jump size sets a different airtime. Missing one leaves the rider grounded.
  for (const kind of ['small', 'medium', 'large']) {
    isolate(realRuns[0]);
    add(6, x + parkJumps[kind].half + 5, 'ramp', { kind });
    update(0.02);
    check(air === 0, kind + ' catches a bypass');
    add(world + 6, x, 'ramp', { kind });
    update(0.02);
    check(launchSpeed === parkJumps[kind].launch && air > 0, kind + ' has no launch');
  }
  check(parkJumps.small.launch < parkJumps.medium.launch && parkJumps.medium.launch < parkJumps.large.launch,
    'distinct jump airtimes');
  // Measure elapsed time from takeoff through the landing tick.
  for (const [kind, seconds] of [['ollie', 1.08], ['rail', 1.17], ['small', 1.27],
    ['medium', 1.51], ['large', 1.86]]) {
    isolate(realRuns[0]);
    if (kind === 'rail') grindExitUntil = grindHopGrace;
    jump(parkJumps[kind]);
    let duration = 0;
    while (air && duration < 3) {
      update(0.01);
      duration += 0.01;
    }
    check(!air && !crashes && Math.abs(duration - seconds) < 0.02, kind + ' airtime ' + duration);
  }
  // Compare the same 13-route seed with V0.43. Extra skiers should
  // leave the number of park features and other obstacles stable.
  const newGuests = { hotdog: 0, cheer: 0 };
  const random = Math.random;
  let seed = 3341, parkCount = 0, obstacleCount = 0, skierCount = 0;
  try {
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    for (const route of realRuns) {
      start(route);
      const seen = new Set();
      for (world = 0; world < route.finishZ; world += 100) {
        updateMeals(0);
        populate();
        placeTowers();
        for (const o of [...objects, ...herd]) {
          if (seen.has(o)) continue;
          seen.add(o);
          if (o.type === 'ramp' || o.type === 'grind') {
            check(!objects.some(h => (isGuest(h) || ['rock', 'tree'].includes(h.type)) &&
              h.z < o.z && h.z > o.z - 120 && Math.abs(o.x - h.x) < 125), 'blocked feature entry');
            parkCount++;
          } else if (hazardSize[o.type]) {
            check(o.type !== 'tree' || Math.abs(o.x - center(o.z)) < width(o.z) / 2, 'solid forest tree');
            if (o.type in newGuests) newGuests[o.type]++;
            else obstacleCount++;
            if (o.type === 'skier') skierCount++;
          }
        }
        objects = objects.filter(o => o.z > world - P - 110);
      }
    }
  } finally {
    Math.random = random;
  }
  check(Math.abs(parkCount / 907 - 1) < 0.02, 'park feature density ' + parkCount);
  check(newGuests.hotdog > 250 && newGuests.cheer > 250, 'missing guest variety');
  check(skierCount > 515 * 1.20, 'skier density ' + skierCount);
  check(Math.abs((obstacleCount - skierCount) / (3634 - 515) - 1) < 0.02,
    'non-skier obstacle density ' + obstacleCount);
  // A centered rider should actually collect the generated ring, including
  // big jumps at slow entry and full speed across the mapped routes.
  const checkedJumps = new Set();
  for (const route of realRuns) {
    start(route);
    for (world = 0; world < route.finishZ; world += 950) populate();
    const trailHazards = objects.filter(o => (isGuest(o) || ['rock', 'tree'].includes(o.type)) &&
      Math.abs(o.x - center(o.z)) <= width(o.z) / 2);
    const pairs = objects.filter(o => o.type === 'ramp').map(ramp =>
      [ramp, objects.find(o => o.type === 'ring' && o.rampZ === ramp.z)]);
    check(pairs.length > 0, 'no rings to test');
    for (const [ramp, ring] of pairs) {
      check(ring, ramp.kind + ' missing ring');
      const landing = ramp.z + 2 * parkJumps[ramp.kind].launch / gravity * route.max * 1.07;
      check(!atStation(ramp.z, landing) && landing < route.finishZ,
        'jump cuts across station or finish');
      check(!trailHazards.some(o => o.z >= ramp.z && o.z < landing + 100),
        'hazard in jump landing zone');
      checkedJumps.add(ramp.kind);
      for (const pace of [0.62, 0.92, 1, 1.08]) {
        isolate(route);
        world = ramp.z - 9;
        d = world * r.metersPerPixel;
        x = ramp.x;
        speed = route.max * routeSample(world, 'pace') * pace;
        const target = add(ring.z, ring.x, 'ring', { height: ring.height });
        // Match spawn order: process the ramp before its ring.
        objects.unshift({ ...ramp, used: false });
        let cross;
        for (let i = 0; i < 210 && !landings; i++) {
          update(0.02);
          if (!cross && world >= ring.z) cross = { air, speed, miss: x - ring.x, height: ring.height };
        }
        if (pace === 1) check(cross && Math.abs(cross.air - ring.height) * airScale < 5,
          ramp.kind + ' off-center at cruising speed ' + JSON.stringify(cross));
        check(target.used && rings === 1 && landings === 1 && score >= 625,
          ramp.kind + ' jumped past the ring at entry pace ' + pace + ': ' + JSON.stringify({ cross, world, z: ramp.z, rings, landings, inv, score }));
      }
    }
  }
  isolate(realRuns[0]);
  check(checkedJumps.size === 3, 'missing coverage of a jump size');
  add(8, x, 'ring', { height: parkJumps.large.launch ** 2 / (2 * gravity) });
  update(0.02);
  check(!rings && !points, 'big jump ring collected from the ground');

  for (const kind of ['rail', 'box']) {
    const profile = parkRails[kind];
    isolate(realRuns[0]);
    const lip = add(30, x, 'grind', { kind });
    jump();
    while (world < lip.z && !crashes) update(0.02);
    check(lip.used && air && az > 0 && stompTime === rideTime && !grinding && !crashes, kind + ' rising tap');
    check(tapCount === 1 && Math.abs(score - world * 0.035 - 200) < 0.01, kind + ' tap points');
    isolate(realRuns[0]);
    const deck = add(0, x, 'grind', { kind });
    world = 50;
    jump();
    air = profile.lift / airScale + 1;
    az = -150;
    update(0.02);
    check(deck.used && az > 0 && stompTime === rideTime && !crashes && !grinding, kind + ' deck tap');
    for (const side of [-1, 1]) {
      isolate(realRuns[0]);
      const skim = add(0, x + side * (profile.deck + 22), 'grind', { kind });
      world = 50;
      jump();
      air = (profile.lift + 9) / airScale;
      az = -60;
      update(0.02);
      check(skim.used && stompTime === rideTime && !crashes, kind + ' glancing tap ' + side);
      for (const mode of ['carve', 'clear', 'jump']) {
        isolate(realRuns[0]);
        const feature = add(5, x + side * (profile.half + 55), 'grind', { kind });
        update(0.02);
        check(!grinding && !crashes && !feature.used, kind + ' missed entry');
        world = feature.z + profile.length / 2;
        edge = input = side;
        x = feature.x - side * (profile.deck + (mode === 'clear' ? 50 : 40));
        if (mode === 'jump') air = 65;
        update(0.02);
        check(!grinding && crashes === Number(mode === 'carve'), kind + ' side ' + side + ' ' + mode);
        world = feature.z + profile.length + 20;
        x = feature.x;
        update(0.02);
        check(crashes === Number(mode === 'carve'), kind + ' ghost hit past deck');
      }
    }
    isolate(realRuns[0]);
    const grind = add(5, x + profile.half + 6, 'grind', { kind });
    update(0.02);
    check(grinding === grind && grind.used && riderY() === P - profile.lift, kind + ' ride-on capture');
    while (grinding) update(0.02);
    check(grind.earned === profile.points && Math.abs(score - world * 0.035 - profile.points) < 0.01,
      kind + ' completion score');
    update(0.02);
    check(Math.abs(score - world * 0.035 - profile.points) < 0.01, kind + ' duplicate completion');
    jump();
    check(grindTrick && air > 0, kind + ' hop grace after riding all the way');
    while (air) update(0.02);
    check(landings === 0 && Math.abs(score - world * 0.035 - profile.points) < 0.01, kind + ' empty hop awarded a bonus');

    isolate(realRuns[0]);
    add(5, x + profile.half + 30, 'grind', { kind });
    update(0.02);
    check(!grinding && !air && !crashes, kind + ' blocks the bypass');
    const partial = add(world + 5, x, 'grind', { kind });
    while (world < partial.z + profile.length * 0.45) update(0.02);
    check(grinding && partial.earned > 0 && partial.earned < profile.points, kind + ' partial grind');
    jump();
    const paid = partial.earned;
    check(!grinding && air > 0 && grindTrick, kind + ' jump exit');
    trick(100, 0);
    for (let i = 0; i < 100 && air; i++) update(0.02);
    check(landings === 1 && toast === 'GRIND COMBO +500' &&
      Math.abs(score - world * 0.035 - paid - 500) < 0.01, kind + ' combo scoring');

    isolate(realRuns[0]);
    const wipeout = add(5, x, 'grind', { kind });
    while (world < wipeout.z + profile.length * 0.45) update(0.02);
    jump();
    trick(0, -100);
    const prior = score;
    crash();
    check(!grinding && !grindTrick && !grindExitUntil && !points && score === prior,
      kind + ' crash must keep earned grind points but clear the pending bonus');
  }
  // Hold the same edge on flat snow to isolate the full-swipe response.
  const flat = { ...realRuns[0], line: realRuns[0].line.map(p =>
    ({ ...p, sideways: 0, offset: 300, pace: 1 })) };
  // One unbroken ollie. The second contact arrives before the first
  // animation finishes. A spin between contacts must not reset the chain.
  isolate(flat);
  speed = r.max;
  const chain = [add(28, x, 'grind', { kind: 'rail' }), add(140, x, 'skier'), add(305, x, 'sign')];
  jump();
  let lastTap = -Infinity;
  for (const [i, target] of chain.entries()) {
    for (let tick = 0; tick < 50 && air && !target.used; tick++) update(0.02);
    check(air && !crashes && target.used && tapCount === i + 1, 'tap chain ' + i);
    check(stompTime > lastTap && stompTime === rideTime, 'tap animation restart');
    if (i === 1) check(stompTime - lastTap < 0.28, 'overlapping taps too far apart');
    check(toast === (i ? 'BARREL TAP #' + (i + 1) : 'BARREL TAP') + ' +200', 'tap notice');
    check(Math.abs(score - world * 0.035 - 200 * (i + 1)) < 0.01, 'tap paid more than once');
    lastTap = stompTime;
    if (i === 1) trick(100, 0);
  }
  check(points === 350, 'tap changed pending spin');
  for (let tick = 0; tick < 120 && air; tick++) update(0.02);
  check(!air && !crashes && landings === 1 && Math.abs(score - world * 0.035 - 950) < 0.01,
    'tap and spin payout');
  jump();
  check(!tapCount, 'tap chain carried into next jump');
  add(world + 60, x, 'rock');
  for (let tick = 0; tick < 15 && !tapCount; tick++) update(0.02);
  check(tapCount === 1 && toast === 'BARREL TAP +200', 'fresh tap after landing');
  const banked = score;
  crash();
  check(score === banked, 'lost banked tap on crash');

  for (const side of [-1, 1]) {
    for (const amount of [0.5, 1]) {
      isolate(flat);
      speed = r.max;
      input = side * amount;
      for (let i = 0; i < 55; i++) update(0.02);
      const slope = side * vx / speed;
      if (amount === 1) {
        check(slope > 1.5 && speed < 0.59 * r.max, 'full carve should cut across the slope');
      } else {
        check(slope > 0.4 && slope < 0.55 && speed > 0.8 * r.max, 'ordinary carve response');
      }
      input = 0;
      const turningSpeed = speed;
      for (let i = 0; i < 25; i++) update(0.02);
      check(Math.abs(vx) < 10 && speed > turningSpeed, 'release should straighten and accelerate');
    }
  }
  // No invisible pickups if a new sprite strip couldn't load.
  const followerPose = alpine.get('follow3');
  alpine.delete('follow3');
  start(flat);
  world = 9000;
  populate();
  check(!objects.some(o => o.type === 'cheer') && objects.some(o => o.type === 'hotdog'), 'guest fallback');
  alpine.set('follow3', followerPose);

  // Ground hits still animate, but the top stays on the slope and the
  // skier stays in the obstacle list. Only a fresh barrel tap recruits.
  isolate(flat);
  const beforeTops = topCount;
  const savedTops = localStorage.getItem(topKey);
  const missed = add(42, x + 10, 'cheer');
  update(0.02);
  check(crashes === 1 && missed.hit && objects.includes(missed), 'missing ground wipeout');
  const paintTop = drawTop;
  const tops = [];
  drawTop = (...args) => { tops.push(args); paintTop(...args); };
  obj(missed);
  for (let i = 0; i < 20; i++) update(0.02);
  obj(missed);
  drawCollection();
  drawTop = paintTop;
  check(tops.length === 3 && tops[1][1] < tops[0][1] && tops[1][2] > tops[0][2],
    'missing crash animation or extra top flying to badge');
  hitObstacle(missed, true);
  for (let i = 0; i < 60; i++) update(0.02);
  check(topCount === beforeTops && localStorage.getItem(topKey) === savedTops &&
    !followers.length && scoreMultiplier() === 1 && !tapCount, 'ground pickup');
  check(missed.z < world && objects.includes(missed), 'crashed skier followed the rider');

  jump();
  const fan = add(world + 35, x + 10, 'cheer');
  update(0.02);
  check(air && crashes === 1 && tapCount === 1 && toast.includes('+200') &&
    topCount === beforeTops + 1 && followers[0] === fan && !objects.includes(fan) &&
    scoreMultiplier() === 1.1, 'first tap recruitment');
  // Verify the collected top flies to the badge.
  tops.length = 0;
  drawTop = (...args) => { tops.push(args); paintTop(...args); };
  drawCollection();
  for (let i = 0; i < 20; i++) update(0.02);
  drawCollection();
  drawTop = paintTop;
  check(tops.length === 4 && tops[1][1] > tops[3][1] && tops[3][1] > tops[0][1] &&
    tops[3][2] > tops[1][2], 'missing flying top');
  hitObstacle(fan, true);
  check(topCount === beforeTops + 1 && tapCount === 1, 'double pickup');
  for (let i = 0; i < 60; i++) update(0.02);
  const aheadOfFan = world - fan.z;
  input = -0.6;
  const oldWorld = world, oldScore = score;
  for (let i = 0; i < 18; i++) update(0.02);
  check(Math.abs(aheadOfFan - (world - fan.z)) < 1e-6 && fan.x > x && aheadOfFan > 60, 'formation drift');
  check(Math.abs(score - oldScore - (world - oldWorld) * 0.035 * 1.1) < 0.001, 'distance bonus');
  jump();
  const second = add(world + 35, x - 5, 'cheer');
  update(0.02);
  check(air && crashes === 1 && tapCount === 1 && toast.includes('+220') &&
    topCount === beforeTops + 2 && followers.length === 2 && scoreMultiplier() === 1.2, 'second recruitment');
  points = 500;
  const tapScore = score, tapZ = world;
  for (let i = 0; i < 70; i++) update(0.02);
  check(!air && landings === 1 && Math.abs(score - tapScore - (world - tapZ) * 0.035 * 1.2 - 750) < 0.01,
    'multiplied landing');
  check(second.x < x && fan.x > x && second.z === fan.z, 'lost follower spacing');
  const railBonus = add(world, x, 'grind', { kind: 'rail' });
  startGrind(railBonus);
  for (let i = 0; i < 30; i++) update(0.02);
  check(railBonus.earned === 540, 'multiplied rail');
  chase = true;
  gap = 200;
  babyX = fan.x;
  updateMeals(0);
  check(snack?.target === fan, 'missed follower');
  updateMeals(gripAt);
  check(fan.eaten && followers.length === 1 && followers[0] === second && scoreMultiplier() === 1.1 &&
    topCount === beforeTops + 2 && skierMeals === 1, 'lost follower accounting');
  isolate(flat);
  check(!followers.length && scoreMultiplier() === 1 && topCount === beforeTops + 2, 'run reset');

  // Followers ski the rider's recent line with different delays. Verify
  // the animation actually changes sides and settles when the board does.
  jump();
  add(30, x + 6, 'cheer');
  update(0.02);
  add(world + 59, x - 6, 'cheer');
  for (let i = 0; i < 90; i++) update(0.02);
  const [rightFan, leftFan] = followers;
  check(followers.length === 2 && followers.every(o => guestArt(o) === alpine.get('follow2')),
    'straight skiing pose');
  const initialX = rightFan.x, startX = x;
  input = 0.67;
  for (let i = 0; i < 8; i++) update(0.02);
  check(x > startX + 5 && Math.abs(rightFan.x - initialX) < 1, 'no follower turn delay');
  for (let i = 0; i < 27; i++) update(0.02);
  check(rightFan.x > initialX + 30 && rightFan.turn > leftFan.turn &&
    followers.every(o => guestArt(o) === alpine.get('follow1') && o.trail.length > 5), 'right carve');
  input = -0.67;
  for (let i = 0; i < 40; i++) update(0.02);
  check(followers.every(o => guestArt(o) === alpine.get('follow0')), 'left carve');
  input = 0;
  for (let i = 0; i < 70; i++) update(0.02);
  check(followers.every(o => guestArt(o) === alpine.get('follow2')), 'straighten after turn');

  // Both followers, the rider, a mammoth and a skier are within reach.
  // A miss costs nothing. Each successful grip takes one bonus away and
  // the rider catch must wait until both follower bites have played.
  const ownedTops = topCount;
  chase = true;
  gap = 70;
  babyX = x;
  const nearby = add(world + babyY() - P + 14, x, 'skier');
  herd.push({ type: 'mammoth', x, z: world + babyY() - P + 39, bank: 1 });
  updateMeals(0);
  check(snack?.target === rightFan, 'other NPC took priority');
  rightFan.x += 160;
  updateMeals(gripAt);
  check(!rightFan.eaten && scoreMultiplier() === 1.2 && snack?.target === leftFan, 'missed follower swipe');
  for (let i = 0; i < 110 && state === 'play'; i++) {
    speed = 60;
    update(0.02);
    if (i === 2) check(!caught && scoreMultiplier() === 1.2, 'premature bonus loss');
    if (i === 12) check(leftFan.eaten && !caught && scoreMultiplier() === 1.1, 'first follower grip');
    if (i === 65) check(rightFan.eaten && !caught && scoreMultiplier() === 1, 'second follower grip');
    if (i % 6 === 0) draw();
  }
  check(caught && skierMeals === 2 && !nearby.eaten && !mammothMeals && topCount === ownedTops,
    'follower priority or permanent collection lost');
  isolate(flat);
  check(!riderLine.length && !followers.length, 'stale follower tracks on restart');

  // The forest slows a grounded board quickly on both sides. Keep enough
  // edge control to return to the groomed trail and regain cruising speed.
  for (const side of [-1, 1]) {
    isolate(flat);
    speed = r.max;
    x = center(0) + side * (width(0) / 2 + 85);
    for (let i = 0; i < 30; i++) update(0.02);
    check(speed < 0.34 * r.max && speed > 0 && !crashes, 'off-trail drag ' + side);
    refreshRunHud();
    check($('notice').textContent.includes('OFF TRAIL'), 'missing off-trail warning');
    g.clearRect(0, 0, W, H);
    drawForest();
    const trees = g.getImageData(W / 2 - 25, P - 60, 50, 80).data;
    check(trees.some(v => v), 'missing forest beside the trail ' + side);
    input = -side;
    for (let i = 0; i < 28; i++) update(0.02);
    input = 0;
    for (let i = 0; i < 55; i++) update(0.02);
    check(Math.abs(x - center(world)) < width(world) / 2 && speed > 0.90 * r.max && !crashes,
      'failed to ride back onto trail ' + side);
  }
  // Recover Babyzilla's actual pace from the change in separation. Stay
  // clear of the gap cap, protected falls and grabs during the measurement.
  function chaseStep() {
    const before = gap;
    update(0.02);
    return speed - (gap - before) * speedScale / 0.02;
  }
  for (const route of realRuns) {
    for (const side of [-1, 1]) {
      isolate(route);
      world = route.finishZ * 0.55;
      x = babyX = center(world);
      speed = r.max * routeSample(world, 'pace');
      chase = true;
      gap = 400;
      const entryPace = chaseStep();
      const entryGap = gap;
      for (let i = 0; i < 40; i++) {
        x = center(world) + side * (width(world) / 2 + 70);
        check(Math.abs(chaseStep() - entryPace) < 1e-6, 'forest changed pursuit speed ' + side);
      }
      check(speed < entryPace && gap < entryGap && !caught, 'failed to close in trees ' + side);
      x = center(world);
      const lead = gap;
      const resumed = chaseStep();
      const base = r.icon === '🟢' ? 0.69 : 0.75;
      check(Math.abs(resumed - r.max * (base + 0.055 * lead / 540) * routeSample(world, 'pursuit')) < 1e-6,
        'pursuit did not resume on trail');
    }
  }
  // Traverse a lane that would have been powder before widening.
  isolate(realRuns[0]);
  const oldHalf = (r.width + 690) * 1.15 / 2;
  x = center(world) + oldHalf + 35;
  update(0.02);
  check(x < center(world) + width(world) / 2 && score > speed * 0.02 * 0.02, 'old bank now groomed');
  // The layout exposes a park sequence even at the shortest route length.
  start(realRuns[0]);
  world = r.finishZ - 1300;
  populate();
  check(parkLine.every(kind => objects.some(o => o.kind === kind)), 'Holiday park feature variety');
  check(objects.filter(o => o.type === 'ramp' || o.type === 'grind')
    .every(o => Math.abs(o.x - center(o.z)) < width(o.z) / 2 - 190), 'wide bypass around features');
  for (const route of realRuns) {
    isolate(route);
    check(width(550 * Math.PI) > W, 'trail narrower than screen');
    input = 1;
    for (let i = 0; i < 24; i++) update(0.02);
    check(x > 340 && sx(x) === W / 2 && P === H / 2 + 26, 'rider centering');
    isolate(route);
    chase = true;
    gap = 380;
    crash();
    for (let i = 0; i < 90; i++) {
      follow();
      if (i < 20) check(speed === 0, 'did not stop');
      if (i === 69) check(inv > 0 && speed > 0 && speed < r.max * 0.72, 'fast recovery glide');
      if (i === 72) check(!inv, 'slow get-up');
      if (i % 6 === 0) draw();
    }
    check(state === 'play' && gap < 380 && speed > 0, 'single fall recovery');
    crash();
    for (let i = 0; i < 90 && state === 'play'; i++) follow();
    check(caught, 'repeated crashes');
  }
  for (const route of realRuns) {
    isolate(route);
    const oldMax = courses[realRuns.indexOf(route)][4];
    check(Math.abs(route.max / (oldMax * 1.4) - 0.9) < 1e-9, '10% slower cruising speed');
    for (const z of [0, 275 * Math.PI, 550 * Math.PI]) {
      const priorWidth = (route.width + 690) * 1.15 * (0.9 + 0.1 * Math.cos(z / 550));
      check(Math.abs(width(z) / priorWidth - 1.08) < 1e-9, '8% wider trail');
    }
    speed = topSpeed = route.max;
    refreshRunHud();
    const mph = Math.round(oldMax * 0.16);
    check($('speed').textContent === mph + ' MPH' && snapshotRun(false).topMph === mph,
      'original MPH scale on HUD and recap');
    speed = 0;
    refreshRunHud();
    check($('speed').textContent === '0 MPH' && snapshotRun(false).topMph === mph,
      'peak speed after braking');
    isolate(route);
    check(Math.abs(route.finishZ * route.metersPerPixel - route.len) < 1e-6, 'mapped finish distance');
    check(route.line.every(p => Math.abs(p.sideways) < 0.8), 'excessive turn angle');
    const segment = route.step / route.metersPerPixel;
    for (let i = 1; i < route.line.length - 1; i++) {
      const z = i * segment;
      const left = center(z) - center(z - 1);
      const right = center(z + 1) - center(z);
      check(Math.abs(left - right) < 0.002, 'abrupt turn at ' + i);
    }
    // Measure normal play separately from the forced wipeout below.
    if (route.name === 'Upper Road Runner') {
      while (state === 'play' && rideTime < 300) follow();
      check(state === 'done' && !caught && d >= route.len && rideTime >= 280 && rideTime <= 300,
        'five-minute Road Runner finish ' + rideTime);
      isolate(route);
    }
    let previousY = 42;
    for (let percent = 0; percent <= 100; percent++) {
      const [px, py] = mapPosition(route.len * percent / 100).at;
      check(px >= 493 && px <= 577 && py > previousY, 'route dot reversed or left inset');
      check(Math.abs(py - (43 + 0.82 * percent)) < 0.001, 'route progress');
      previousY = py;
    }
    let traverse = 0,
      longest = 0,
      last = 0;
    while (state === 'play' && rideTime < 305) {
      if (!crashes && d > r.len * 0.55) crash();
      follow();
      check(sx(x) === W / 2, 'camera drift');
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
  for (const route of realRuns.filter((t) => t.station)) {
    for (const stop of [false, true]) {
      isolate(route);
      d = r.station - 350 * r.metersPerPixel;
      world = d / r.metersPerPixel;
      x = center(world);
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
  // Cross the real trigger, including the legacy runner used during loading.
  const face = biteArt.girl;
  for (const legacy of [false, true]) {
    isolate(realRuns[0]);
    if (legacy) delete biteArt.girl;
    d = r.len * 0.45 - 2 * r.metersPerPixel;
    world = d / r.metersPerPixel;
    x = center(world);
    check(!chase && !sprintRemaining(), 'stale entrance on retry');
    update(0.02);
    check(chase && babyFeetY() < 0, 'chase appeared on screen');
    const visible = () => {
      g.clearRect(0, 0, W, H);
      drawPursuer();
      return g.getImageData(0, 0, W, H).data.some(value => value > 0);
    };
    check(!visible(), 'visible first frame');
    let previous = babyY();
    for (let step = 1; step <= 41; step++) {
      follow();
      const y = babyY();
      check(y - previous < 34 && y - previous > -2, 'jump during entrance');
      previous = y;
      if (step === 10) {
        check(visible() && y > 0 && y < P - 230, 'missing partial entrance');
        $('pause').click();
        draw();
        check(state === 'pause' && babyY() === y, 'paused sprint advanced');
        $('pause').click();
        add(world + babyY() - P + 14, babyX, 'skier');
        updateMeals(0);
        check(!snack, 'grab during arrival');
      }
    }
    const target = P - Math.min(100 + gap * 0.235, P - 185);
    check(babyY() === target && visible() && !sprintRemaining(), 'failed to join chase');
    biteArt.girl = face;
  }
  // Use a diagonal crossing with the cabin off center. The wire should cover
  // the snowsuit on approach and disappear behind the face after the crossing.
  isolate(realRuns[0]);
  chase = true;
  gap = 380;
  const crossing = 1300;
  x = babyX = center(crossing);
  const tower = { type: 'tower', crossing, z: crossing + 100, x: x - 360 };
  for (const [height, front] of [[22, true], [-69, false]]) {
    world = crossing + P - towerHeight - babyY() - height;
    const pixel = () => {
      draw();
      return g.getImageData(W / 2, Math.floor(babyY() + height), 1, 1).data;
    };
    objects = [];
    const clear = pixel();
    objects = [tower];
    const wired = pixel();
    const visible = wired.some((value, i) => Math.abs(value - clear[i]) > 20);
    check(visible === front, 'gondola cable depth ' + height);
  }
  // The cable and every cabin pass over Adam, then behind him, even in
  // midair. Trace actual canvas draws while crossing in each lateral lane.
  for (const pursuit of [false, true]) {
    chase = pursuit;
    for (const lane of [-150, 150]) {
      x = babyX = center(crossing) + lane;
      for (const past of [-1, 1]) {
        world = crossing + cableSlope * lane + past;
        air = 130;
        const order = [];
        const drawImage = g.drawImage;
        g.drawImage = function (image, ...args) {
          if (image === alpine.get('cabin')) order.push('cabin');
          if (image === alpine.get('air')) order.push('rider');
          return drawImage.call(this, image, ...args);
        };
        try { draw(); } finally { g.drawImage = drawImage; }
        check(order.includes('rider') && order.includes('cabin') &&
          (past < 0 ? order[0] === 'rider' : order.at(-1) === 'rider'), 'rider gondola order ' + order);
      }
    }
  }
  // Place the skier's center relative to Babyzilla's bow tie.
  function stageGrab(dx, dy, type = 'skier') {
    isolate(realRuns[0]);
    chase = true;
    gap = 380;
    world = 600;
    add(world + babyY() + dy + 14 - P, babyX + dx, type);
    updateMeals(0);
    return objects[0];
  }
  for (const type of ['hotdog', 'cheer']) {
    const before = topCount;
    const guest = stageGrab(-96, 30, type);
    check(snack?.target === guest && !guest.eaten, type + ' missed reach');
    updateMeals(gripAt);
    check(guest.eaten && skierMeals === 1 && snack.grip.image && !followers.length && topCount === before,
      type + ' meal accounting');
    draw();
  }
  for (const [dx, dy] of [[148, 0], [-148, 0], [126, -75], [10, -130]]) {
    const skier = stageGrab(dx, dy);
    check(!snack && !skier.eaten && !skierMeals, 'out-of-reach skier');
  }
  stageGrab(200, 0);
  herd.push({ x: babyX + 200, z: world - 150, type: 'mammoth', bank: 1 });
  updateMeals(0);
  check(!snack && !herd[0].eaten && !mammothMeals, 'out-of-reach mammoth');
  for (const side of [-1, 1]) {
    const skier = stageGrab(side * 147, 0);
    check(snack?.side === side && !skier.eaten, 'lost outer reach');
    updateMeals(gripAt);
    check(skier.eaten, 'missed outer grip');
    const pose = throwPose(snack, gripAt, snack.grip);
    const lean = grabLean(pose, gripAt);
    const wrist = pose.hand.x + side * gripOffset(snack);
    check(Math.abs(wrist - lean.x - side * shoulder) <= 74, 'sleeve stretched');
    draw();
  }
  const escaped = stageGrab(120, 0);
  check(snack && !escaped.eaten, 'grab should start with a reach');
  escaped.x += 50;
  updateMeals(gripAt);
  check(!snack && !escaped.eaten && !skierMeals, 'missed swipe ate a skier');
  for (const [dx, dy, side] of [[0, 60, 0], [-103, 42, -1], [103, 42, 1], [92, -50, 1]]) {
    const skier = stageGrab(dx, dy);
    check(snack?.side === side, 'wrong hand');
    updateMeals(gripAt);
    check(skier.eaten && skierMeals === 1 && snack.grip.image, 'grip did not attach');
    const held = throwPose(snack, gripAt, snack.grip);
    const release = throwPose(snack, releaseAt, snack.grip);
    const toss = throwPose(snack, (releaseAt + snapAt) / 2, snack.grip);
    const bite = throwPose(snack, snapAt, snack.grip);
    check(Math.hypot(held.point.x - dx, held.point.y - dy) < 0.001, 'target jumped at pickup');
    check(Math.sign(release.point.x) === side, 'release side');
    check(Math.abs(release.point.y - (side === 0 ? 34 : dy < 0 ? -64 : -32)) < 0.001, 'release height');
    check(toss.point.y < Math.min(release.point.y, -33), 'missing airborne arc');
    check(Math.hypot(bite.point.x, bite.point.y + 33) < 0.001, 'missed the mouth');
    for (const t of [gripAt, releaseAt, snapAt, mealDuration]) {
      updateMeals(t - snack.age);
      draw();
    }
    check(!snack && skierMeals === 1, 'double counted meal');
  }
  // Test the painted layer itself, excluding particles. It must show on
  // both cheeks, with the center of the clenched teeth left unobstructed.
  stageGrab(0, 42);
  updateMeals(gripAt);
  updateMeals(snapAt + 0.16 - gripAt);
  const spray = biteArt.spray;
  const mouthPixels = () => {
    draw();
    return g.getImageData(W / 2 - 48, Math.round(babyY()) - 42, 96, 20).data;
  };
  const painted = mouthPixels();
  delete biteArt.spray;
  const bare = mouthPixels();
  biteArt.spray = spray;
  const changes = [0, 0, 0];
  for (let i = 0; i < painted.length; i += 4) {
    const dx = (i / 4) % 96 - 48;
    if (Math.abs(painted[i + 1] - bare[i + 1]) > 35) changes[dx < -10 ? 0 : dx > 10 ? 2 : 1]++;
  }
  check(changes[0] > 50 && !changes[1] && changes[2] > 50, 'spray depth ' + changes);
  // The final approach must stay visible and close into arm range.
  isolate(realRuns[0]);
  chase = true;
  gap = 180;
  const approaching = babyY();
  air = 105;
  check(!updateChase(0), 'projected airborne catch from too far away');
  gap = 120;
  air = 0;
  check(babyY() > approaching && !updateChase(0), 'premature center catch');
  gap = 105;
  check(updateChase(0) && snack.side === 0, 'center scoop waited past arm reach');
  for (const side of [-1, 1]) {
    isolate(realRuns[0]);
    chase = true;
    gap = 125;
    babyX = x - side * 170;
    check(!updateChase(0), 'rider caught outside lateral reach');
    babyX = x - side * 45;
    check(updateChase(0) && snack.side === side, 'near hand missed a rider');
  }
  for (const dx of [-94, 0, 94]) {
    isolate(realRuns[0]);
    chase = true;
    babyX = x - dx;
    gap = 25;
    if (dx) { respite = 1; crash(); }
    updateChase(0);
    check(state === 'catch' && snack.side === Math.sign(dx), 'wrong rider grab');
    for (const age of [0, gripAt, releaseAt, 0.56, snapAt, 1.18]) {
      catchTime = age * catchPace;
      draw();
    }
    check(!skierMeals && !mammothMeals, 'rider counted as a bystander');
  }
  const sheet = biteArt.girl;
  delete biteArt.girl;
  stageGrab(50, 15);
  draw();
  check(!snack, 'invisible grab while loading');
  gap = 20;
  updateChase(0);
  catchTime = 0.4;
  draw();
  check(state === 'catch', 'missing legacy catch');
  biteArt.girl = sheet;
  isolate(realRuns[0]);
  add(95, x, 'skier');
  // Pass clear of the tusks while keeping the mammoth within reach after the skier.
  herd.push({ x: center(560) + 110, z: 560, bank: 1, type: 'mammoth' });
  update(0.02);
  check(!snack, 'inactive chase ate target');
  chase = true;
  gap = 400;
  update(0.02);
  check(!snack && !objects[0].eaten, 'skier disappeared ahead of rider');
  const bites = new Set();
  for (let i = 0; i < 230; i++) {
    // Hold straight into the skier before following Holiday’s first bend.
    if (world < 100) update(0.02);
    else follow();
    if (snack) bites.add((snack.mammoth ? 'm' : 's') + biteStage(snack.age));
    draw();
  }
  check(bites.size === 8 && !snack, 'bite phases and recovery ' + [...bites]);
  check(crashes === 1, 'skier collision');
  check(skierMeals === 1 && mammothMeals === 1, 'one of each meal');
  finish(false);
  check($('resultStats').children.length === 8, 'missing stats');
  return { routes: realRuns.length, boards: $('boardRoute').length, parkCount, obstacleCount, newGuests, skierCount, skierMeals, mammothMeals };
};
