'use strict';

// Local coordinates are relative to the bow tie, in world pixels.
const shoulder = 39, grabRange = 108, armLength = 74;
const gripAt = 0.14, releaseAt = 0.41, snapAt = 0.76, mealDuration = 1.27;
const catchPace = 1.34, catchDuration = mealDuration * catchPace;
const reducedFX = matchMedia('(prefers-reduced-motion: reduce)');
const biteArt = {};
const biteFiles = { girl: 'doll.webp', spray: 'spray.png' };
const biteReady = Promise.all(Object.entries(biteFiles).map(async ([name, file]) => {
  const image = new Image();
  image.src = 'assets/sprites/babyzilla/' + file;
  try {
    await image.decode();
    biteArt[name] = image;
    return true;
  } catch {
    return false;
  }
}));

function babyY() {
  // Start the bow tie 150 px above the canvas, clear of both boots.
  // Keep closing on screen all the way to the grab. Follow the rider's
  // downhill slide on an unprotected fall so the hands still meet the torso.
  const slide = protectedFall ? 0 : crashSlide() * ease((220 - gap) / 100);
  const target = P + slide - Math.min(100 + gap * 0.235, P - 185);
  return target - (target + 150) * sprintRemaining();
}

function babyFeetY() {
  return babyY() + 91;
}

function targetPoint(o) {
  const origin = sx(babyX);
  if (o.type === 'rider') {
    return { x: sx(x) - origin, y: riderY() - riderGripHeight() - babyY() };
  }
  const mammoth = o.type === 'mammoth' ? mammothPose(o) : null;
  // Center the grip on the same image rectangle that is on the snow.
  const rect = contactRects[o.type];
  const lift = mammoth ? 39 + mammoth.jump
    : o.hit && o.type === 'cheer' ? 21 - (reducedFX.matches ? 0 : Math.abs(o.turn || 0) * 3)
    : o.hit ? 14 : -rect[1] - rect[3] / 2;
  return {
    x: (mammoth ? mammoth.x : sx(o.x)) - origin,
    y: P + o.z - world - lift - babyY(),
    image: mammoth ? mammoth.image : obstacleArt(o),
  };
}

function inReach(point, side) {
  const screenX = sx(babyX) + point.x;
  if (!point.image || screenX < 0 || screenX > W) return false;
  // Center scoops require both hands. Side swipes need only the near arm.
  const dx = side ? point.x - side * shoulder : Math.abs(point.x) + shoulder;
  return Math.hypot(dx, point.y) <= grabRange;
}

function grabAttempt(target) {
  const point = targetPoint(target);
  let side = Math.abs(point.x) < 42 ? 0 : Math.sign(point.x);
  if (target.type === 'rider') {
    // A jump can project Adam over her on screen while he's still well
    // downhill. Require both the snow-plane distance and torso to be in range.
    const depth = Math.max(P + crashSlide() - 26 - babyY(), Math.abs(point.y));
    if (Math.hypot(Math.abs(point.x) + shoulder, depth) > grabRange) {
      side = Math.sign(point.x);
      if (!side || Math.hypot(point.x - side * shoulder, depth) > grabRange) return null;
    }
  } else if (!inReach(point, side)) return null;
  return { target, side, mammoth: target.type === 'mammoth', age: 0, grip: null };
}

function biteStage(age) {
  if (age < releaseAt - 0.06) return 0;
  if (age < snapAt) return 1;
  return age < snapAt + 0.28 ? 2 : 3;
}

