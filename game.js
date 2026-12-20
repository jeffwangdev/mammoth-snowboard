'use strict';
const $ = (id) => document.getElementById(id),
  c = $('canvas'),
  g = c.getContext('2d'),
  hudWidth = 600,
  worldZoom = 0.85,
  W = Math.round(hudWidth / worldZoom),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  rnd = (a, b) => a + Math.random() * (b - a);
// Expand the visible world in both axes. Physics and sprite sizes stay in
// world pixels, while the route overlay retains its original display size.
c.width = W;
let H = c.height,
  P = H / 2 + 26,
  snowTint;
function fitCamera() {
  if (!c.clientWidth || !c.clientHeight) return;
  const viewHeight = clamp(hudWidth * c.clientHeight / c.clientWidth, 760, 1200);
  const height = Math.round(viewHeight / worldZoom);
  if (H === height) return;
  c.height = H = height;
  P = H / 2 + 26;
  snowTint = null;
  if (state === 'pause') draw();
}
new ResizeObserver(fitCamera).observe(c);

let flip = 0,
  flipGoal = 0;
let chase = false,
  gap = 0,
  babyX = 0,
  caught = false,
  rings = 0,
  grabStyle = 0,
  spinCount = 0;
let records = {};
try {
  records = JSON.parse(localStorage.getItem('mammoth-v08-records') || '{}');
} catch {}
let r = selected,
  state = 'menu',
  x,
  vx,
  input,
  edge,
  speed,
  world,
  d,
  score,
  air,
  az,
  spin,
  goal,
  grab,
  grabUsed,
  points,
  landings,
  crashes,
  inv,
  next,
  objects,
  tracks,
  snow,
  toast,
  tt,
  last = 0,
  steer = null;
const gestures = new Map(),
  steeringKeys = new Set(),
  pauseDialog = $('runPause');
let pauseReason = '';
function setText(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}
// Arcade terrain park. Each feature has a clear bypass and a distinct silhouette.
const parkJumps = {
  small: { label: 'SMALL JUMP', half: 42, depth: 23, launch: 368, color: '#16826f' },
  medium: { label: 'MEDIUM JUMP', half: 55, depth: 30, launch: 438, color: '#186897' },
  large: { label: 'BIG JUMP', half: 72, depth: 44, launch: 538, color: '#bf501c' },
};
const parkRails = {
  box: { label: 'FUN BOX', deck: 23, half: 33, length: 130, lift: 8, points: 250, color: '#167a73' },
  rail: { label: 'GRIND RAIL', deck: 6, half: 24, length: 170, lift: 15, points: 450, color: '#923571' },
};
const parkLine = ['small', 'rail', 'medium', 'box', 'large'];
const offTrailWidth = 155, offTrailPace = 0.27;
// Raise launch speeds by 25% and gravity by its square to keep peak heights.
const gravity = 580, airScale = 0.72, ringRadius = 48, airSafeWidth = 0.65;
const grindTrickBonus = 150, grindHopGrace = 0.24, minBonusGrind = 0.25;
let parkSlot, grinding, grindExitUntil, grindTrick;

function parkRing(z, ramp) {
  // Center the ring near the top of this ramp's arc rather than using a
  // fixed height. Use this section's cruising pace to place it downhill.
  const apexTime = ramp.launch / gravity;
  const startPace = routeSample(z, 'pace');
  const midPace = routeSample(z + r.max * startPace * apexTime / 2, 'pace');
  return {
    z: z + r.max * (startPace + midPace) / 2 * apexTime,
    height: 1 + ramp.launch * apexTime / 2,
  };
}
function parkJumpLane(z, ringZ, wantedX) {
  // Keep a straight flight through the hoop clear of both trail edges.
  const finish = ringZ + r.max * 0.43;
  const samples = Math.ceil((finish - z) / 45);
  const bypass = width(z) / 2 - 192;
  let left = center(z) - bypass, right = center(z) + bypass;
  for (let i = 0; i <= samples; i++) {
    const at = z + (finish - z) * i / samples;
    const half = width(at) * airSafeWidth / 2 - 18;
    left = Math.max(left, center(at) - half);
    right = Math.min(right, center(at) + half);
  }
  return left <= right ? clamp(wantedX, left, right) : null;
}
function center(z) {
  return routeSample(z, 'offset');
}
function width(z) {
  return (r.width + 690) * 1.242 * (0.9 + 0.1 * Math.cos(z / 550));
}
function sx(v) {
  return v - x + W / 2;
}
function recordKey() {
  return r.station && d > r.station && !stoppedAtLodge ? r.lift + ' / Base' : r.lift;
}
let stoppedAtLodge = false;
function best() {
  return records[recordKey()]?.score || 0;
}
function menu() {
  state = 'menu';
  if (pauseDialog.open) pauseDialog.close();
  document.body.classList.remove('playing');
  $('menu').hidden = false;
  $('play').hidden = $('results').hidden = true;
  showLifts();
}
function clear() {
  input = 0;
  steer = null;
  gestures.clear();
  steeringKeys.clear();
}
function msg(s) {
  toast = s;
  tt = 1.5;
}
function start(t) {
  rideTime = catchTime = 0;
  stompTime = -Infinity;
  r = t;
  stoppedAtLodge = false;
  state = 'play';
  if (pauseDialog.open) pauseDialog.close();
  window.scrollTo(0, 0);
  x = center(0);
  vx =
    edge =
    world =
    d =
    score =
    air =
    az =
    spin =
    goal =
    grab =
    points =
    landings =
    crashes =
    inv =
    flip =
    flipGoal =
      0;
  grabUsed = false;
  speed = r.max * 0.85;
  resetChase();
  chase = false;
  gap = 0;
  babyX = x;
  caught = false;
  rings = 0;
  grabStyle = 0;
  spinCount = tapCount = 0;
  nextCrossing = 1400;
  nextLandmark = 180;
  next = 400;
  parkSlot = 0;
  grinding = null;
  grindExitUntil = 0;
  grindTrick = false;
  objects = [];
  tracks = [];
  droppedBeers = [];
  followers = [];
  riderLine = [];
  snow = [];
  clear();
  $('menu').hidden = true;
  $('results').hidden = true;
  $('play').hidden = false;
  document.body.classList.add('playing');
  fitCamera();
  c.focus({ preventScroll: true });
  $('routeHint').textContent = '';
  $('pursuit').hidden = true;
  msg(r.name);
  populate();
}
function add(z, x, type, detail = {}) {
  const object = { z, x, type, used: false, ...detail };
  objects.push(object);
  return object;
}
function populate() {
  // Generate complete feature lanes ahead of the visible slope and lift crossings.
  while (next < world + crossingLookahead() + 200) {
    if (next > r.finishZ - 205) break;
    if (atStation(next)) {
      next += 160;
      continue;
    }
    const cc = center(next),
      ww = width(next) / 2,
      k = Math.random();
    const featureSlot = parkSlot % 2 === 0;
    if (featureSlot) {
      const index = parkSlot / 2;
      const kind = parkLine[index % parkLine.length];
      const ramp = parkJumps[kind];
      const rail = parkRails[kind];
      const ring = ramp ? parkRing(next, ramp) : null;
      const end = ring ? ring.z : next + rail.length;
      // Leave the McCoy fork and the finish clear, even when the launch itself is outside them.
      // Keep the same park spacing, giving the shorter jumps more room after landing.
      const runout = ramp ? next + 2 * ramp.launch / gravity * r.max * 1.375 : end + r.max;
      if (atStation(next, runout) || runout > r.finishZ - 140) {
        next += 190;
        continue;
      }
      // Start with an easy center jump; alternate short moves left and right thereafter.
      const lane = index === 0 ? 0 : (index % 2 ? 1 : -1) * (kind === 'large' ? 115 : 85);
      const xx = ring ? parkJumpLane(next, end, cc + lane) : cc + lane;
      if (xx === null) {
        next += 190;
        continue;
      }
      // A bend may put the approach behind a hazard in the same lane.
      if (objects.some(o => (o.type === 'tree' || o.type === 'rock' || isGuest(o)) &&
        next - o.z < 120 && Math.abs(o.x - xx) < 125)) {
        next += 50;
        continue;
      }
      if (ramp) {
        add(next, xx, 'ramp', { kind });
        add(end, xx, 'ring', { height: ring.height, rampZ: next });
        next = runout + 120;
      } else {
        add(next, xx, 'grind', { kind });
        next = end + 100;
      }
    } else {
      const type = k < 0.40 ? 'skier' : (k < 0.70 && r.name !== 'Holiday') ? 'rock' : 'tree';
      const side = k < 0.2 || (k >= 0.4 && k < 0.7) ? -1 : 1;
      add(next, cc + side * rnd(ww * 0.30, ww * 0.68), type);
      // Keep the existing extra skiers. Fill the other opposite lanes
      // without moving park slots or putting anyone on the centerline.
      const guest = ['skier', 'hotdog', 'cheer'][Math.floor(parkSlot / 2) % 3];
      const offset = guest === 'skier' ? rnd(ww * 0.34, ww * 0.62) : 134 + k * 64;
      const ready = guest === 'hotdog' ? alpine.has('hotdog4')
        : guest === 'skier' || (alpine.has('cheer2') && alpine.has('follow3'));
      add(next, cc - side * offset, ready ? guest : 'skier');
      next += r.gap * rnd(0.22, 0.30);
    }
    parkSlot++;
  }
  placeLandmarks();
}
function jump(profile) {
  if (state !== 'play' || air > 0 || inv > 0.35) return;
  const ride = grinding;
  const railHop = !profile && (ride || rideTime < grindExitUntil);
  const exit = ride ? scoreGrind(ride) : null;
  grindTrick = !!railHop && (!exit || exit.progress >= minBonusGrind);
  grinding = null;
  grindExitUntil = 0;
  air = 1 + (ride ? parkRails[ride.kind].lift / airScale : 0);
  stompTime = -Infinity;
  az = profile?.launch ?? (railHop ? 338 : 313);
  launchSpeed = az;
  spin = goal = grab = points = flip = flipGoal = 0;
  grabUsed = false;
  spinCount = tapCount = 0;
  for (const [id, p] of gestures) {
    p.air = true;
    // A finger still holding a carve can keep steering over a ramp.
    p.takeoffInput = id === steer ? input : 0;
    p.tx = p.lx;
    p.ty = p.ly;
    p.used = false;
  }
  vx = input = 0;
  steer = null;
  msg(profile?.label ?? (railHop
    ? (exit?.earned ? 'HOP OFF · GRIND +' + exit.earned : 'HOP OFF')
    : 'OLLIE'));
}

