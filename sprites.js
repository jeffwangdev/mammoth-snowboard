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
const wipeoutReady = Promise.all(
  wipeoutFrames.map((frame) =>
    frame.decode().then(
      () => true,
      () => false,
    ),
  ),
);
function drawWipeout(px, py) {
  const t = recoveryTime - inv;
  const frame = t < 0.12 ? 0 : t < 0.26 ? 1 : t < 0.43 ? 2 : t < 0.67 ? 3 : t < 1.03 ? 4 : 5;
  if (t >= 1.36) return paintPose('recovery', Math.min(6, 4 + Math.floor((t - 1.36) * 10)), px, py, 1.05);
  const image = wipeoutFrames[frame];
  if (!image.naturalWidth) return paintPose('crash', [0, 1, 2, 5, 7, 6][frame], px, py, 1.12);
  const arc = Math.sin(Math.PI * Math.min(t / 0.43, 1));
  const size = 129 + arc * 18;
  g.save();
  g.translate(px + arc * 12, py - arc * 34);
  g.drawImage(image, -size / 2, -size * [0.86, 0.78, 0.79, 0.72, 0.7, 0.76][frame], size, size);
  const burst = (t - 0.43) / 0.52;
  if (burst >= 0 && burst <= 1) {
    g.globalAlpha = 1 - burst;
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
    py = P - air * 0.72;
  if (air > 0) {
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
    py = Math.max(119, P - gap * 0.32);
  const lunging = gap < 110;
  const index = lunging ? Math.floor((110 - gap) / 20) : Math.floor(rideTime * 10) % 5;
  if (!artwork.has(lunging ? 'lunge' : 'run')) return false;
  oval(px, py + 2, 38, 9, '#8db3c688');
  return paintPose(lunging ? 'lunge' : 'run', index, px, py, 1.04);
}

function drawCharacters() {
  if (chase && biteArt.girl) {
    drawBabyzilla();
    if (state !== 'catch') adam();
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
      const t=catchTime-.30;
      drawSpray(sx(x),P-53,t);
      paintPose('catch', i, sx(x), P, 1.4);
      drawImpact(sx(x),P-53,t,'GULP!');
    }
    return;
  }
  if (chase && !pursuerPose()) baby();
  adam();
}