function ease(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

function between(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

// Animate the target once. The palms follow this same position until release.
// The throw has a separate free-flight arc ending at the open mouth.
function throwPose(meal, age, grip) {
  const side = meal.side;
  const high = grip.y < -12;
  const lift = ease((age - gripAt) / (releaseAt - gripAt));
  const flight = clamp((age - releaseAt) / (snapAt - releaseAt), 0, 1);
  const power = reducedFX.matches ? 0 : 1;
  const windup = Math.sin(Math.PI * lift) * power;
  const release = side
    ? { x: side * (high ? 111 : 88), y: high ? -64 : -32 }
    : { x: 0, y: 34 };
  const hand = between(grip, release, lift);
  if (side && high) hand.y += 39 * windup;
  else if (side) hand.x += side * 20 * windup;
  else hand.y += 20 * windup;
  const point = between(hand, { x: 0, y: -33 }, flight);
  point.y -= 4 * flight * (1 - flight) * (power ? (side ? 86 : 112) : 22);
  const angle = power * (side || 1) * (lift * 0.65 + flight * (high ? 4.6 : 5.6));
  const size = 1 - 0.86 * ease((flight - 0.56) / 0.44);
  return { hand, point, angle, size, flight };
}

function drawBabyzilla() {
  const rider = state === 'catch';
  const age = rider ? catchTime / catchPace : snack?.age ?? 0;
  const phase = snack ? biteStage(age) : 0;
  const elapsed = age - snapAt;
  const power = reducedFX.matches ? 0 : 1;
  // Faster opening steps blend into the normal running cycle without a cut.
  const stride = rider ? 0 : power * Math.sin(rideTime * 13 - 5 * sprintRemaining());
  const recoil = elapsed >= 0 ? power * Math.sin(elapsed * 37) * Math.exp(-7 * elapsed) : 0;
  const zoom = rider ? 1 + power * 0.44 * ease((age - gripAt) / 0.34) : 1;
  // During the final tackle close any remaining sideways gap before contact.
  const lunge = rider ? ease(age / gripAt) : 0;
  const px = sx(babyX) + (x - babyX) * lunge * 0.68;
  const py = babyY();
  g.save();
  g.translate(px, py);
  g.scale(zoom, zoom);
  if (elapsed >= 0) drawBloodDrops(elapsed, false);

  let pose, target;
  if (snack && age < snapAt) {
    target = rider
      ? { ...targetPoint(snack.target), x: (x - babyX) * (1 - 0.68 * lunge) }
      : snack.grip || targetPoint(snack.target);
    pose = throwPose(snack, age, target);
  }
  // Keep the grip in slope coordinates and shift the shoulders toward it.
  // The feet stay planted. The body settles back during free flight.
  const lean = grabLean(pose, age);
  g.save();
  g.translate(lean.x, lean.y);
  const arms = [-1, 1].map((side) => {
    const rest = { x: side * (61 + side * stride * 5), y: 24 + side * stride * 15 };
    let hand = rest, grip = 0;
    if (pose && (!snack.side || side === snack.side)) {
      const close = ease(age / gripAt);
      const offset = gripOffset(snack);
      const hold = { x: pose.hand.x + side * offset - lean.x, y: pose.hand.y - lean.y };
      const follow = Math.sin(Math.PI * pose.flight) * power;
      hold.y -= 26 * follow;
      hold.x -= side * 12 * follow;
      hand = between(rest, hold, close * (1 - ease(pose.flight)));
      grip = ease((age - gripAt + 0.04) / 0.09) * (1 - ease(pose.flight * 6));
    }
    drawSleeve(side, hand);
    return { side, hand, grip };
  });

  drawSnowsuit(stride, recoil, phase, pose, lean, elapsed);
  if (elapsed >= 0) drawBloodDrops(elapsed, true);
  for (const arm of arms) drawHand(arm, false);
  g.restore();
  if (rider && age < gripAt) {
    g.save();
    g.translate(-px, -py);
    adam();
    g.restore();
  } else if (pose) {
    g.save();
    g.translate(pose.point.x, pose.point.y);
    g.rotate(pose.angle);
    g.scale(pose.size, pose.size);
    if (rider) {
      // Keep Adam's exact wipeout, airborne or riding pose as she lifts him.
      g.translate(-sx(x), -riderY() + riderGripHeight());
      if (!riderPose()) paintPose('ride', 0, sx(x), riderY(), 1);
    } else {
      const size = snack.target.hit && snack.target.type === 'hotdog' ? 78 : contactRects[snack.target.type][2];
      if (snack.mammoth) g.scale(-snack.target.bank, 1);
      g.drawImage(target.image, -size / 2, -size / 2, size, size);
    }
    g.restore();
  }
  g.translate(lean.x, lean.y);
  for (const arm of arms) drawHand(arm, true);
  g.restore();
  if (elapsed >= 0) drawImpact(px, py - 33 * zoom, elapsed, rider ? 'GULP!' : snack.mammoth ? 'CRUNCH!' : 'CHOMP!');
}

function gripOffset(meal) {
  return meal.side ? 4 : meal.mammoth ? 20 : 13;
}

function grabLean(pose, age) {
  if (!pose) return { x: 0, y: 0 };
  // On two-handed pickups the farther shoulder sets the required lean.
  const side = snack.side || (pose.hand.x < 0 ? 1 : -1);
  const dx = pose.hand.x - side * (shoulder - gripOffset(snack));
  const dy = pose.hand.y;
  const distance = Math.hypot(dx, dy);
  const weight = ease(age / gripAt) * (1 - ease(pose.flight));
  const fraction = weight * Math.max(0, distance - armLength) / (distance || 1);
  return { x: dx * fraction, y: dy * fraction };
}

// Two equal-length bones meet at the outward elbow. The projected bend
// shortens when the fist travels in front of the chest.
const outline = '#351c2b';
function drawSleeve(side, hand) {
  const dx = hand.x - side * shoulder, dy = hand.y;
  const distance = Math.hypot(dx, dy);
  const scale = Math.min(1, armLength / (distance || 1));
  hand.x = side * shoulder + dx * scale;
  hand.y *= scale;
  // Project toward an outward, downward elbow without stretching either bone.
  const along = Math.abs(side * dx * 0.6 + dy * 0.8);
  const bend = (Math.sqrt(along ** 2 + Math.max(0, armLength ** 2 - distance ** 2)) - along) / 2;
  const elbowX = (hand.x + side * shoulder) / 2 + side * bend * 0.6;
  const elbowY = hand.y / 2 + bend * 0.8;
  for (const [color, width] of [[outline, 32], ['#552458', 26], ['#934197', 21], ['#cb72bc', 8]]) {
    const offset = width < 26 ? -3 : 0;
    line(side * shoulder, offset, elbowX, elbowY + offset, color, width);
    line(elbowX, elbowY + offset, hand.x, hand.y + offset, color, width);
  }
}

function drawHand({ side, hand, grip }, foreground) {
  g.save();
  g.translate(hand.x, hand.y);
  g.scale(side * 0.82, 0.82);
  g.rotate(0.24);
  const skin = '#ffd2bb';
  if (!foreground) {
    oval(0, 1, 21, 20, outline);
    oval(0, 1, 18, 17, '#d88e81');
    oval(1, -2, 17, 15, skin);
    // Spread, then curl the fingers across the held sprite.
    for (let i = -1; i <= 1; i++) {
      const x = i * 12, y = -23 + Math.abs(i) * 4 + grip * 15;
      line(i * 8, -9, x, y, outline, 16);
      line(i * 8, -7, x, y, skin, 10);
    }
  } else {
    line(-12, 7, -21 + grip * 11, -2, outline, 16);
    line(-11, 7, -21 + grip * 11, -2, skin, 10);
    if (grip > 0) {
      for (let i = -1; i <= 1; i++) {
        const y = i * 9 - 5;
        line(14, y, 14 - grip * (i ? 10 : 14), y + 2, outline, 13);
        line(14, y, 14 - grip * (i ? 10 : 14), y + 2, skin, 8);
      }
    }
  }
  g.restore();
}

function drawSnowsuit(stride, recoil, phase, pose, lean, elapsed) {
  oval(-lean.x, 91 - lean.y, 61, 11, '#40608055');
  for (const side of [-1, 1]) {
    const step = side * stride;
    const x = side * (28 + 7 * step) - lean.x, y = 73 + 15 * step - lean.y;
    line(side * 24, 40, x, y, outline, 42);
    line(side * 24, 40, x, y, '#6b357e', 35);
    oval(x, y, 24, 19, outline);
    oval(x, y - 2, 20, 14, '#d82263');
    oval(x - 2, y - 6, 16, 9, '#ff6f9d');
    line(x - 11, y + 9, x + 11, y + 9, '#ffdeec', 4);
  }
  oval(0, 27, 53, 46, outline);
  oval(0, 27, 49, 42, '#672966');
  oval(0, 22, 48, 39, '#aa52a9');
  oval(0, 13, 34, 38, outline);
  oval(0, 13, 31, 35, '#fff2da');
  for (const side of [-1, 1]) line(0, 36, side * 7, 28, '#ef3576', 11);

  // Register all four expressions to the open mouth at (317, 508).
  g.save();
  g.translate(0, -33 - recoil * 9);
  if (!reducedFX.matches) g.rotate(phase === 0 ? stride * 0.065 + (pose ? snack.side * 0.12 : 0) : recoil * 0.12);
  g.drawImage(biteArt.girl, (phase % 2) * 627, Math.floor(phase / 2) * 627, 627, 627,
    -95.1, -152.4, 188.1, 188.1);
  if (phase === 2) drawSpray(elapsed);
  g.restore();

  // Satin bow tie, kept clear of the mouth even in the bite pose.
  g.save();
  g.translate(0, 7);
  g.rotate(stride * 0.09);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.beginPath();
    g.moveTo(0, -4);
    g.bezierCurveTo(31, -23, 40, -21, 37, 6);
    g.bezierCurveTo(35, 24, 20, 12, 0, 5);
    g.closePath();
    g.fillStyle = '#ff478e';
    g.fill();
    g.strokeStyle = outline;
    g.lineWidth = 3;
    g.stroke();
    line(19, -9, 30, -12, '#ffb8d8', 4);
    line(4, 1, 23, -2, '#b61157', 3);
    g.restore();
  }
  oval(0, 0, 12, 11, outline);
  oval(0, 0, 9, 8, '#f32676');
  oval(-2, -3, 5, 3, '#ff9ec2');
  g.restore();
}