function scoreGrind(o) {
  const profile = parkRails[o.kind];
  const progress = clamp((world - o.z) / profile.length, 0, 1);
  const base = Math.floor(profile.points * progress);
  // Each stretch uses the multiplier in effect as the rider covers it.
  o.paidTenths += (base - o.basePoints) * scoreTenths();
  o.basePoints = base;
  const earned = Math.floor(o.paidTenths / 10);
  score += earned - o.earned;
  o.earned = earned;
  return { progress, earned };
}

function startGrind(o) {
  const profile = parkRails[o.kind];
  // Only the flared entrance can start a grind. The rest of the deck is solid.
  if (air || inv > 0 || grinding || Math.abs(x - o.x) > profile.half + 14) return;
  o.used = true;
  grinding = o;
  o.earned = o.basePoints = o.paidTenths = 0;
  scoreGrind(o);
  grindExitUntil = 0;
  vx = edge = 0;
  msg(profile.label + ' · RIDING');
}
function trick(dx, dy) {
  if (state !== 'play' || air <= 0) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    let rem = (az + Math.sqrt(az * az + 2 * gravity * air)) / gravity;
    if (Math.abs(goal - spin) > 0.1 || rem < 0.24) return;
    stompTime = -Infinity;
    goal += Math.sign(dx) * Math.PI * 2;
    spinCount++;
    points += 350;
    msg(spinCount === 1 ? '360 SPIN' : spinCount === 2 ? 'DOUBLE 360' : 'TRIPLE 360');
  } else {
    let rem = (az + Math.sqrt(az * az + 2 * gravity * air)) / gravity;
    if (Math.abs(flipGoal - flip) > 0.1 || rem < 0.3) return;
    stompTime = -Infinity;
    flipGoal += Math.sign(dy) * Math.PI * 2;
    points += 500;
    msg(dy < 0 ? 'BACKFLIP' : 'FRONTFLIP');
  }
}
function finish(complete) {
  if (!['play', 'pause', 'catch'].includes(state)) return;
  const old = best(),
    key = recordKey();
  records[key] = {
    score: Math.max(old, Math.floor(score)),
    distance: Math.max(records[key]?.distance || 0, Math.floor(d)),
  };
  try {
    localStorage.setItem('mammoth-v08-records', JSON.stringify(records));
  } catch {}
  state = 'done';
  if (pauseDialog.open) pauseDialog.close();
  clear();
  document.body.classList.remove('playing');
  $('play').hidden = true;
  $('results').hidden = false;
  const run = snapshotRun(complete);
  showRecap(run, old);
  leaderboard.save(key, run);
}
// Ground footprints for scenery and a fallback when pixels are unavailable.
const hazardSize = {
  tree: [33, 13],
  rock: [24, 12],
  skier: [17, 14],
  hotdog: [23, 14],
  cheer: [17, 15],
  mammoth: [40, 19],
  tower: [15, 10],
  sign: [47, 10],
  groomer: [44, 22],
};
// Share the exact display rectangles with obj(). The collision canvas
// covers x = -64..63 and y = -124..35, leaving the lift rollers overhead.
const contactRects = {
  sign: [-56, -112 * 0.89, 112, 112],
  tower: [-80, -157, 160, 160],
  skier: [-39, -53, 78, 78],
  hotdog: [-43, -69, 86, 86],
  cheer: [-43, -65, 86, 86],
  mammoth: [-50, -89, 100, 100],
};
const masks = new WeakMap();
const contactCanvas = document.createElement('canvas');
contactCanvas.width = 128;
contactCanvas.height = 160;
const contactContext = contactCanvas.getContext('2d', { willReadFrequently: true });

