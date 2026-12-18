'use strict';
const recoveryTime = 1.65,
  stopTime = 0.43;
let respite, rescueGap, protectedFall, topSpeed, snack, skierMeals, mammothMeals;
let herd = [],
  nextMammoth;

function resetChase() {
  respite = 0;
  protectedFall = false;
  topSpeed = speed;
  snack = null;
  skierMeals = mammothMeals = 0;
  herd = [];
  nextMammoth = 790;
}

function updateChase(dt) {
  babyX += (x - babyX) * Math.min(1, dt * 2);
  // Close faster on long turns. Clean riding still lets Adam pull away.
  const rate = r.icon === '🟢' ? 0.69 : 0.75;
  const pursuit =
    r.max * (rate + (0.055 * gap) / 540) * (r.line && inv <= 0 ? routeSample(world, 'pursuit') : 1);
  const floor = protectedFall && inv > 0 ? rescueGap : 0;
  gap = clamp(gap + (speed - pursuit) * dt, floor, 540);
  if (gap < 30) {
    caught = true;
    if (biteArt.girl || artwork.has('catch')) {
      snack = grabAttempt({ type: 'rider' });
      $('notice').textContent = '';
      $('routeHint').textContent = '';
      state = 'catch';
      clear();
    } else finish(false);
    return true;
  }
  return false;
}

function crash() {
  if (inv > 0) return;
  crashes++;
  // One isolated fall gets room to stand back up. Never increase the
  // current lead, and don't shield a string of crashes.
  protectedFall = respite <= 0;
  rescueGap = chase ? Math.min(62, gap) : 62;
  respite = 6;
  inv = recoveryTime;
  air = az = spin = goal = grab = points = flip = flipGoal = speed = vx = edge = 0;
  clear();
  msg('YARD SALE!');
}

function updateMeals(dt) {
  if (snack) {
    snack.age += dt;
    if (!snack.grip && snack.age >= gripAt) {
      // Follow a moving target until the fingers close. A miss leaves it in play.
      const target = snack.target;
      const point = targetPoint(target);
      if (inReach(point, snack.side) && world - target.z >= 16) {
        snack.grip = point;
        target.eaten = true;
        if (target.type === 'mammoth') mammothMeals++;
        else skierMeals++;
      } else snack = null;
    }
    if (snack?.age >= mealDuration) snack = null;
  }
  // Mammoths occupy the sidelines but never collide with Adam.
  while (nextMammoth < world + H - P + 180) {
    const z = nextMammoth;
    nextMammoth += 3660;
    if (atStation(z)) continue;
    const side = Math.round((z - 790) / 3660) % 2 ? -1 : 1;
    const offset = Math.min(218, width(z) * 0.42);
    for (const bank of [side, -side]) {
      const mx = center(z) + bank * offset;
      if (objects.some((o) => Math.abs(o.z - z) < 108 && Math.abs(o.x - mx) < 85)) continue;
      herd.push({ x: mx, z, bank, type: 'mammoth' });
      break;
    }
  }
  while (herd.length && herd[0].z < world - P - 50) herd.shift();
  if (!chase || !biteArt.girl || (snack && snack.age < snapAt + 0.16)) return;
  for (const group of [herd, objects]) {
    for (const o of group) {
      if (o.eaten || (o.type !== 'mammoth' && o.type !== 'skier') || world - o.z < 16) continue;
      const attempt = grabAttempt(o);
      if (!attempt) continue;
      snack = attempt;
      return;
    }
  }
}

// Use the same leap and sway for collision, rendering and hand placement.
function mammothPose(o) {
  const phase = rideTime * 2 + o.z;
  const pose = ['trot', 'leap', 'trumpet', 'leap'][Math.floor((phase % 1) * 4)];
  return {
    image: alpine.get(pose) || alpine.get('mammoth'),
    jump: 9 * Math.sin(phase * 2 * Math.PI) ** 2,
    x: sx(o.x) - o.bank * 21 * Math.sin(phase * 1.6),
  };
}

function drawHerd() {
  for (const o of herd) {
    if (o.eaten || o === snack?.target) continue;
    const { image, jump, x: mx } = mammothPose(o);
    if (!image) continue;
    const y = P + o.z - world;
    oval(mx, y, 32 - jump * 0.6, 7, '#7398b655');
    g.save();
    g.translate(mx, y - jump);
    g.scale(-o.bank, 1);
    g.drawImage(image, -50, -89, 100, 100);
    g.restore();
  }
}

function drawSpray(px, py, t) {
  if (!biteArt.spray || t < 0 || t > 0.58) return;
  const progress = reducedFX.matches ? 1 : 1 - (1 - clamp(t / 0.18, 0, 1)) ** 3;
  const width = 120 + 355 * progress;
  g.save();
  g.globalAlpha = clamp((0.58 - t) / 0.23, 0, 1);
  g.drawImage(biteArt.spray, px - width / 2, py - width * 0.42, width, (width * 2) / 3);
  g.restore();
}

function drawImpact(px, py, t, label) {
  if (t < 0 || t > 0.6) return;
  g.save();
  g.globalAlpha = clamp((0.6 - t) / 0.19, 0, 1);
  if (!reducedFX.matches) {
    // A quick burst of blood droplets followed by gravity. Stable between frames.
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      const vx = side * (165 + ((i * 113) % 305));
      const vy = -20 - ((i * 157) % 380);
      const dx = side * 25 + vx * t,
        dy = 12 + vy * t + 310 * t * t;
      const radius = 2 + (i % 5);
      g.save();
      g.translate(px + dx, py + dy);
      g.rotate(Math.atan2(vy + 770 * t, vx));
      oval(0, 0, radius * 1.85, radius, i % 3 ? '#d20a1d' : '#880722');
      g.restore();
    }
  }
  const sign = px > W / 2 ? 1 : -1;
  g.translate(clamp(px - sign * 125, 114, W - 114), Math.max(87, py - 106 - t * 68));
  g.rotate(0.12 * sign);
  g.font = 'italic 1000 42px system-ui';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.lineWidth = 10;
  g.strokeStyle = '#50101d';
  g.fillStyle = '#ffdf52';
  g.strokeText(label, 0, 0);
  g.fillText(label, 0, 0);
  g.restore();
}
