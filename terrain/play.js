// Pin number, itinerary, destination, rating and arcade tuning. The original
// four single trails remain playable with their original record keys.
const courses = [
  ['8', ['Holiday'], 'Trail end', '🟢', 390, 460, 400],
  ['3', ['St. Anton'], 'Main Lodge', '🔵', 465, 398, 337],
  ['P', ['Upper Road Runner'], 'Lower Road Runner junction', '🔵', 425, 354, 390],
  [null, ['Dragons Tail'], 'Trail end', '◆◆', 540, 308, 300],
  ['23', ['Cornice Bowl', 'Saddle Bowl', 'McCoy', 'Stump Alley'], 'The Mill', '◆', 480, 380, 355],
  ['P', ['Climax', 'Christmas Bowl', 'McCoy', 'Stump Alley'], 'The Mill', '◆◆', 505, 355, 340],
  [
    'P',
    ['Upper Road Runner', 'Lower Road Runner', 'Lower Road Runner (green)'],
    'Main Lodge',
    '🔵',
    425,
    370,
    390,
  ],
  ['3', ['Center Bowl', 'McCoy', 'Stump Alley'], 'The Mill', '🔵', 445, 400, 365],
  ['16', ['Follow Me', 'Hully Gully'], 'Canyon Lodge', '🔵', 445, 390, 360],
  ['15', ['Lupin'], 'Eagle Lodge', '🟢', 395, 455, 410],
  ['17', ['Little Bird'], 'Canyon Lodge', '🟢', 410, 460, 420],
  ['11', ['Sesame Street West'], 'Main Lodge', '🟢', 410, 470, 430],
  ['1', ['Broadway'], 'Main Lodge', '🔵', 420, 405, 360],
  ['2', ['Stump Alley'], 'The Mill', '🔵', 430, 405, 360],
];

function elevation(profile, meters) {
  const next = profile.findIndex(([distance]) => distance >= meters);
  if (next < 0) return profile.at(-1)[1];
  if (!next) return profile[0][1];
  const [a, h] = profile[next - 1],
    [b, k] = profile[next];
  return h + ((k - h) * (meters - a)) / (b - a);
}

// Join end-to-start gaps explicitly. Keep the raw sections for the menu so
// dashed links never masquerade as imported trails. Resample by distance.
function itinerary(names) {
  const vertices = [],
    profile = [],
    sections = [],
    legs = [];
  let length = 0,
    station;
  function append(point, distance) {
    length += distance;
    vertices.push({ point, at: length });
  }
  for (const name of names) {
    const trail = mappedRuns[name];
    const points = name === 'McCoy' ? [mountain.lifts.P.ends[0]] : trail.points;
    if (vertices.length) {
      const [a, b] = vertices.at(-1).point;
      append(points[0], Math.hypot(points[0][0] - a, points[0][1] - b));
    } else append(points[0], 0);
    sections.push(points);
    if (name === 'McCoy') {
      station = Math.round(length);
      continue;
    }
    legs.push({ name, at: length });
    for (const [dist, height] of trail.profile) {
      if (!profile.length || height < profile.at(-1)[1]) profile.push([length + dist, height]);
    }
    for (let i = 1; i < points.length; i++) append(points[i], trail.length / (points.length - 1));
  }
  const points = [],
    count = Math.ceil(length / 15);
  let j = 1;
  for (let i = 0; i <= count; i++) {
    const at = (length * i) / count;
    while (j < vertices.length - 1 && vertices[j].at < at) j++;
    const a = vertices[j - 1],
      b = vertices[j];
    const t = (at - a.at) / (b.at - a.at);
    points.push(a.point.map((v, k) => v + (b.point[k] - v) * t));
  }
  return { points, profile, sections, legs, station, length: Math.round(length) };
}