function spriteMask(image, rect, angle = 0, mirror = false) {
  // Round residual stance rotation to within half a pixel at the board.
  const rotation = Math.round(angle * 100);
  const key = mirror ? 'mirrored' : rotation;
  let cache = masks.get(image);
  if (!cache) {
    cache = new Map();
    masks.set(image, cache);
  }
  if (cache.has(key)) return cache.get(key);
  const ctx = contactContext;
  ctx.clearRect(0, 0, 128, 160);
  ctx.save();
  ctx.translate(64, 124);
  if (mirror) ctx.scale(-1, 1);
  ctx.rotate(rotation / 100);
  ctx.drawImage(image, ...rect);
  ctx.restore();
  let mask = null;
  try {
    const pixels = ctx.getImageData(0, 0, 128, 160).data;
    mask = new Uint8Array(128 * 160);
    for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3] >= 128;
  } catch (error) {
    // Some file:// previews disallow pixel reads. Keep ground collisions.
    if (error.name !== 'SecurityError') throw error;
  }
  cache.set(key, mask);
  return mask;
}

function overlapMasks(rider, obstacle, dx, dz) {
  const left = Math.max(0, dx), right = Math.min(128, 128 + dx);
  const bottom = Math.min(160, 160 + dz);
  const offset = dz * 128 + dx;
  for (let row = Math.max(0, dz); row < bottom; row++) {
    const end = row * 128 + right;
    for (let i = row * 128 + left; i < end; i++) {
      if (rider[i] && obstacle[i - offset]) return true;
    }
  }
  return false;
}

// Heights and half-widths of the upper surfaces in the drawn sprites.
// These stay narrower than the ground footprints (e.g. helmet vs ski poles).
const tapDepth = 28, tapAbove = 16, tapSide = 25;
const topSurfaces = {
  rock: [29, 15], sign: [79, 40], groomer: [76, 32], tower: [150, 21],
  tree: [0, 10], skier: [47, 9], hotdog: [62, 11], cheer: [62, 11], mammoth: [76, 31],
};

function treeHeight(o) {
  return 106 + 9 * Math.sin(o.z * 0.031);
}

function boardTapHeight(o) {
  if (!air || inv > 0 || o.used || o.eaten) return 0;
  const dz = o.z - world;
  // Allow either end of the board to brush the top across a physics step.
  if (dz < -24 || dz > 48 || Math.abs(o.x - x) > 90) return 0;
  const pose = o.type === 'mammoth' ? mammothPose(o) : null;
  const image = pose ? pose.image : obstacleArt(o);
  if (!image && o.type !== 'rock') return 0;
  let [height, half] = topSurfaces[o.type];
  let dx = o.x - x;
  if (pose) {
    dx = pose.x - W / 2;
    height += pose.jump;
  } else if (o.type === 'tree') height = treeHeight(o) * 0.8;
  else if (o.type === 'hotdog') {
    if (image === alpine.get('hotdog0')) dx += 13;
    if (image === alpine.get('hotdog1')) dx -= 13;
  } else if (o.type === 'skier') {
    if (image === alpine.get('skierL')) dx += 13;
    if (image === alpine.get('skierR')) dx -= 13;
  }
  const lift = air * airScale;
  // On the way up, include the board's next quarter-second of rise.
  // Stop at the apex and keep the same lateral, downhill and high-pass limits.
  const ahead = clamp(az / gravity, 0, 0.25);
  const rise = (az - gravity * ahead / 2) * ahead * airScale;
  if ((air < 20 && az <= 0) || Math.abs(dx) > half + tapSide) return 0;
  if (lift + rise < height - tapDepth || lift > height + tapAbove || dz > height - lift + 40) return 0;
  return height;
}

function checkHazard(o) {
  const height = boardTapHeight(o);
  if (height) hitObstacle(o, true, height);
  else if (touchesHazard(o)) hitObstacle(o);
}

function clearsBody(o) {
  // Leave the top of the tower to the board test. Otherwise its wider
  // base would crash the rider a frame before reaching the rollers.
  return o.type === 'tower' ? air * airScale >= topSurfaces.tower[0] - tapDepth : air >= 20;
}

function touchesHazard(o) {
  if (inv > 0 || o.used || o.eaten || clearsBody(o)) return false;
  // Only compare silhouettes in the same strip of snow. A distant pole
  // can pass in front of the rider well before he reaches its base.
  const dz = o.z - world;
  if (dz < -32 || dz > 48) return false;
  const pose = o.type === 'mammoth' ? mammothPose(o) : null;
  const dx = pose ? pose.x - W / 2 : o.x - x;
  if (Math.abs(dx) > 112) return false;
  const image = pose ? pose.image : obstacleArt(o);
  if (!image && o.type !== 'rock') return false;
  const rect = contactRects[o.type];
  if (rect && !air) {
    const rider = riderStance(edge);
    const body = rider.image && spriteMask(rider.image, riderRect, rider.angle);
    const hazard = spriteMask(image, rect, 0, pose && o.bank === 1);
    if (body && hazard)
      return overlapMasks(body, hazard, Math.round(dx), Math.round(dz - (pose?.jump || 0)));
  }
  return touchesFootprint(dx, dz, ...hazardSize[o.type]);
}

function touchesFootprint(offset, dz, halfWidth, halfDepth) {
  // The board projects farther across the slope and less downhill on edge.
  // Round the corners so glancing past an empty sprite corner stays safe.
  const turn = Math.abs(edge);
  const reach = dz >= 0 ? 26 - 11 * turn : 12 + 4 * turn;
  const dx = Math.max(0, Math.abs(offset) - halfWidth) / (18 + 23 * turn);
  const depth = Math.max(0, Math.abs(dz) - halfDepth) / reach;
  return dx * dx + depth * depth < 1;
}

function checkDeck(o, previousWorld, previousAir) {
  if (world < o.z || grinding || inv > 0) return;
  if (previousWorld < o.z) startGrind(o);
  if (o.used) return;
  const { length, lift, deck } = parkRails[o.kind];
  if (world > o.z + length + 16) return;
  // An ollie into the lip can tap the deck on the way up as well.
  const dx = o.x - x;
  const height = air * airScale;
  const rising = az > 0 && height <= lift + tapAbove;
  const descending = previousAir > air && previousAir * airScale >= lift - 3 && height <= lift + 10;
  if (air > 0 && (rising || descending) && Math.abs(dx) <= deck + tapSide) {
    hitObstacle(o, true);
  } else if (height <= lift && touchesFootprint(dx, o.z + length / 2 - world, deck + 4.5, length / 2)) {
    hitObstacle(o);
  }
}

