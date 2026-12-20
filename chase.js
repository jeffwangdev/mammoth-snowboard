'use strict';
const stopTime = 0.43,
  getUpAt = 0.88,
  recoveryTime = 1.45;
let crashStyle, respite, rescueGap, protectedFall, topSpeed, snack, skierMeals, mammothMeals;
let sprintStart, trailPursuit;
const nextGrabAt = snapAt + 0.16;
let herd = [],
  nextMammoth;

function resetChase() {
  sprintStart = -Infinity;
  trailPursuit = null;
  crashStyle = 'straight';
  respite = 0;
  protectedFall = false;
  topSpeed = speed;
  snack = null;
  skierMeals = mammothMeals = 0;
  herd = [];
  nextMammoth = 790;
}

// Use the play clock so pausing also freezes the entrance. The closing
// speed eases to zero relative to the live pursuit position.
function sprintRemaining() {
  return Math.max(0, 1 - (rideTime - sprintStart) / 0.8) ** 2;
}

function updateChase(dt, inTrees = false) {
  // Track a hard traverse more closely on the final approach.
  const tracking = 2 + 4 * ease((220 - gap) / 140);
  babyX += (x - babyX) * Math.min(1, dt * tracking);
  const rate = (r.icon === '🟢' ? 0.69 : 0.75) + 0.055 * gap / 540;
  // Hold her entry pace while the rider slows in the trees. The chase
  // can also start off trail, before she has a previous pace to keep.
  if (!inTrees || trailPursuit === null) trailPursuit = r.max * rate * routeSample(world, 'pursuit');
  const pursuit = inv > 0 ? r.max * rate : trailPursuit;
  const floor = protectedFall && inv > 0 ? rescueGap : 0;
  gap = clamp(gap + (speed - pursuit) * dt / speedScale, floor, 540);
  if (sprintRemaining() || (protectedFall && inv > 0)) return false;
  const attempt = grabAttempt({ type: 'rider' });
  if (attempt) {
    // Don't overwrite a follower mid-grab, or catch Adam ahead of a
    // follower already within reach. A missed swipe still costs no bonus.
    if (snack && isFollower(snack.target) && snack.age < nextGrabAt) return false;
    const first = biteArt.girl && guestAttempt(followers);
    if (first) {
      if (!snack?.grip || snack.age >= nextGrabAt) snack = first;
      return false;
    }
    caught = true;
    if (biteArt.girl || artwork.has('catch')) {
      snack = attempt;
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
  dropBeers();
  grinding = null;
  grindExitUntil = 0;
  grindTrick = false;
  // Capture the visible stance before the stop resets steering.
  crashStyle = Math.abs(edge) < neutralEdge ? 'straight' : edge < 0 ? 'frontside' : 'backside';
  // One isolated fall gets room to stand back up. Never increase the
  // current lead, and don't shield a string of crashes.
  protectedFall = respite <= 0;
  // At 160 the rider is just beyond even the nearer hand at full lean.
  rescueGap = chase ? Math.min(160, gap) : 160;
  respite = 6;
  inv = recoveryTime;
  air = az = spin = goal = grab = points = flip = flipGoal = speed = vx = edge = 0;
  clear();
  msg('YARD SALE!');
}

function guestAttempt(group) {
  for (const o of group) {
    if (o.hit && (o.type === 'mammoth' || rideTime - o.hit.time < skierFallTime)) continue;
    if (o.eaten || (o.type !== 'mammoth' && !isGuest(o)) || world - o.z < 16) continue;
    const attempt = grabAttempt(o);
    if (attempt) return attempt;
  }
  return null;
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
        else {
          skierMeals++;
          if (isFollower(target)) followers = followers.filter(o => o !== target);
        }
      } else snack = null;
    }
    if (snack?.age >= mealDuration) snack = null;
  }
  // Leave a clear lane for the whole swaying mammoth beside park features.
  const mammothInterval = 2 * crossingInterval;
  while (nextMammoth < world + H - P + 180) {
    const z = nextMammoth;
    nextMammoth += mammothInterval;
    if (atStation(z) || z > r.finishZ - 180) continue;
    const side = Math.round((z - 790) / mammothInterval) % 2 ? -1 : 1;
    for (const offset of [218, -218, 370, -370]) {
      const bank = Math.sign(offset) * side;
      const mx = center(z) + side * offset;
      if (objects.some((o) => nearParkOrObject(o, z, mx, 115, 140))) continue;
      herd.push({ x: mx, z, bank, type: 'mammoth' });
      break;
    }
  }
  while (herd.length && herd[0].z < world - P - 50) herd.shift();
  if (!chase || sprintRemaining() > 0 || !biteArt.girl || (snack && snack.age < nextGrabAt)) return;
  const attempt = guestAttempt(followers) || guestAttempt(herd) || guestAttempt(objects);
  if (attempt) snack = attempt;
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

function drawMammoth(o) {
  if (o.hit) {
    g.translate(o.hit.offset, -39 - o.hit.jump);
    drawExplosion(rideTime - o.hit.time);
    return;
  }
  const { image, jump, x: mx } = mammothPose(o);
  if (!image) return;
  const offset = mx - sx(o.x);
  oval(offset, 0, 32 - jump * 0.6, 7, '#7398b655');
  g.translate(offset, -jump);
  g.scale(-o.bank, 1);
  g.drawImage(image, ...contactRects.mammoth);
}

// The painted jets meet at (270,225). Split them at the corners of the
// mouth so the teeth stay visible as the head recoils.
function drawSpray(t) {
  if (!biteArt.spray || t < 0 || t >= 0.28) return;
  const progress = reducedFX.matches ? 1 : 1 - (1 - Math.min(t / 0.16, 1)) ** 3;
  const span = 42 + 162 * progress;
  const height = span * 0.92;
  const top = -4 - height * 225 / 360;
  g.save();
  g.globalAlpha *= clamp((0.28 - t) / 0.12, 0, 1);
  g.drawImage(biteArt.spray, 0, 0, 270, 360, -15 - span, top, span, height);
  g.drawImage(biteArt.spray, 270, 0, 270, 360, 15, top, span, height);
  g.restore();
}

// Both planes share the actor's zoom. Detached drops follow gravity
// independently of the recoil, passing behind the hands on the near plane.
function drawBloodDrops(t, near) {
  if (reducedFX.matches || t >= mealDuration - snapAt) return;
  g.save();
  g.globalAlpha *= clamp((mealDuration - snapAt - t) / 0.16, 0, 1);
  for (let i = 0; i < (near ? 14 : 18); i++) {
    const side = i % 2 ? 1 : -1;
    const vx = side * ((near ? 150 : 305) + (i * 113) % 290);
    const vy = (near ? 115 : -45) - (i * 157) % (near ? 240 : 330);
    const radius = (near ? 3 : 1.5) + i % 3;
    g.save();
    g.translate(side * 16 + vx * t, -37 + vy * t + 385 * t * t);
    g.rotate(Math.atan2(vy + 770 * t, vx));
    oval(0, 0, radius * 1.85, radius, near ? '#d20a1d' : '#880722');
    g.restore();
  }
  g.restore();
}

function drawImpact(px, py, t, label) {
  if (t < 0 || t > 0.6) return;
  g.save();
  g.globalAlpha = clamp((0.6 - t) / 0.19, 0, 1);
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
