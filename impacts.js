'use strict';

// All effects follow their obstacle in world space. The simulation clock
// stops while paused and a fresh run discards the obstacle and its effect.
const skierFallTime = 0.88;

function hitObstacle(o) {
  o.used = true;
  const side = Math.sign(o.x - x) || Math.sign(edge) || 1;
  if (o.type === 'skier') {
    o.hit = { time: rideTime, side, startX: o.x, image: obstacleArt(o) };
  } else if (o.type === 'mammoth') {
    const pose = mammothPose(o);
    o.hit = { time: rideTime, offset: pose.x - sx(o.x), jump: pose.jump };
  } else if (o.type === 'tree') {
    o.hit = { time: rideTime, side };
  }
  if (snack?.target === o) snack = null;
  crash();
}

function slideSkier(o) {
  const { startX, side, time } = o.hit;
  const t = clamp((rideTime - time) / 0.56, 0, 1);
  o.x = startX + side * (1 - (1 - t) ** 2) * (reducedFX.matches ? 28 : 65);
}

function drawAngrySkier(o) {
  const { time, side, image } = o.hit;
  const age = rideTime - time;
  const tumble = clamp(age / 0.38, 0, 1);
  const rise = clamp((skierFallTime - age) / 0.25, 0, 1);
  const down = (1 - (1 - tumble) ** 2) * rise;
  const hop = reducedFX.matches ? 0 : 33 * Math.sin(Math.PI * tumble);
  oval(4, 4, 19 + 13 * down, 6, '#709cb877');
  g.save();
  g.translate(0, -14 + down * 10 - hop);
  g.rotate(side * (down * 1.5 + (reducedFX.matches ? 0 : Math.PI * 2 * tumble)));
  g.translate(0, 14);
  g.drawImage(image, ...contactRects.skier);
  g.restore();
  if (age < 0.3 || age >= 1.65) return;
  // An angry comic balloon sticks with the skier as they get back up.
  g.globalAlpha = clamp(Math.min((age - 0.3) * 14, (1.65 - age) * 5), 0, 1);
  const shake = reducedFX.matches ? 0 : Math.sin(55 * age) * 2;
  g.translate(side * 18 + shake, -73 + 18 * down);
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