function obstacleArt(o) {
  if (o.type === 'hotdog' || o.type === 'cheer') return guestArt(o);
  if (o.type === 'tree') return alpine.get('fir');
  if (o.type === 'skier') {
    if (o.hit) return o.hit.image;
    const lean = Math.sin(world / 200 + o.z);
    const pose = lean < -0.4 ? 'skierL' : lean > 0.4 ? 'skierR' : 'skier';
    return alpine.get(pose) || alpine.get('skier');
  }
  return alpine.get(o.type);
}
// A skier can drift after nearby landmarks have chosen their lanes.
// Leave room for the extended ski pole on the leaning poses.
function moveSkier(skier, dt) {
  const drift = skier.type === 'hotdog' ? Math.sin(rideTime * 4 + skier.z * 0.04) * 64
    : Math.sin(world / 200 + skier.z) * (skier.type === 'cheer' ? 14 : 25);
  const tx = skier.x + drift * dt;
  for (const o of objects) {
    if (o.type !== 'tower' && o.type !== 'sign') continue;
    const dz = o.z - skier.z;
    if (dz < -70 || dz > (o.type === 'tower' ? 170 : 100)) continue;
    const distance = Math.abs(tx - o.x);
    if (distance < (o.type === 'tower' ? 52 : 78) && distance < Math.abs(skier.x - o.x)) return;
  }
  skier.x = tx;
}

