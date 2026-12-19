'use strict';

// Source windows exclude neighboring artwork. Coordinates are in the pack's
// 192px space. Register each pose at the board or feet, not the padded bounds.
const clips = {
  ride: [1, 90, 168],
  jump: [8, 96, 165],
  spin: [8, 89, 161, 0, 165],
  backflip: [8, 95, 166],
  crash: [8, 96, 164, 0, 166],
  recovery: [7, 102, 156],
  run: [5, 97, 162, 40, 170, 133],
  lunge: [4, 103, 162, 21, 170, 176],
  catch: [4, 96, 164],
};
// Source-space head centers follow the baked run, dive and tackle poses.
const babyHeads = {
  run: [
    [97, 99],
    [96, 95],
    [94, 95],
    [92, 96],
    [89, 94],
  ],
  lunge: [
    [106, 107],
    [104, 109],
    [106, 102],
    [116, 101],
  ],
  catch: [
    [96, 95],
    [84, 97],
    [80, 91],
    [76, 89],
  ],
};
const babyFace = new Image();
babyFace.src = 'assets/sprites/babyzilla/young.png';
const faceReady = babyFace.decode().then(
  () => true,
  () => false,
);

function fitBabyFace(ctx, image, name, i) {
  const [x, y] = babyHeads[name][i];
  const size = name === 'run' ? 74 : 82;
  ctx.save();
  ctx.clearRect(x - 42, y - 36, 84, 50);
  ctx.clearRect(x - 42, y + 14, 34, 10);
  ctx.clearRect(x + 18, y + 14, 21, 13);
  if (name === 'lunge' && i >= 2) {
    const reach = i === 2 ? 141 : 152;
    ctx.drawImage(image, x + 16, y + 16, 21, 16, x + 16, y + 16, 21, 16);
    ctx.drawImage(image, reach - 2, y + 8, 22, 23, reach - 2, y + 8, 22, 23);
  }
  ctx.translate(x, y);
  ctx.rotate(name === 'lunge' ? 0.18 : -0.04);
  ctx.drawImage(babyFace, -size * 0.46, -size * 0.48, size, size * 0.95);
  ctx.restore();
  if (name === 'catch' && i >= 2) {
    // Keep Adam's hat and the baby's grabbing hands in the foreground.
    ctx.save();
    ctx.clip(
      new Path2D(
        i === 2
          ? 'M53 120 L90 120 Q115 103 139 133 L151 160 H53Z'
          : 'M42 110 L83 121 Q98 85 131 106 L149 157 H42Z',
      ),
    );
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
}

const artwork = new Map();
const artworkReady = Promise.all(
  Object.entries(clips).map(async ([name, spec]) => {
    // Skip damaged or unused source frames entirely.
    const selected = {
      jump: [0, 1, 7],
      spin: [0, 1, 2, 4, 5, 6, 7],
      backflip: [1, 6],
      crash: [0, 1, 2, 5, 6, 7],
    };
    const [count, cx, feet, left = 0, bottom = 192, right = 192] = spec;
    const actor = ['run', 'lunge', 'catch'].includes(name) ? 'babyzilla' : 'adam';
    try {
      const frames = await Promise.all(
        Array.from({ length: count }, async (_, i) => {
          if (selected[name] && !selected[name].includes(i)) return null;
          const image = new Image();
          image.src = 'assets/sprites/' + actor + '/' + name + '_0' + i + '.png';
          await image.decode();
          const frame = document.createElement('canvas');
          frame.width = frame.height = 192;
          const ctx = frame.getContext('2d');
          const x0 = name === 'catch' && i === 0 ? 40 : left;
          const x1 = name === 'catch' ? [150, 150, 192, 192][i] : right;
          const anchor =
            name === 'recovery'
              ? [150, 150, 152, 157, 157, 158, 159][i]
              : name === 'catch'
                ? [164, 165, 161, 155][i]
                : feet;
          ctx.drawImage(image, x0, 0, x1 - x0, bottom, 96 - cx + x0, 170 - anchor, x1 - x0, bottom);
          if (name === 'run') {
            // Adjacent snow plumes only overlap the bottom corners.
            ctx.clearRect(113, 145, 79, 47);
          }
          if (actor === 'babyzilla' && (await faceReady)) {
            ctx.translate(96 - cx, 170 - anchor);
            fitBabyFace(ctx, image, name, i);
          }
          return frame;
        }),
      );
      artwork.set(name, frames);
    } catch {
      console.warn('Using procedural fallback for ' + name);
    }
  }),
);

function paintPose(name, index, px, py, size, angle = 0) {
  const pose = artwork.get(name)?.[index];
  if (!pose) return false;
  g.save();
  g.translate(px, py - 36 * size);
  g.rotate(angle);
  g.scale(size, size);
  g.drawImage(pose, -96, -134);
  g.restore();
  return true;
}

let rideTime = 0,
  launchSpeed = 0,
  catchTime = 0;
const wipeoutFrames = Array.from({ length: 6 }, (_, i) => {
  const image = new Image();
  image.src = 'assets/wipeout/' + i + '.png';
  return image;
});
const stanceSheet = new Image();
stanceSheet.src = 'assets/wipeout/stances.webp';
const wipeoutReady = Promise.all(
  [...wipeoutFrames, stanceSheet].map((frame) =>
    frame.decode().then(
      () => true,
      () => false,
    ),
  ),
);
// The third column starts slightly left of the grid line. Each source
// window has its own snow contact point or airborne pivot in sheet pixels.
const stanceCells = [
  // left, top, width, pivot x, pivot y
  [0, 0, 512, 270, 286],
  [512, 0, 488, 748, 258],
  [1000, 0, 536, 1248, 422],
  [0, 512, 512, 255, 940],
  [512, 512, 488, 750, 932],
  [1000, 512, 536, 1255, 940],
];

function drawCrashCell(frame, dx, dy, angle, scale) {
  const [left, top, width, cx, cy] = stanceCells[frame];
  g.save();
  g.translate(dx, dy);
  g.rotate(angle);
  g.scale(scale, scale);
  g.drawImage(stanceSheet, left, top, width, 512, left - cx, top - cy, width, 512);
  g.restore();
}

// Positive Y is downhill. While speed is stopped the rider keeps moving
// over the obstacle. Ease the camera back into place as riding resumes.
function crashSlide() {
  if (inv <= 0) return 0;
  const t = recoveryTime - inv;
  const progress = Math.min(t / stopTime, 1);
  const recenter = ease((t - stopTime) / (recoveryTime - stopTime));
  return (crashStyle === 'straight' ? 68 : 100) * (progress - recenter);
}

function riderY() {
  return P + crashSlide() - air * airScale - (grinding ? parkRails[grinding.kind].lift : 0);
}

function crashLift(t) {
  const progress = Math.min(t / stopTime, 1);
  if (stanceSheet.naturalWidth && crashStyle === 'straight') return 0;
  // The arc is shallower than the downhill travel, even on takeoff.
  return 4 * progress * (1 - progress) * 17;
}

// The catch freezes the current pose. Grab the torso even mid-somersault.
function riderGripHeight() {
  if (air > 0 || inv <= 0) return 26;
  const t = recoveryTime - inv;
  if (t < stopTime) return 37 + crashLift(t);
  return t < getUpAt && crashStyle !== 'straight' ? 17 : 30;
}

// Outline excludes the motion marks, raised can and sleeve next to the head.
const startledHead = new Path2D(
  'M-27 -66 L-14 -91 L-3 -98 H58 V-37 L40 -31 L18 -16 L8 -11 H-14 L-27 -24 Z',
);
function drawBackside(t) {
  const roll = Math.min(t / stopTime, 1);
  const height = crashLift(t);
  // The board goes over the rider toward the camera. Use intact poses
  // for the rear view and the face, with no sideways cartwheel or mirroring.
  if (roll < 0.24) {
    drawCrashCell(0, 0, -42 - height, 0.14 * roll, 0.24);
  } else if (roll < 0.43 || (roll < 0.91 && !wipeoutFrames[2].naturalWidth)) {
    drawCrashCell(1, 0, -44 - height, 0, 0.24);
  } else if (roll < 0.91) {
    const size = 132 + 12 * roll;
    g.save();
    g.translate(0, -39 - height);
    g.rotate(0.14 - (roll - 0.43) * 0.55);
    g.scale(size / 256, size / 256);
    g.drawImage(wipeoutFrames[2], -128, -128);
    // Rotate the entire startled head from takeoff as one piece. Keep
    // the cap, eyes, nose and open mouth registered in the upright frame.
    if (wipeoutFrames[0].naturalWidth) {
      g.rotate(Math.PI);
      g.clip(startledHead);
      g.drawImage(wipeoutFrames[0], 119, 28, 86, 83, -27, -97, 84, 83);
    }
    g.restore();
  } else {
    const bounce = Math.sin(Math.PI * clamp((t - stopTime) / 0.22, 0, 1));
    drawCrashCell(2, 0, -height - 7 * bounce, -bounce * 0.12, 0.25);
  }
}

function drawStraight(t) {
  const skid = Math.min(t / stopTime, 1);
  const bounce = Math.sin(Math.PI * clamp((t - stopTime) / 0.18, 0, 1));
  // The board slides toward the camera, then kicks up powder on impact.
  const frame = t < 0.37 ? 3 : t < 0.66 ? 4 : 5;
  const scale = 0.22 + 0.035 * skid - 0.025 * ease((t - stopTime) / 0.48);
  drawCrashCell(frame, 0, 7 * skid - 10 * bounce, 0.09 * Math.sin(skid * Math.PI * 2), scale);
}

function drawWipeout(px, py) {
  const t = recoveryTime - inv;
  const standTime = t - (recoveryTime - 0.3);
  if (standTime >= 0) return paintPose('recovery', 4 + Math.floor(standTime * 10), px, py, 1.05);
  g.save();
  g.translate(px, py);
  if (stanceSheet.naturalWidth && crashStyle !== 'frontside' && t < getUpAt) {
    if (crashStyle === 'backside') drawBackside(t);
    else drawStraight(t);
  } else {
    // Frontside faceplant, shared get-up pose and fallback for a missing sheet.
    // Keep the hands out in front until the face hits the snow.
    const frame = t < 0.12 ? 0 : t < stopTime ? 1 : t < 0.67 ? 3 : t < getUpAt ? 4 : 5;
    const image = wipeoutFrames[frame];
    if (!image.naturalWidth) {
      g.restore();
      return paintPose('crash', [0, 1, 2, 5, 7, 6][frame], px, py, 1.12);
    }
    const height = crashLift(t);
    const size = 129 + height * 0.6;
    const anchor = [0.86, 0.83, 0.79, 0.72, 0.7, 0.76][frame];
    g.save();
    g.translate(0, -height);
    if (frame === 1) g.rotate((t - 0.26) * 1.7);
    g.drawImage(image, -size / 2, -size * anchor, size, size);
    g.restore();
  }
  const burst = (t - stopTime) / 0.52;
  if (burst >= 0 && burst <= 1 && state !== 'catch') {
    g.globalAlpha *= 1 - burst;
    for (let i = 0; i < 24; i++) {
      const angle = i * 2.4;
      const dx = Math.sin(angle) * (40 + 68 * burst);
      const dy = -Math.abs(Math.cos(angle)) * burst * 158 + 113 * burst * burst;
      oval(dx, dy, 4 + (i % 5), 4 + (i % 5), i % 3 ? '#fff' : '#aed8ef');
    }
  }
  g.restore();
  return true;
}

function riderPose() {
  const px = sx(x),
    py = riderY();
  if (air > 0) {
    const stomp = rideTime - stompTime;
    const sheet = alpine.get('stomp');
    if (stomp < 0.28 && sheet) {
      // Extend the board, absorb the tap, then pull the knees back up.
      const frame = reducedFX.matches || stomp < 0.09 ? 1 : stomp < 0.16 ? 0 : 2;
      const lift = reducedFX.matches ? 0 :
        stompLift * (1 - ease(stomp / 0.24)) + 10 * Math.sin(Math.PI * stomp / 0.28);
      g.drawImage(sheet, frame * 384, 0, 384, 384, px - [64, 60, 52][frame],
        py - [91, 84, 86][frame] - lift, 120, 120);
      return true;
    }
    // The middle flip crops contain overlapping faces. Rotate a single
    // unrotated tuck through the actual angle, including reverse flips.
    if (flip !== flipGoal && spin === goal) {
      const progress = 1 - Math.abs(flipGoal - flip) / (2 * Math.PI);
      return paintPose('backflip', progress < 0.5 ? 1 : 6, px, py, 1.18, flip);
    }
    if (spin !== goal) {
      const progress = 1 - Math.abs(goal - spin) / (2 * Math.PI);
      const i = clamp(Math.floor(progress * 8), 0, 7);
      // Reverse baked poses for the opposite direction. Frame 3 cuts off the cap.
      // Only apply a separate somersault for a simultaneous flip.
      return paintPose('spin', [0, 1, 2, 2, 4, 5, 6, 7][goal > spin ? i : 7 - i], px, py, 1.1, flip);
    }
    const phase = clamp((launchSpeed - az) / (2 * launchSpeed), 0, 1);
    if (typeof drawRider === 'function') {
      if (drawRider(g, px, py, edge, rideTime, Math.sin(Math.PI * phase))) return true;
    }
    // Use intact takeoff and landing poses in place of flat-cut heads.
    return paintPose(
      'jump',
      phase < 0.12 ? 0 : phase < 0.85 ? 1 : 7,
      px,
      py,
      1.15,
      -0.38 * Math.sin(Math.PI * phase),
    );
  }
  if (inv > 0) return drawWipeout(px, py);
  if (typeof drawRider !== 'function') return false;
  return drawRider(g, px, py, edge, rideTime);
}

function pursuerPose() {
  const px = sx(babyX),
    py = babyFeetY();
  const lunging = gap < 110;
  const index = lunging ? Math.floor((110 - gap) / 20) : Math.floor(rideTime * 10) % 5;
  if (!artwork.has(lunging ? 'lunge' : 'run')) return false;
  oval(px, py + 2, 38, 9, '#8db3c688');
  return paintPose(lunging ? 'lunge' : 'run', index, px, py, 1.04);
}

function drawPursuer() {
  if (biteArt.girl) {
    drawBabyzilla();
    return;
  }
  // Legacy animation while the face atlas loads or if it fails.
  if (state === 'catch') {
    const i = Math.min(3, Math.floor(catchTime * 10));
    if (i < 2) {
      paintPose('catch', i, sx(babyX), P - 35 + i * 20, 1.15);
      adam();
    } else {
      // The last two poses already include Adam.
      const t = catchTime - 0.30;
      paintPose('catch', i, sx(x), P, 1.4);
      g.save();
      g.translate(sx(x) - 24, P - 76);
      g.scale(0.6, 0.6);
      drawSpray(t);
      g.restore();
      drawImpact(sx(x), P - 53, t, 'GULP!');
    }
    return;
  }
  if (!pursuerPose()) baby();
}
