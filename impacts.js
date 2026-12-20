'use strict';

// All effects follow their obstacle in world space. The simulation clock
// stops while paused and a fresh run discards the obstacle and its effect.
const skierFallTime = 0.88;

const barrelTapPoints = 200;
let stompTime = -Infinity, stompLift = 0, tapCount = 0;

// Debris joins the depth sort, never the hazard or course generation lists.
let droppedBeers = [];
function dropBeers() {
  const drift = clamp(vx * 0.12, -35, 35);
  for (const side of [-1, 1]) {
    const can = {
      type: 'beer', side, time: rideTime, startX: x + side * 14, startZ: world,
      dx: side * 99 + drift, dz: side < 0 ? 48 : 77,
    };
    tumbleBeer(can);
    droppedBeers.push(can);
  }
}

function tumbleBeer(can) {
  if (can.settled) return;
  const { side, time, startX, startZ, dx, dz } = can;
  const age = reducedFX.matches ? 1 : rideTime - time;
  const flight = side < 0 ? 0.46 : 0.52;
  const t = Math.min(1, age / flight);
  const bounce = clamp((age - flight) / 0.22, 0, 1);
  const slide = 1 - (1 - clamp((age - flight) / 0.38, 0, 1)) ** 2;
  // Throw from pocket height, bounce once, then skid to a fixed spot on the snow.
  can.height = (1 - t) * (29 + 135 * t) + 38 * bounce * (1 - bounce);
  can.angle = side * (0.2 + 6 * t + 1.65 * slide) - 0.24;
  can.x = startX + dx * (0.73 * t + 0.27 * slide);
  can.z = startZ + dz * (0.73 * t + 0.27 * slide);
  can.settled = slide === 1;
}

function drawBeer(can) {
  const ink = '#203346';
  oval(3, 1, 13, 5, '#6392af88');
  g.translate(0, -7 - can.height);
  g.rotate(can.angle);
  g.fillStyle = '#c4d3db';
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(-7, -12, 14, 24, 4);
  g.fill();
  g.stroke();
  box(-5, -9, 5, 18, '#fff');
  poly([[-7, -1], [7, -7], [7, 1], [-7, 6]], '#d62226');
  line(-4, 6, 5, 3, '#ffb52c', 2);
  line(-5, 10, 5, 10, '#758d9f', 1.5);
  oval(0, -11, 7, 3.5, ink);
  oval(0, -11, 5.5, 2, '#eff8fc');
  oval(-1, -11, 2.5, 1.3, '#596975');
}

function hitObstacle(o, stomp = false, topHeight = 0) {
  // Each obstacle pays once, even when the board overlaps for several frames.
  if (o.used || o.eaten) return;
  o.used = true;
  const side = Math.sign(o.x - x) || Math.sign(edge) || 1;
  if (isGuest(o)) {
    // Blend the approach velocity with the side of contact. A centered
    // downhill hit sends the skier straight ahead, with no arbitrary bias.
    const lateral = air ? heldAirInput() * airSteerSpeed : vx;
    const approach = Math.atan2(lateral, Math.max(1, speed));
    const angle = clamp(approach + clamp((o.x - x) / 19, -1, 1), -1.35, 1.35);
    const slide = reducedFX.matches ? 36 : 94;
    o.hit = {
      time: rideTime, angle, side: Math.sign(angle) || 1, startX: o.x, startZ: o.z,
      dx: Math.sin(angle) * slide, dz: Math.cos(angle) * slide, image: obstacleArt(o),
    };
  } else if (o.type === 'mammoth') {
    const pose = mammothPose(o);
    o.hit = { time: rideTime, offset: pose.x - sx(o.x), jump: pose.jump };
  } else if (o.type === 'tree') {
    o.hit = { time: rideTime, side };
  }
  if (snack?.target === o) snack = null;
  if (stomp) {
    // Bank each contact immediately, outside the landing multiplier.
    tapCount++;
    const payout = Math.round(barrelTapPoints * scoreMultiplier());
    score += payout;
    const label = tapCount === 1 ? 'BARREL TAP' : 'BARREL TAP #' + tapCount;
    msg(label + ' +' + payout);
    // Restart the pop on every new contact, even during the previous tap.
    stompTime = rideTime;
    // Tuck the board up to meet an early contact. The jump arc stays intact.
    stompLift = clamp(topHeight - air * airScale - tapDepth, 0, 28);
    az = Math.max(az, 48);
    // Pay the tap at the existing rate before recruiting the skier.
    if (o.type === 'cheer') collectTop(o);
  } else crash();
}

function slideSkier(o) {
  const { startX, startZ, dx, dz, time } = o.hit;
  const t = clamp((rideTime - time) / 0.56, 0, 1);
  const travel = 1 - (1 - t) ** 2;
  o.x = startX + dx * travel;
  o.z = startZ + dz * travel;
}