function update(dt) {
  rideTime += dt;
  respite = Math.max(0, respite - dt);
  inv = Math.max(0, inv - dt);
  tt = Math.max(0, tt - dt);
  let command = grinding || air > 0 || inv > recoveryTime - stopTime ? 0 : input;
  edge += (command - edge) * (1 - Math.exp(-dt * (command === 0 ? 11 : 8)));
  // Ease into a cross-slope carve in the last quarter of a ground swipe.
  // Base its lateral speed on the slope so braking doesn't cancel the turn.
  const turn = Math.abs(edge);
  const carve = air || grinding ? 0 : ease((turn - 0.75) / 0.25);
  const cruise = r.max * routeSample(world, 'pace');
  const lateral = Math.min(400, 140 + speed * 0.58);
  // Limit the glide in both directions until the get-up animation finishes.
  const mobility = inv > 0 && !air ? 0.7 : 1;
  const across = (lateral + (Math.min(550, cruise * 0.9) - lateral) * carve) * mobility;
  if (grinding) {
    x += (grinding.x - x) * Math.min(1, dt * 18);
    vx = 0;
  } else if (air) {
    x += heldAirInput() * airSteerSpeed * dt;
  } else {
    vx += (edge * across - vx) * (1 - Math.exp(-dt * (command === 0 ? 14 : 8)));
    x += vx * dt;
  }
  let cc = center(world),
    ww = width(world) / 2;
  if (!air) {
    // A bend can move the far edge past the rider during a jump. Restore
    // the ground bounds on landing without snapping the camera sideways.
    const bounded = clamp(x, cc - ww - offTrailWidth, cc + ww + offTrailWidth);
    const maxCorrection = (r.max + 550) * dt;
    x += clamp(bounded - x, -maxCorrection, maxCorrection);
  }
  const off = Math.abs(x - cc) > ww;
  const slowed = off && air < 10;
  const wanted = cruise * mobility * (1 - 0.35 * turn - 0.17 * carve) * (slowed ? offTrailPace : 1);
  if (inv <= recoveryTime - stopTime) {
    // Slow down quickly off the trail. Keep normal steering and recovery on re-entry.
    const braking = slowed ? 4.5 : 2.1;
    speed += (Math.max(45, wanted) - speed) * dt * (wanted < speed ? braking : inv > 0 ? 2.45 : 3.25);
  }
  topSpeed = Math.max(speed, topSpeed);
  const previousWorld = world, previousAir = air;
  world += speed * dt;
  if (grinding) {
    const { progress, earned } = scoreGrind(grinding);
    if (progress >= 1) {
      grinding = null;
      // Give touch players a brief window to pop after the end of the deck.
      grindExitUntil = rideTime + grindHopGrace;
      msg('CLEAN GRIND +' + earned);
    }
  }
  const before = d;
  d = world * r.metersPerPixel;
  if (!chase && d >= r.len * 0.45) {
    chase = true;
    sprintStart = rideTime;
    gap = 380;
    babyX = x;
    msg('DADDY! THE BABY IS COMING!');
  }
  updateFollowers(dt);
  if (chase && updateChase(dt, off)) return;
  updateMeals(dt);
  score += speed * dt * (off ? 0.012 : 0.035) * scoreMultiplier();
  if (r.station && before < r.station && d >= r.station && x < stationExit() && !air) {
    stoppedAtLodge = true;
    d = r.station;
    finish(true);
    return;
  }
  const currentLeg = legName(d);
  if (legName(before) !== currentLeg) msg(currentLeg + ' → ' + r.base);
  if (air > 0) {
    air += (az - gravity * dt / 2) * dt;
    az -= gravity * dt;
    let diff = goal - spin;
    spin += Math.sign(diff) * Math.min(Math.abs(diff), dt * 11.5);
    grab = Math.max(0, grab - dt);
    let fd = flipGoal - flip;
    flip += Math.sign(fd) * Math.min(Math.abs(fd), dt * 9.5);
    if (air <= 0) {
      air = 0;
      if (Math.abs(goal - spin) > 0.38 || Math.abs(flipGoal - flip) > 0.38) crash();
      else if (points) {
        const p = Math.floor(points * (points > 350 ? 1.25 : 1));
        const combo = grindTrick && (goal || flipGoal) ? grindTrickBonus : 0;
        const payout = Math.floor((p + combo) * scoreTenths() / 10);
        score += payout;
        landings++;
        msg((combo ? 'GRIND COMBO +' : 'CLEAN LANDING +') + payout);
      }
      grindTrick = false;
      spin = goal = points = grab = flip = flipGoal = 0;
      // Continue the active finger's carve without waiting for another move.
      // The touch keeps its air flag so release cannot trigger a second jump.
      const hold = heldAirSteering();
      steer = hold?.id ?? gestures.keys().next().value ?? null;
      input = hold?.amount ?? (steer === null ? keyboardEdge() : 0);
      if (hold) vx = input * airSteerSpeed;
    }
  }
  populate();
  placeTowers();
  for (let o of objects) {
    if (o.eaten) continue;
    if (isGuest(o)) {
      if (o.hit) slideSkier(o);
      else moveSkier(o, dt);
    }
    if (o.used) continue;
    if (o.type === 'grind') {
      checkDeck(o, previousWorld, previousAir);
    } else if (o.type === 'ramp') {
      if (o.z <= previousWorld || o.z > world) continue;
      o.used = true;
      const profile = parkJumps[o.kind] || parkJumps.medium;
      if (Math.abs(o.x - x) <= profile.half && !grinding) jump(profile);
    } else if (o.type === 'ring') {
      if (Math.abs(o.z - world) >= Math.max(14, speed * dt + 5) || Math.abs(o.x - x) > ringRadius + 7) continue;
      const height = o.height || 80;
      // Use the same airborne projection and radius as the visible ring,
      // with a few pixels of forgiveness for discrete animation steps.
      if (air > 0 && Math.abs(air - height) * airScale <= ringRadius + 6) {
        o.used = true;
        rings++;
        points += 500;
        msg('RING +500 ON LANDING');
      }
    } else checkHazard(o);
  }
  for (const o of herd) checkHazard(o);
  objects = objects.filter(o => !isFollower(o) && o.z - world > -P - 110);
  if (droppedBeers.length) {
    for (const can of droppedBeers) tumbleBeer(can);
    droppedBeers = droppedBeers.filter(can => can.z - world > -P - 110);
  }
  if (!air && !grinding) {
    tracks.push({ x, z: world });
    if (tracks.length > 220) tracks.shift();
    if (Math.abs(edge) > 0.12 || off)
      for (let i = 0; i < 3; i++)
        snow.push({ x: x - edge * 15, y: P, vx: -edge * rnd(45, 170), vy: -speed * 0.45, life: 0.45 });
  }
  for (let p of snow) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  snow = snow.filter((p) => p.life > 0);
  if (d >= r.len) finish(true);
}
function refreshRunHud() {
  setText('score', 'SCORE ' + Math.floor(score).toLocaleString());
  setText('speed', riderMph(speed) + ' MPH');
  setText('distance', Math.floor(Math.max(0, r.len - d)).toLocaleString() + ' M LEFT');
  setText('best', 'BEST ' + Math.max(best(), Math.floor(score)).toLocaleString());
  setText('routeHint', routeHint());
  const approaching = objects.find(o => !o.used && o.z > world && o.z < world + 320 &&
    (o.type === 'ramp' || o.type === 'grind'));
  const parkHint = approaching
    ? (parkJumps[approaching.kind] || parkRails[approaching.kind] || parkJumps.medium).label + ' AHEAD'
    : legName(d);
  const bank = width(world) / 2 - Math.abs(x - center(world));
  setText('notice', bank < 0 ? 'OFF TRAIL · CARVE IN'
    : tt > 0 ? toast : bank < 70 ? 'TRAIL EDGE · CARVE IN' : parkHint);
  const threat = $('pursuit');
  if (chase) {
    threat.hidden = false;
    const urgent = gap < 220;
    threat.classList.toggle('urgent', urgent);
    setText('pursuitText', (urgent ? 'CLOSE CALL · ' : 'BABYZILLA · ') + Math.round(gap * 0.14) + ' m back');
  }
  setText('padLabel', grinding ? 'Tap to hop off · +' + grinding.earned : air
    ? 'Hold to steer · Flick to spin · ↕ Flip'
    : Math.abs(input) < 0.05
      ? 'Drag to carve · Tap or ↑ to ollie'
      : (input < 0 ? '◀ Left ' : 'Right ▶ ') + Math.round(Math.abs(input) * 100) + '%');
  const rail = $('edgeRail');
  const indicator = String(Math.round((air ? heldAirInput() : grinding ? 0 : input) * 100));
  if (rail.dataset.edge !== indicator) {
    rail.dataset.edge = indicator;
    rail.style.setProperty('--throttle', (50 + 0.43 * Number(indicator)) + '%');
  }
}
function poly(p, col) {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = col;
  g.fill();
}
function oval(x, y, a, b, col) {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
  g.fill();
}
function line(x, y, X, Y, col, w) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(X, Y);
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.stroke();
}
function box(x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
}
function obj(o) {
  const y = o.z - world + P,
    x = sx(o.x);
  if (o === snack?.target || o.eaten || x < -120 || x > W + 120 || y < -210 || y > H + 145 || (o.used && o.type === 'ring')) return;
  const phase = o.z * 0.031;
  const wind = Math.sin(rideTime * 2.4 + phase * 0.08) + 0.4 * Math.sin(rideTime * 5 + phase);
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  switch (o.type) {
    case 'beer':
      drawBeer(o);
      break;
    case 'ring': {
      g.translate(0, -(o.height || 80) * airScale);
      for (const [color, weight] of [
        ['#b76c22', 11],
        ['#ffc43c', 8],
        ['#ffefa0', 3],
      ]) {
        g.beginPath();
        g.arc(0, 0, ringRadius, 0, Math.PI * 2);
        g.strokeStyle = color;
        g.lineWidth = weight;
        g.stroke();
      }
      g.rotate(rideTime * 3 + phase);
      for (const side of [-1, 1]) {
        g.beginPath();
        g.arc(0, 0, ringRadius, -0.45, 0.04);
        g.lineWidth = 5;
        g.strokeStyle = '#fff';
        g.stroke();
        poly(
          [
            [48, -11],
            [51, -3],
            [58, 0],
            [51, 3],
            [48, 11],
            [45, 3],
            [38, 0],
            [45, -3],
          ],
          '#fff',
        );
        g.rotate(Math.PI);
      }
      break;
    }
    case 'mammoth':
      drawMammoth(o);
      break;
    case 'sign':
    case 'tower':
    case 'hotdog':
    case 'cheer':
    case 'skier': {
      if (o.hit && isGuest(o)) {
        drawAngrySkier(o);
        break;
      }
      const image = obstacleArt(o);
      if (!image) break;
      if (o.type === 'tower') oval(5, 2, 23, 7, '#799aae99');
      else if (isGuest(o)) oval(4, 4, 19, 6, '#8fb5cc77');
      else oval(0, 0, 112 * 0.37, 8, '#7398b655');
      g.drawImage(image, ...contactRects[o.type]);
      break;
    }
    case 'groomer': {
      const image = obstacleArt(o);
      if (!image) break;
      const size = 100;
      oval(0, 0, size * 0.37, 8, '#7398b655');
      g.drawImage(image, -size / 2, -size * 0.89, size, size);
      break;
    }
    case 'tree': {
      oval(9, 4, 30, 8, '#87afc677');
      const fir = obstacleArt(o);
      const height = treeHeight(o);
      if (fir) {
        g.save();
        const age = o.hit ? rideTime - o.hit.time : Infinity;
        const shake = age < 1 && !reducedFX.matches
          ? o.hit.side * 0.38 * Math.sin(age * 30) * (1 - age) ** 2 : 0;
        g.rotate(wind * 0.035 + shake);
        g.drawImage(fir, -height / 2, -height * 0.9, height, height);
        g.restore();
        if (age < 1.65) drawFallingSnow(age, height);
      }
      // Powder shaken loose at the branch tips.
      for (let k = 0; k < 4; k++) {
        const t = (rideTime * 0.87 + Math.abs(phase) + k * 0.25) % 1;
        g.globalAlpha = 1 - t;
        oval((k % 2 ? 22 : -22) + wind * t * 9, -60 + t * t * 56, 2.8, 2.4, 'white');
      }
      break;
    }
    case 'rock':
      oval(6, 4, 24, 7, '#94b6cd');
      poly(
        [
          [-25, 0],
          [-17, -20],
          [3, -28],
          [18, -18],
          [25, 0],
          [5, 5],
        ],
        '#46596c',
      );
      poly(
        [
          [-25, 0],
          [-17, -20],
          [3, -28],
          [-3, -5],
        ],
        '#8599a8',
      );
      poly(
        [
          [-20, -12],
          [-15, -24],
          [3, -29],
          [17, -19],
          [20, -10],
          [5, -15],
          [-5, -10],
          [-11, -14],
        ],
        '#c4def0',
      );
      poly(
        [
          [-18, -16],
          [-13, -24],
          [3, -29],
          [15, -20],
          [5, -21],
          [-6, -15],
        ],
        'white',
      );
      break;
    case 'ramp': {
      const { half, depth, color } = parkJumps[o.kind] || parkJumps.medium;
      const lip = half * 0.92;
      oval(4, 12, half + 4, 13, '#92b7d4');
      poly([[-half, -depth], [half, -depth], [lip, 18], [-lip, 18]], '#a2cde5');
      poly([[-half, -depth], [half, -depth], [lip, 0], [-lip, 0]], '#faffff');
      line(-lip, 0, lip, 0, color, 5);
      for (let i = 0; i < 2; i++) {
        const ty = -depth + 6 + 14 * i;
        const paint = o.used ? '#76aac6' : color;
        line(-15, ty, 0, ty + 8, paint, 4);
        line(0, ty + 8, 15, ty, paint, 4);
      }
      break;
    }
    case 'grind': {
      const { half, length, lift, color, deck } = parkRails[o.kind];
      poly([[-half - 5, -27], [half + 5, -27], [deck, -lift + 4], [-deck, -lift + 4]], '#b2d9e9');
      line(-deck - 2, -lift, -deck - 2, length - lift, '#30485e', 5);
      line(deck + 2, -lift, deck + 2, length - lift, '#30485e', 5);
      for (let z = 12; z < length; z += 31) line(-deck, z - lift + 5, deck, z - lift + 5, '#30485e', 4);
      box(-deck, -lift, deck * 2, length, color);
      line(-deck + 3, -lift, -deck + 3, length - lift, '#e1f7ff', 2);
      line(deck - 2, -lift, deck - 2, length - lift, '#ffffff90', 2);
      line(-half, -28, half, -28, color, 3);
      break;
    }
  }
  g.restore();
}
// Cable and both roller assemblies share one world-space line. Only
// the mast and padded base belong to the collision list.
const cableSlope = -0.282,
  towerHeight = 137,
  crossingInterval = 1200;
