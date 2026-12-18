// Keep the original seven route keys intact so existing records stay separate.
const courses = [
  ['Holiday', '🟢', 390, 460, 400, 'Rolling green'],
  ['St. Anton', '🔵', 465, 398, 337, 'Long carving turns'],
  ['Upper Road Runner', '🔵', 425, 354, 390, 'Summit traverse'],
  ['Dragons Tail', '◆◆', 540, 308, 300, 'Steep glades'],
];

function elevation(profile, meters) {
  const next = profile.findIndex(([distance]) => distance >= meters);
  if (next < 0) return profile.at(-1)[1];
  if (!next) return profile[0][1];
  const [a, h] = profile[next - 1],
    [b, k] = profile[next];
  return h + ((k - h) * (meters - a)) / (b - a);
}

function buildCourse([name, icon, max, width, gap, tag]) {
  const { length, points, profile } = mappedRuns[name];
  const step = length / (points.length - 1);
  const [x0, y0] = points[0],
    [x1, y1] = points.at(-1);
  const axis = Math.hypot(x1 - x0, y1 - y0);
  const east = points.map((p) => p[0]),
    north = points.map((p) => p[1]);
  const midX = (Math.max(...east) + Math.min(...east)) / 2;
  const midY = (Math.max(...north) + Math.min(...north)) / 2;
  const scale = Math.min(
    86 / (Math.max(...east) - Math.min(...east)),
    84 / (Math.max(...north) - Math.min(...north)),
  );
  const map = points.map(([a, b]) => [535 + (a - midX) * scale, 82 - (b - midY) * scale]);
  const drop = profile[0][1] - profile.at(-1)[1];
  let offset = 300;
  const line = points.map(([a, b], i) => {
    if (i) {
      const [prevX, prevY] = points[i - 1];
      const cross = ((b - prevY) * (x1 - x0) - (a - prevX) * (y1 - y0)) / axis;
      // Preserve each change of direction while limiting sustained
      // traverse speed to what the rider can actually carve.
      offset += Math.tanh((cross / step) * 2.25) * step * 3.25;
    }
    const m = i * step;
    const slope = (elevation(profile, m - 50) - elevation(profile, m + 50)) / 100;
    return { offset, pace: Math.min(1.07, Math.max(0.85, 0.93 + (slope - drop / length) * 0.7)) };
  });
  return {
    name,
    lift: name,
    base: 'Trail end',
    icon,
    max,
    width,
    gap,
    tag,
    len: length,
    drop,
    map,
    line,
    step,
  };
}
const realRuns = courses.map(buildCourse);
TRAILS.splice(TRAILS.length - 1, 0, ...realRuns);

function routeSample(z, key) {
  const pos = clamp((z * 0.14) / r.step, 0, r.line.length - 1);
  const i = Math.min(Math.floor(pos), r.line.length - 2);
  return r.line[i][key] + (r.line[i + 1][key] - r.line[i][key]) * (pos - i);
}

function drawRouteMap() {
  box(480, 30, 110, 130, '#173d50');
  if (!r.map) {
    for (let i = 1; i < 20; i++)
      line(
        535 + (center(world + (i - 1) * 40) - x) * 0.13,
        45 + (i - 1) * 5,
        535 + (center(world + i * 40) - x) * 0.13,
        45 + i * 5,
        '#d4edf5',
        10,
      );
    oval(535, 45, 4, 4, '#efa13d');
    return;
  }
  g.save();
  const pos = clamp(d / r.step, 0, r.map.length - 1);
  const i = Math.min(Math.floor(pos), r.map.length - 2);
  const at = r.map[i].map((a, k) => a + (r.map[i + 1][k] - a) * (pos - i));
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  for (const point of r.map) g.lineTo(...point);
  g.strokeStyle = '#d4edf5';
  g.lineWidth = 4;
  g.stroke();
  g.beginPath();
  for (let n = 0; n <= i; n++) g.lineTo(...r.map[n]);
  g.lineTo(...at);
  g.strokeStyle = '#ffa937';
  g.stroke();
  oval(...at, 5, 5, '#ff9637');
  g.textAlign = 'center';
  g.font = 'bold 13px system-ui';
  g.fillStyle = 'white';
  g.fillText('N ↑   ' + r.drop + ' m ↓', 535, 149);
  g.restore();
}
