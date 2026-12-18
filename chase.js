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
    if (snack.age >= mealDuration) snack = null;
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
  if (!chase || (snack && snack.age < 0.57)) return;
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
      snack = {
        age: 0,
        x: o.x,
        y: P - behind - 32,
        mammoth,
        bank: o.bank,
        side: o.x < babyX ? -1 : 1,
        reach: Math.min(85, Math.abs(o.x - babyX) * 0.5),
      };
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

// The feeding cooldown and pursuit still run on the simulation clock.
// The last beat can overlap the next eligible meal without delaying it.
const snapAt = 0.34,
  mealDuration = 0.94;
const reducedFX = matchMedia('(prefers-reduced-motion: reduce)');
const biteArt = {};
const biteReady = Promise.all(
  ['bite_0', 'bite_1', 'bite_2', 'spray'].map(async (name) => {
    const frame = new Image();
    frame.src = 'assets/sprites/babyzilla/' + name + '.png';
    try {
      await frame.decode();
      biteArt[name] = frame;
      return true;
    } catch {
      return false;
    }
  }),
);

function biteStage(age) {
  if (age < 0.13) return 0;
  if (age < snapAt) return 1;
  if (age < 0.76) return 2;
  return 0;
}

// Align successive poses by the illustrated jaws. Lunge towards the target
// and recoil in place, keeping the playable snow below Adam clear.
function drawMeal() {
  const { age, mammoth, bank } = snack;
  const phase = biteStage(age);
  const elapsed = age - snapAt;
  const px = sx(babyX);
  const py = Math.max(119, P - gap * 0.32);
  const side = snack.side;
  const reach = Math.sin(Math.PI * clamp((age - 0.08) / 0.56, 0, 1));
  const chew = elapsed < 0 ? 0 : Math.sin(39 * elapsed) * Math.exp(-6 * elapsed);
  const power = reducedFX.matches ? 0 : 1;
  const grow = clamp(Math.min(age / 0.16, (mealDuration - age) / 0.2), 0, 1);
  const size = 115 + grow * (mammoth ? 86 : 68) + power * 22 * chew;
  const mx = clamp(px + side * (14 + power * reach * snack.reach), 88, W - 88);
  const my = Math.min(P - 147, py - 54) - grow * 20 + power * (reach * 24 - 18 * chew);
  const image = biteArt['bite_' + phase];
  drawSpray(mx, my, elapsed);
  if (image) {
    const [u, v] = [
      [0.61, 0.63],
      [0.66, 0.55],
      [0.68, 0.54],
    ][phase];
    g.save();
    g.translate(mx, my);
    g.scale(side, 1);
    g.rotate(power * (0.12 * reach - 0.28 * chew));
    g.drawImage(image, -size * u, -size * v, size, size);
    g.restore();
  } else if (!paintPose('lunge', Math.min(3, Math.floor(age * 10)), mx - 14, my + 48, 1.36)) baby();

  if (elapsed < 0) {
    const prey = alpine.get(mammoth ? 'trumpet' : 'skier');
    if (!prey) return;
    const t = age / snapAt;
    const shrink = clamp((t - 0.63) / 0.37, 0, 1);
    const scale = (mammoth ? 104 : 84) * (1 - 0.68 * shrink);
    g.save();
    g.translate(
      sx(snack.x) * (1 - t) + mx * t,
      snack.y * (1 - t) + my * t - power * 38 * Math.sin(t * Math.PI),
    );
    g.rotate(power * side * t * 2.6);
    g.scale(mammoth ? -bank : 1, 1);
    g.drawImage(prey, -scale / 2, -scale / 2, scale, scale);
    g.restore();
  } else {
    drawImpact(mx, my, elapsed, mammoth ? 'CRUNCH!' : 'CHOMP!');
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