let nextCrossing;
function nearParkOrObject(o, z, tx, depth, lateral) {
  const extra = o.type === 'grind' ? parkRails[o.kind].length : 0;
  return z > o.z - depth && z < o.z + extra + depth && Math.abs(o.x - tx) < lateral;
}
function towerPosition(z, side) {
  // Keep a wide central lane, including through ramp/ring pairs.
  for (const fraction of [0.36, 0.43, 0.49, 0.3]) {
    const dx = side * width(z) * fraction;
    const base = z + cableSlope * dx;
    const tx = center(z) + dx;
    if (objects.some((o) => nearParkOrObject(o, base, tx, 170, 95))) continue;
    return { type: 'tower', x: tx, z: base, used: false };
  }
}
function crossingLookahead() {
  // Account for the earlier crossing site and the height above the snow.
  return Math.max(930, H - P + 450);
}
function placeTowers() {
  while (nextCrossing < world + crossingLookahead()) {
    const slot = nextCrossing;
    nextCrossing += crossingInterval;
    // Try an earlier crossing if an obstacle occupies the first site.
    for (const z of [slot - 100, slot - 245]) {
      if (atStation(z) || z > r.finishZ - 380) continue;
      const left = towerPosition(z, -1),
        right = towerPosition(z, 1);
      if (!left || !right) continue;
      left.crossing = z;
      objects.push(left, right);
      break;
    }
  }
}

function crossingLayer(z) {
  // A cabin and its cable pass over each actor until their feet clear the
  // span in their own lane. Air tricks change height, not ground depth.
  const mid = center(z);
  const ground = (lane) => z + cableSlope * (lane - mid);
  if (ground(x) >= world + crashSlide()) return 'front';
  if (chase && ground(babyX) >= world + babyFeetY() - P) return 'middle';
  return 'back';
}

function drawCrossings(layer) {
  const cabin = alpine.get('cabin');
  for (const tower of objects) {
    if (!tower.crossing) continue;
    const z = tower.crossing;
    const mid = sx(center(z));
    const cableY = (px) => z - world + P - towerHeight + cableSlope * (px - mid);
    if (crossingLayer(z) !== layer) continue;
    if (cableY(0) < -90 || cableY(W) > H) continue;
    line(0, cableY(0), W, cableY(W), '#162634', 4);
    line(0, cableY(0) - 1, W, cableY(W) - 1, '#8796a6', 1);
    if (!cabin) continue;
    // Repeat beyond both edges so the cars never reverse or pop in.
    const interval = 390;
    const first = (mid + rideTime * 88 + z) % interval;
    for (let px = first - interval; px < W + 50; px += interval) {
      if (px >= -50) g.drawImage(cabin, px - 50, cableY(px) - 16, 100, 100);
    }
  }
}

const forestSprites = ['pine', 'spruce', 'twins', 'fir'];
function drawForest() {
  // Stable world rows, with independent spacing and scale on either bank.
  // The trail surface masks overhanging branches and keeps hazards readable.
  const first = Math.floor((world - P) / 44);
  for (let row = first; row <= first + Math.ceil((H + 165) / 44); row++) {
    const z = row * 44,
      y = z - world + P;
    const mid = sx(center(z)),
      half = width(z) / 2;
    for (const side of [-1, 1]) {
      // A traverse can put the centerline a full screen off to the side.
      // Fill to the visible edge, skipping rows of trees outside the view.
      const bank = mid + side * (half + 18);
      const near = side === 1 ? -bank : bank - W;
      const startLayer = Math.max(0, Math.floor((near - 100) / 54));
      const endLayer = Math.ceil((near + W + 70) / 54);
      for (let layer = startLayer; layer < endLayer; layer++) {
        const hash = Math.imul(row + side * 199, 1597334677) ^ Math.imul(layer + 23, 3812015801);
        const seed = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
        const px = bank + side * (layer * 54 + ((seed >>> 12) & 31));
        if (px < -65 || px > W + 65) continue;
        const tree = alpine.get(forestSprites[(seed >>> 18) & 3]) || alpine.get('fir');
        const size = 82 + ((seed >>> 4) & 63);
        if (tree) g.drawImage(tree, px - size / 2, y - size * 0.93 + ((seed >>> 23) & 31), size, size);
      }
    }
  }
}

