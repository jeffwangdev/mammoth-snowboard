'use strict';

// Use the same individual frame for masks, drawing and Babyzilla's grip.
function isGuest(o) {
  return o.type === 'skier' || o.type === 'hotdog' || o.type === 'cheer';
}

function guestArt(o) {
  const phase = rideTime + o.z * 0.01;
  if (o.type === 'hotdog') {
    const wobble = Math.sin(phase * 4);
    return alpine.get('hotdog' + (Math.abs(wobble) < 0.35 ? 4 : wobble > 0 ? 0 : 1)) || alpine.get('skier');
  }
  if (o.hit) {
    const pose = o.turn < -0.16 ? 0 : o.turn > 0.16 ? 1 : 2;
    return alpine.get('follow' + pose) || alpine.get('skier');
  }
  const cheer = [0, 1, 2, 1][Math.floor(phase * 5) % 4];
  return alpine.get('cheer' + cheer) || alpine.get('skier');
}

const topKey = 'mammoth-bikini-tops';
let topCount = 0;
try {
  const saved = Number(localStorage.getItem(topKey));
  if (Number.isSafeInteger(saved) && saved > 0) topCount = saved;
} catch {}

let followers = [], riderLine = [];
function scoreTenths() {
  return 10 + followers.length;
}

function scoreMultiplier() {
  return scoreTenths() / 10;
}

function isFollower(o) {
  return o.type === 'cheer' && o.slot !== undefined;
}

function collectTop(o) {
  o.hit.screenX = o.x - x;
  o.hit.screenY = o.z - world - 28;
  topCount++;
  try {
    localStorage.setItem(topKey, String(topCount));
  } catch {} // Keep playing in memory if storage is unavailable.
  // Prefer the side of impact so the skier needn't cross through Adam.
  // Keep everyone's existing place if Babyzilla grabs a follower.
  const occupied = new Set(followers.map(guest => guest.slot));
  let slot = 0;
  while (occupied.has(slot) && occupied.has(slot + 1)) slot += 2;
  const preferred = o.hit.side > 0 ? 1 : 0;
  o.slot = slot + (occupied.has(slot + preferred) ? 1 - preferred : preferred);
  o.turn = 0;
  o.trail = [];
  followers.push(o);
}

// Record actual travel, including jumps. Distance sampling lets the crew
// take the same bends at different speeds and holds their line at a stop.
function riderLineX(z) {
  for (let i = riderLine.length - 1; i >= 0; i--) {
    const a = riderLine[i];
    if (a.z > z) continue;
    const b = riderLine[i + 1] || { x, z: world };
    return a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z);
  }
  return riderLine[0].x;
}

function updateFollowers(dt) {
  if (!riderLine.length || world - riderLine.at(-1).z >= 5) riderLine.push({ x, z: world });
  while (riderLine.length > 1 && riderLine[1].z < world - 900) riderLine.shift();
  for (const guest of followers) {
    const i = guest.slot;
    const age = rideTime - guest.hit.time;
    const join = ease((age - 0.24) / 0.78);
    const side = i % 2 ? 1 : -1;
    const lane = Math.floor(i / 2) % 3;
    const row = Math.floor(i / 6);
    const targetZ = world - 92 - row * 186 - lane * 62;
    // Stagger the timing slightly on either side. Keep the outer lanes
    // on screen even when a long traverse spans several screen widths.
    const pathX = riderLineX(targetZ + side * 14);
    const offset = side * (132 + lane * 68);
    const targetX = x + clamp(pathX - x + offset, -310, 310);
    const previousX = guest.x;
    if (join < 1) {
      slideSkier(guest);
      guest.x += (targetX - guest.x) * join;
      guest.z += (targetZ - guest.z) * join;
    } else {
      guest.x = targetX;
      guest.z = targetZ;
    }
    const turn = clamp((guest.x - previousX) / Math.max(1, 320 * dt), -1, 1);
    guest.turn += (turn - guest.turn) * (1 - Math.exp(-12 * dt));
    if (join < 1) continue;
    const trail = guest.trail;
    if (!trail.length || guest.z - trail.at(-1).z >= 6) trail.push({ x: guest.x, z: guest.z });
    while (trail.length && guest.z - trail[0].z > 105) trail.shift();
  }
}

function drawFollowerTracks() {
  if (!followers.length) return;
  g.beginPath();
  for (const guest of followers) {
    for (const ski of [-5, 5]) {
      g.moveTo(sx(guest.x) + ski, P + guest.z - world);
      for (let i = guest.trail.length - 1; i >= 0; i--) {
        const mark = guest.trail[i];
        g.lineTo(sx(mark.x) + ski, P + mark.z - world);
      }
    }
  }
  g.strokeStyle = '#91b4c980';
  g.lineWidth = 1.6;
  g.stroke();
}

function drawTop(px, py, scale, angle) {
  g.save();
  g.translate(px, py);
  g.rotate(angle);
  g.scale(scale, scale);
  g.lineJoin = 'round';
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    line(9, -6, 13, -15, '#ff86b6', 2.5);
    line(14, 5, 23, 2, '#ff86b6', 2.5);
    g.beginPath();
    g.moveTo(0, 6);
    g.quadraticCurveTo(3, -5, 9, -9);
    g.quadraticCurveTo(25, 13, 0, 6);
    g.fillStyle = '#ff327d';
    g.fill();
    g.strokeStyle = '#8a1746';
    g.lineWidth = 1.6;
    g.stroke();
    line(7, -1, 9, -4, '#ffcfdf', 2.3);
    g.restore();
  }
  oval(0, 5, 2.5, 2.5, '#ffd15a');
  g.restore();
}

// Draw in HUD coordinates so the arc ends at the badge at any zoom.
function drawCollection() {
  g.save();
  g.fillStyle = '#102d40ed';
  g.beginPath();
  g.roundRect(14, 30, 102, 64, 13);
  g.fill();
  drawTop(40, 51, 0.88, 0);
  g.textAlign = 'center';
  g.fillStyle = 'white';
  const total = String(topCount);
  g.font = '900 22px system-ui';
  g.fillText(total, 85, 58, 49);
  g.fillStyle = '#ffda75';
  g.font = '900 20px system-ui';
  g.fillText(scoreMultiplier().toFixed(1) + '×', 65, 85, 94);
  for (const o of followers) {
    const t = (rideTime - o.hit.time) / 0.88;
    if (t >= 1 || reducedFX.matches) continue;
    const arc = 4 * t * (1 - t);
    const startX = (W / 2 + o.hit.screenX) * worldZoom;
    const startY = (P + o.hit.screenY) * worldZoom;
    drawTop(startX + (40 - startX) * t + o.hit.side * 95 * arc,
      startY + (51 - startY) * t - 74 * arc, 0.48 + arc * 0.9 + t * 0.4, t * Math.PI * 2);
  }
  g.restore();
}
