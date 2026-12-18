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
    if (artwork.has('catch')) {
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
    if (snack.age > 0.57) snack = null;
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
  if (!chase || snack) return;
  // Only targets that have already passed Adam may be eaten.
  for (const group of [herd, objects]) {
    for (const o of group) {
      if (o.eaten || (o.type !== 'mammoth' && o.type !== 'skier')) continue;
      const behind = world - o.z;
      if (behind < 16 || behind > 100 || Math.abs(o.x - babyX) > 245 || sx(o.x) < -15 || sx(o.x) > W + 15)
        continue;
      o.eaten = true;
      const mammoth = o.type === 'mammoth';
      if (mammoth) mammothMeals++;
      else skierMeals++;
      snack = { age: 0, x: o.x, y: P - behind - 32, mammoth, bank: o.bank };
      return;
    }
  }
}

function drawHerd() {
  for (const o of herd) {
    if (o.eaten) continue;
    const phase = rideTime * 2 + o.z;
    const pose = ['trot', 'leap', 'trumpet', 'leap'][Math.floor((phase % 1) * 4)];
    const image = alpine.get(pose) || alpine.get('mammoth');
    if (!image) continue;
    const jump = 9 * Math.sin(phase * 2 * Math.PI) ** 2;
    const mx = sx(o.x) - o.bank * 21 * Math.sin(phase * 1.6),
      y = P + o.z - world;
    oval(mx, y, 32 - jump * 0.6, 7, '#7398b655');
    g.save();
    g.translate(mx, y - jump);
    g.scale(-o.bank, 1);
    g.drawImage(image, -50, -89, 100, 100);
    g.restore();
  }
}

function drawMeal() {
  if (!snack) return;
  const t = Math.min(1, snack.age / 0.32);
  const px = sx(babyX) + 16,
    py = Math.max(119, P - gap * 0.32) - 44;
  const image = alpine.get(snack.mammoth ? 'trumpet' : 'skier');
  g.save();
  if (t < 1 && image) {
    const size = (snack.mammoth ? 100 : 78) * (1 - t * t);
    g.translate(sx(snack.x) * (1 - t) + px * t, snack.y * (1 - t) + py * t - 27 * Math.sin(Math.PI * t));
    g.rotate(t * 1.7);
    g.scale(snack.mammoth ? -snack.bank : 1, 1);
    g.drawImage(image, -size / 2, -size / 2, size, size);
  } else {
    g.font = 'italic 900 21px system-ui';
    g.textAlign = 'center';
    g.lineWidth = 5;
    g.strokeStyle = '#173d50';
    g.fillStyle = '#ffcf53';
    const label = snack.mammoth ? 'MUNCH!' : 'CHOMP!';
    const labelX = clamp(px + 60, 60, W - 60);
    g.strokeText(label, labelX, py - 40 * snack.age);
    g.fillText(label, labelX, py - 40 * snack.age);
  }
  g.restore();
}