// Commit each landmark to one side when the surrounding run is generated.
// Moving skiers must not be able to swap a sign's lane during an approach.
let nextLandmark;
function placeLandmarks() {
  while (nextLandmark < world + H - P + 300) {
    const z = nextLandmark;
    nextLandmark += crossingInterval;
    if (atStation(z) || z > r.finishZ - 180) continue;
    const sign = (z - 180) % (2 * crossingInterval) === 0;
    const preferred = sign ? -1 : 1;
    // A pair of guests can fill both regular sites. Try a wider shoulder
    // before dropping the landmark, with the same clearance checks.
    for (const offset of [233, -233, 350, -350]) {
      const tx = center(z) + preferred * offset;
      if (objects.some((o) => nearParkOrObject(o, z, tx, 120, 96))) continue;
      add(z, tx, sign ? 'sign' : 'groomer');
      break;
    }
  }
}

function riderShadow() {
  oval(sx(x) + air * 0.18, P + crashSlide() + 7, 18 + air * 0.035, 10, '#8db3c688');
}

function adam() {
  const xx = sx(x);
  if (!air) riderShadow();
  if (!riderPose() && !drawRider(g, xx, riderY(), edge, rideTime)) {
    paintPose('ride', 0, xx, riderY(), 1);
  }
}
function baby() {
  const y = babyFeetY();
  if (!paintPose('run', 0, sx(babyX), y, 1.04) && alpine.has('baby')) {
    g.drawImage(alpine.get('baby'), sx(babyX) - 96, y - 162, 192, 192);
  }
}
function draw() {
  box(0, 0, W, H, '#b2cede');
  drawForest();
  let l = [],
    rr = [];
  for (let y = -20; y <= H + 20; y += 12) {
    let z = world + y - P,
      cc = sx(center(z)),
      w = width(z) / 2;
    l.push([cc - w, y]);
    rr.push([cc + w, y]);
  }
  if (!snowTint) {
    snowTint = g.createLinearGradient(0, 0, 0, H);
    snowTint.addColorStop(0, '#dbedf8');
    snowTint.addColorStop(0.48, '#f6fbff');
    snowTint.addColorStop(1, '#eaf6fd');
  }
  poly(l.concat(rr.slice().reverse()), snowTint);
  // Grooming seams show the direction of the slope even with both banks offscreen.
  g.beginPath();
  for (let lane = -3; lane <= 3; lane++) {
    const fraction = 0.5 + lane / 8;
    for (let i = 0; i < l.length; i++) {
      const px = l[i][0] + (rr[i][0] - l[i][0]) * fraction;
      if (i) g.lineTo(px, l[i][1]);
      else g.moveTo(px, l[i][1]);
    }
  }
  g.strokeStyle = '#dcecf680';
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  for (let i = Math.floor((world - P) / 85); i < Math.ceil((world + H - P) / 85); i++) {
    let z = i * 85,
      y = z - world + P,
      cc = center(z),
      ww = width(z) / 2;
    for (let k = 0; k < Math.ceil(ww / 22); k++) {
      let seed = Math.sin(i * 127.1 + k * 311.7) * 43758.5453,
        frac = seed - Math.floor(seed),
        xx = sx(cc + (frac * 2 - 1) * ww * 0.9);
      if (xx < 0 || xx > W) continue;
      g.moveTo(xx, y);
      g.lineTo(xx + 2, y + 8 + speed * 0.035);
    }
  }
  g.strokeStyle = '#b9d7e77a';
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.stroke();
  g.beginPath();
  for (const bank of [l, rr]) {
    g.moveTo(...bank[0]);
    for (let i = 1; i < bank.length; i++) g.lineTo(...bank[i]);
  }
  g.strokeStyle = '#a5c5d6';
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  for (const track of tracks) g.lineTo(sx(track.x), track.z - world + P);
  g.strokeStyle = '#a9cbdc88';
  g.stroke();
  drawFollowerTracks();
  drawStation();
  // During a tap the shadow belongs on the snow beneath the obstacle.
  if (air && state !== 'catch') riderShadow();
  const pursuing = chase && state !== 'catch';
  const feetY = pursuing ? babyFeetY() : Infinity;
  const sorted = objects.concat(herd, droppedBeers, followers).sort((a, b) => a.z - b.z);
  drawCrossings('back');
  // A struck obstacle stays behind the tumbling rider. Clear it visually
  // on jumps too, even while the board is still approaching its base.
  const riderZ = world + crashSlide();
  const behindRider = (o) => {
    if (o.type === 'grind' || o.z < riderZ) return true;
    if (!hazardSize[o.type]) return false;
    return o.used || (clearsBody(o) && o.z < riderZ + 45);
  };
  const babyZ = Math.min(riderZ, world + feetY - P);
  for (const o of sorted) if (pursuing ? o.z < babyZ : behindRider(o)) obj(o);
  if (pursuing) {
    drawPursuer();
    for (const o of sorted) if (o.z >= babyZ && behindRider(o)) obj(o);
  }
  if (chase) drawCrossings('middle');
  if (state !== 'catch') {
    adam();
    if (grinding) {
      const lift = parkRails[grinding.kind].lift;
      for (let i = 0; i < 4; i++) {
        const t = (rideTime * 8 + i / 4) % 1;
        oval(W / 2 + (i - 1.5) * t * 16, P - lift - t * 35, 2.5 - t, 2, i % 2 ? '#ffd470' : '#f19745');
      }
    }
  }
  for (const o of sorted) if (!behindRider(o)) obj(o);
  for (let p of snow) oval(sx(p.x), p.y, 3, 2, '#fff');
  drawCrossings('front');
  if (state === 'catch') {
    box(0, 0, W, H, '#16355455');
    drawPursuer();
    return;
  }
  g.save();
  g.scale(W / hudWidth, W / hudWidth);
  drawRouteMap();
  drawCollection();
  box(15, 12, 570, 5, '#a5c6d7');
  box(15, 12, 570 * clamp(d / r.len, 0, 1), 5, '#268c88');
  if (r.station) box(12 + (570 * r.station) / r.len, 8, 6, 13, '#d85d29');
  g.restore();
  let yy = r.finishZ - world + P;
  if (yy < H + 100) {
    let xx = sx(center(r.finishZ));
    const lodge = alpine.get('lodge');
    if (lodge && /Lodge|Mill/.test(r.base)) g.drawImage(lodge, xx - 85, yy + 4, 170, 170);
    const half = width(r.finishZ) / 2;
    line(xx - half, yy, xx + half, yy, '#173d50', 6);
    for (let i = -half; i < half; i += 16) box(xx + i, yy - 3, 8, 6, 'white');
    g.fillStyle = '#173d50';
    g.font = 'bold 20px system-ui';
    g.textAlign = 'center';
    g.fillText(
      r.base === 'Trail end' ? 'FINISH' : r.base.toUpperCase(),
      clamp(xx, 140, W - 140),
      yy - 14,
    );
  }
}
// Wait for release before committing a spin. A sideways drag held past
// this window steers every physics step, even without more pointer events.
const flickMs = 180, trickDistance = 26, dragDistance = 44, airSteerSpeed = 110;
const ollieDistance = 36;
function heldAirSteering() {
  const now = performance.now();
  for (const [id, p] of gestures) {
    if (p.used || now - p.time < flickMs) continue;
    const dx = p.lx - p.tx + p.takeoffInput * dragDistance;
    if (Math.abs(dx) > Math.max(6, Math.abs(p.ly - p.ty)))
      return { id, amount: clamp(dx / dragDistance, -1, 1) };
  }
  return null;
}

