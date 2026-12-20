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
    const turn = Math.sin(rideTime * 3 + o.hit.time);
    return alpine.get('follow' + (turn > 0 ? 0 : 1)) || alpine.get('skier');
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

let followers = [];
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
  followers.push(o);
}

// Let the impact finish, then ski into staggered rows behind the rider.
// The same guest moves from the hazard list to the formation, never both.
function updateFollowers() {
  for (const guest of followers) {
    const i = guest.slot;
    const age = rideTime - guest.hit.time;
    const join = ease((age - 0.24) / 0.78);
    const side = i % 2 ? 1 : -1;
    const lane = Math.floor(i / 2) % 3;
    const row = Math.floor(i / 6);
    const targetX = x + side * (158 + lane * 68);
    const targetZ = world - 92 - row * 86 - lane * 21;
    if (join < 1) {
      slideSkier(guest);
      guest.x += (targetX - guest.x) * join;
      guest.z += (targetZ - guest.z) * join;
    } else {
      guest.x = targetX;
      guest.z = targetZ;
    }
  }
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