function buildCourse([pin, names, base, icon, max, width, gap]) {
  const { length, points, profile, sections, legs, station } = itinerary(names);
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
  const line = points.map((_, i) => {
    // Project the actual heading perpendicular to the descent. Average a
    // short chord to round tile vertices, retaining long sustained traverses.
    const lo = Math.max(0, i - 2),
      hi = Math.min(points.length - 1, i + 1);
    const dx = east[hi] - east[lo],
      dy = north[hi] - north[lo];
    const cross = (dy * (x1 - x0) - dx * (y1 - y0)) / (axis * step * (hi - lo));
    const m = i * step;
    // Ease through the lodge so either lane is reachable without a hard turn.
    const approach = station ? Math.min(1, Math.max(0, (Math.abs(m - station) - 55) / 75)) : 1;
    const sideways = cross * 1.02 * approach;
    if (i) offset += (sideways * step) / 0.14;
    const slope = (elevation(profile, m - 50) - elevation(profile, m + 50)) / 100;
    const grade = Math.min(1.07, Math.max(0.85, 0.93 + (slope - drop / length) * 0.7));
    // Both riders cover less forward distance during a long traverse.
    const travel = 1 - 0.27 * sideways ** 2;
    return {
      offset,
      pace: grade * travel,
      pursuit: Math.min(1, grade) * travel * (1 - 0.2 * Math.abs(sideways)),
      sideways,
    };
  });
  const name = names[0];
  return {
    name,
    pin,
    sections,
    legs,
    station,
    base,
    icon,
    max,
    width,
    gap,
    lift: names.join(' / '),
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
  if (r.station) oval(...r.map[Math.round(r.station / r.step)], 5, 5, '#f5623c');
  oval(...at, 5, 5, '#ff9637');
  g.textAlign = 'center';
  g.font = 'bold 13px system-ui';
  g.fillStyle = 'white';
  g.fillText('N ↑   ' + r.drop + ' m ↓', 535, 149);
  g.restore();
}

// The classic Cornice run keeps its arcade geometry through the lodge.
const classicSummit = TRAILS.find((t) => t.base === 'McCoy Station');
classicSummit.station = classicSummit.len;
classicSummit.len += mappedRuns['Stump Alley'].length;
classicSummit.base = 'The Mill';
classicSummit.legs = [
  { at: 0, name: classicSummit.name },
  { at: classicSummit.station, name: 'Stump Alley' },
];

function atStation(z) {
  return r.station && Math.abs(z * 0.14 - r.station) < 110;
}

function legName(distance) {
  if (r.station && distance >= r.station) return 'Stump Alley';
  return r.legs?.findLast((leg) => leg.at <= distance)?.name || r.name;
}

function stationExit() {
  // Keep the lodge exit in view from the center of even the widest trail.
  return center(r.station / 0.14) - 85;
}

function drawStation() {
  if (!r.station) return;
  const z = r.station / 0.14,
    y = P + z - world;
  if (y < -40 || y > H + 190) return;
  const left = sx(center(z) - width(z) / 2),
    fork = sx(stationExit());
  const lodge = alpine.get('lodge');
  if (lodge) g.drawImage(lodge, fork - 153, y - 144, 172, 172);
  line(left - 25, y, fork, y, '#df652b', 9);
  line(fork, y, left + width(z), y, '#178174', 5);
  g.save();
  g.textAlign = 'center';
  g.font = '900 18px system-ui';
  box(fork - 118, y + 5, 118, 31, '#a3371e');
  box(fork + 5, y + 5, 166, 31, '#10645f');
  g.fillStyle = 'white';
  g.fillText('◀ McCOY', fork - 59, y + 27);
  g.fillText('STUMP ALLEY ↓', fork + 88, y + 27);
  g.restore();
}
function routeHint() {
  if (r.station && d < r.station && r.station - d < 200)
    return '◀ McCoy · Stop   |   ↓ Continue · ' + Math.ceil(r.station - d) + ' m';
  if (r.line) {
    const direction = routeSample(world + 145, 'sideways');
    if (Math.abs(direction) > 0.56) return direction < 0 ? '◀ HOLD LEFT' : 'HOLD RIGHT ▶';
  }
  return '';
}