function heldAirInput() {
  return heldAirSteering()?.amount ?? 0;
}

function finishAirSwipe(p, e) {
  if (p.used || performance.now() - p.time >= flickMs) return;
  const dx = e.clientX - p.tx, dy = e.clientY - p.ty;
  if (Math.abs(dx) <= Math.abs(dy)) return;
  if (Math.abs(dx) > trickDistance) trick(dx, dy);
  else if (Math.abs(dx) > 6) x += dx * 0.65;
}

function bind(el) {
  el.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    gestures.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      tx: e.clientX,
      ty: e.clientY,
      air: air > 0,
      takeoffInput: 0,
      used: false,
      moved: false,
      time: performance.now(),
    });
    if (!air && steer === null) {
      steer = e.pointerId;
      input = 0;
    }
  });
  el.addEventListener('pointermove', (e) => {
    let p = gestures.get(e.pointerId);
    if (!p || state !== 'play') return;
    e.preventDefault();
    const dx = e.clientX - p.lx;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 7) p.moved = true;
    if (air) {
      const tx = e.clientX - p.tx,
        ty = e.clientY - p.ty;
      if (!p.used && Math.abs(ty) >= Math.abs(tx) && Math.hypot(tx, ty) > trickDistance) {
        trick(tx, ty);
        p.used = true;
      }
    } else {
      // Classify the entire swipe from its origin, even after a turn.
      const up = p.y - e.clientY;
      if (!p.air && up >= ollieDistance && up > Math.abs(e.clientX - p.x)) {
        jump();
        // Consume the launch stroke so continuing upward cannot also flip.
        p.used = true;
      } else if (steer === e.pointerId) input = clamp(input + dx / dragDistance, -1, 1);
    }
    p.lx = e.clientX;
    p.ly = e.clientY;
  });
  function release(e, normal) {
    let p = gestures.get(e.pointerId);
    if (!p) return;
    gestures.delete(e.pointerId);
    if (normal && air) finishAirSwipe(p, e);
    if (steer === e.pointerId) {
      steer = null;
      input = 0;
      if (!air) {
        // An already-held finger can steer again without lifting both thumbs.
        const nextGesture = Array.from(gestures).find(([, p]) => p.moved);
        if (nextGesture) steer = nextGesture[0];
        else input = keyboardEdge();
      }
    }
    if (normal && !p.moved && !p.air && performance.now() - p.time < 300) jump();
  }
  el.addEventListener('pointerup', (e) => release(e, true));
  el.addEventListener('pointercancel', (e) => release(e, false));
  el.addEventListener('lostpointercapture', (e) => release(e, false));
}
bind(c);
bind($('pad'));
function pauseRun(reason = 'manual') {
  if (state !== 'play' && state !== 'pause') return;
  state = 'pause';
  clear();
  pauseReason = reason;
  const ending = reason === 'finish';
  setText('pauseTitle', ending ? 'End this run?' : 'Run paused');
  setText('pauseNote', ending
    ? 'Your current score will be saved.'
    : reason === 'away' ? 'You switched away. Resume when ready.' : r.name + ' · ' + Math.floor(score).toLocaleString() + ' pts');
  setText('resumeRun', ending ? 'Keep riding' : 'Resume ride');
  $('finish').hidden = ending;
  $('confirmFinish').hidden = !ending;
  if (!pauseDialog.open) pauseDialog.showModal();
}
function resumeRun() {
  if (state !== 'pause') return;
  if (document.hidden) return;
  pauseReason = '';
  state = 'play';
  last = 0;
  if (pauseDialog.open) pauseDialog.close();
  c.focus({ preventScroll: true });
}
$('pause').onclick = () => state === 'pause' ? resumeRun() : pauseRun();
$('resumeRun').onclick = resumeRun;
$('finish').onclick = () => pauseRun('finish');
$('confirmFinish').onclick = () => {
  if (state === 'pause' && pauseReason === 'finish') finish(false);
};
pauseDialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  resumeRun();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseRunIfPlaying();
});
window.addEventListener('pagehide', pauseRunIfPlaying);
function pauseRunIfPlaying() {
  if (state === 'play') pauseRun('away');
}
$('retry').onclick = () => start(r);
$('back').onclick = menu;
window.addEventListener('blur', clear);
document.addEventListener(
  'dblclick',
  (e) => {
    if (state === 'play' || state === 'pause') e.preventDefault();
  },
  { passive: false },
);
window.addEventListener('keydown', (e) => {
  if (state !== 'play') return;
  if (['ArrowLeft', 'ArrowRight'].includes(e.key) || (e.key === ' ' && e.target !== $('pause'))) e.preventDefault();
  if (e.key === 'Escape') pauseRun();
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (air && !e.repeat) { trick(e.key === 'ArrowLeft' ? -100 : 100, 0); return; }
    if (!e.repeat) steeringKeys.add(e.key);
    if (steer === null) input = keyboardEdge();
  }
  if (e.key === ' ' && !e.repeat && e.target !== $('pause')) jump();
  if (!e.repeat && ['z', 'x'].includes(e.key.toLowerCase())) trick(0, e.key.toLowerCase() === 'z' ? -100 : 100);
});
window.addEventListener('keyup', (e) => {
  if (steeringKeys.delete(e.key) && steer === null) input = keyboardEdge();
});
function keyboardEdge() {
  const key = Array.from(steeringKeys).at(-1);
  return key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
}
menu();
function frame(now) {
  let dt = last ? Math.min(0.12, (now - last) / 1000) : 0;
  last = now;
  if (state === 'catch') {
    catchTime += dt;
    if (catchTime >= catchDuration) finish(false);
    else draw();
  } else if (state === 'play') {
    while (dt > 0 && state === 'play') {
      let step = Math.min(0.02, dt);
      update(step);
      dt -= step;
    }
    if (state === 'play') {
      refreshRunHud();
      draw();
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