function drawAngrySkier(o) {
  const { time, side, angle, image } = o.hit;
  const age = rideTime - time;
  const down = ease(age / 0.23) * ease((skierFallTime - age) / 0.25);
  const sheet = alpine.get('sprawl');
  oval(4, 4, 19 + 13 * down, 6 + 9 * down, '#709cb877');
  g.save();
  g.translate(0, -14 + down * 14);
  // The seated skid keeps her face upright. The boarder kicks the
  // board up and lands flat, with his head leading the slide.
  g.rotate(-angle * down * (o.type === 'cheer' ? 0.25 : 1));
  if (o.type === 'cheer') {
    const pose = age >= skierFallTime ? guestArt(o) : alpine.get(down > 0.46 ? 'follow3' : 'follow2');
    if (isFollower(o) && age >= skierFallTime && !reducedFX.matches) {
      // Settle lower into a carve, then rise back to the straight pose.
      g.translate(0, Math.abs(o.turn) * 3);
      g.rotate(o.turn * 0.09);
    }
    g.drawImage(pose || image, -43, -50 + down * 10, 86, 86);
  } else if (o.type === 'hotdog') {
    const pose = age >= skierFallTime ? guestArt(o) : alpine.get(down > 0.66 ? 'hotdog3' : 'hotdog2');
    g.drawImage(pose || image, -39, -48 + down * 8, 78, 78);
  } else if (sheet && age < skierFallTime) {
    const frame = down < 0.14 ? 0 : down < 0.45 ? 1 : down < 0.84 ? 2 : 3;
    const size = [72, 76, 78, 78][frame];
    g.drawImage(sheet, frame % 2 * 384, Math.floor(frame / 2) * 384, 384, 384,
      -size / 2, -size / 2, size, size);
  } else {
    g.drawImage(image, -39, -39, 78, 78);
  }
  g.restore();
  if (o.type === 'cheer' && !isFollower(o) && !reducedFX.matches) {
    // A crash sends the top out onto the snow, away from the collection badge.
    const t = Math.min(1, age / skierFallTime);
    const arc = 4 * t * (1 - t);
    drawTop(o.hit.startX - o.x + side * 166 * t, o.hit.startZ - o.z - 28 + 44 * t - 145 * arc,
      0.55 + 0.72 * arc, side * t * Math.PI * 2.2);
  }
  if (age < 0.3 || age >= 1.65) return;
  // An angry comic balloon sticks with the skier as they get back up.
  g.globalAlpha = clamp(Math.min((age - 0.3) * 14, (1.65 - age) * 5), 0, 1);
  const shake = reducedFX.matches ? 0 : Math.sin(55 * age) * 2;
  const rise = o.type === 'skier' ? 73 : 91;
  g.translate(side * 18 + shake, -rise + 18 * down);
  g.lineJoin = 'round';
  const red = '#c12839';
  g.fillStyle = red;
  g.strokeStyle = '#621834';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-48, -20, 96, 40, 12);
  g.stroke();
  g.fill();
  poly([[-22 * side, 17], [-31 * side, 32], [-5 * side, 17]], red);
  g.textAlign = 'center';
  g.font = 'italic 1000 25px system-ui';
  g.fillStyle = 'white';
  g.fillText('@#!%', 0, 9);
}

function drawFallingSnow(age, height) {
  const still = reducedFX.matches;
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const t = age - (i * 7 % 31) * 0.017;
    if (t < 0) continue;
    const start = height * (0.32 + (i * 17 % 49) / 100);
    const ground = 3 + i * 13 % 15;
    const fallTime = Math.sqrt((start + ground) / 420);
    const falling = !still && t < fallTime;
    const px = side * (16 + (i * 37 % 145) * Math.min(t, fallTime));
    const py = falling ? 420 * t * t - start : ground;
    const size = 4 + i % 6;
    const width = falling ? size : size * 1.85;
    const depth = falling ? size * 0.85 : size * 0.54;
    g.globalAlpha = clamp((1.65 - age) * 2, 0, 1);
    oval(px, py + 1.8, width + 1, depth + 1, '#9ac3db');
    oval(px, py, width, depth, '#fff');
  }
  g.globalAlpha = 1;
}

function drawExplosion(age) {
  if (age >= 0.85) return;
  const still = reducedFX.matches;
  const t = still ? 0.18 : age;
  const expansion = 1 - (1 - Math.min(1, t / 0.32)) ** 3;
  // Rolling smoke behind the hot core, followed by arcing embers.
  g.globalAlpha = clamp((0.85 - age) * 2.2, 0, 1);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const px = Math.cos(angle) * 56 * expansion;
    const py = Math.sin(angle) * 40 * expansion - 64 * t;
    const size = 10 + 22 * expansion + i % 3 * 5;
    oval(px, py, size, size, '#514457');
    oval(px, py - 5, size * 0.87, size * 0.85, t < 0.31 ? '#f54b1e' : '#88788a');
  }
  if (!still) {
    for (let i = 0; i < 23; i++) {
      const a = i * 2.4;
      const dx = Math.cos(a) * (138 + i * 71 % 220);
      const dy = Math.sin(a) * 174 - 118;
      const tail = Math.max(0, t - 0.045);
      line(dx * tail, dy * tail + 300 * tail ** 2, dx * t, dy * t + 300 * t ** 2,
        i % 2 ? '#ff9824' : '#e44718', 3 + i % 4);
    }
  }
  const radius = (39 + 80 * expansion) * clamp((0.48 - t) / 0.25, 0, 1);
  if (!radius) return;
  g.translate(0, -t * 49);
  for (const [scale, color] of [[1, '#a62b20'], [0.91, '#ff7322'], [0.72, '#ffcf39'], [0.43, '#fffbe0']]) {
    const points = [];
    for (let i = 0; i < 26; i++) {
      const a = (i * Math.PI) / 13 + 0.12;
      const length = radius * scale * (i % 2 ? 0.46 : 0.85 + (i * 7 % 5) / 16);
      points.push([length * Math.cos(a), length * Math.sin(a) * 0.8]);
    }
    poly(points, color);
  }
}
