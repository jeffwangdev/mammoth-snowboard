// Keep course geometry independent of speed so a faster ride covers the same snow.
const speedScale = 1.26;
const baseMetersPerPixel = 0.02625;

// Report MPH on the original scale even as the game pace changes.
function riderMph(downhillSpeed) {
  return Math.round(downhillSpeed / speedScale * 0.16);
}

// Lift pin, itinerary, destination, rating, speed, width, spacing, length scale.
// The two Road Runner options are tuned independently for five-minute rides.
// Scale playable snow only, preserving the mapped distances and elevation.
const courses = [
  ['8', ['Holiday'], 'Trail end', '🟢', 390, 460, 400],
  ['3', ['St. Anton'], 'Main Lodge', '🔵', 465, 398, 337],
  ['P', ['Upper Road Runner'], 'Lower Road Runner junction', '🔵', 425, 354, 390, 0.925],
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
    0.605,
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

function buildCourse([pin, names, base, icon, max, width, gap, lengthScale = 1]) {
  const metersPerPixel = baseMetersPerPixel / lengthScale;
  const { length, points, profile, sections, legs, station } = itinerary(names);
  const step = length / (points.length - 1);
  const [x0, y0] = points[0],
    [x1, y1] = points.at(-1);
  const axis = Math.hypot(x1 - x0, y1 - y0);
  const east = points.map((p) => p[0]),
    north = points.map((p) => p[1]);
  const drop = profile[0][1] - profile.at(-1)[1];
  let offset = 300, previousHeading = 0;
  const line = points.map((_, i) => {
    // Average the heading over about 90 mapped meters to round off
    // abrupt direction changes while retaining long traverses.
    const lo = Math.max(0, i - 3),
      hi = Math.min(points.length - 1, i + 3);
    const dx = east[hi] - east[lo],
      dy = north[hi] - north[lo];
    const cross = (dy * (x1 - x0) - dx * (y1 - y0)) / (axis * step * (hi - lo));
    const m = i * step;
    // Ease through the lodge so either lane is reachable without a hard turn.
    const approach = station ? Math.min(1, Math.max(0, (Math.abs(m - station) - 55) / 75)) : 1;
    const sideways = cross * 0.76 * approach;
    // Integrate the smoothly changing heading over each full segment.
    if (i) offset += (previousHeading + sideways) * 0.5 * step / metersPerPixel;
    previousHeading = sideways;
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
  // Match the playable bends across the slope. Equal downhill distance
  // always moves the dot equally far down the inset, even on switchbacks.
  const offsets = line.map((sample) => sample.offset);
  const left = Math.min(...offsets), right = Math.max(...offsets);
  const finishZ = length / metersPerPixel;
  const scale = Math.min(84 / (right - left), 240 / finishZ);
  const map = offsets.map((value, i) => [
    535 + (value - (left + right) / 2) * scale,
    43 + 82 * i / (offsets.length - 1),
  ]);
  const name = names[0];
  return {
    name,
    pin,
    sections,
    legs,
    station,
    base,
    icon,
    max: max * speedScale,
    width,
    gap,
    lift: names.join(' / '),
    len: length,
    metersPerPixel,
    finishZ,
    drop,
    map,
    line,
    step,
  };
}
const realRuns = courses.map(buildCourse);

function routeSample(z, key) {
  const pos = clamp((z * r.metersPerPixel) / r.step, 0, r.line.length - 1);
  const i = Math.min(Math.floor(pos), r.line.length - 2);
  const a = r.line[i], b = r.line[i + 1], t = pos - i;
  // Integrate the partial segment too, so the banks follow a continuous
  // curve and the steering hint points along its tangent.
  if (key === 'offset')
    return a.offset + (a.sideways + (b.sideways - a.sideways) * t / 2) * t * r.step / r.metersPerPixel;
  return a[key] + (b[key] - a[key]) * t;
}

function mapPosition(distance) {
  const pos = clamp(distance / r.step, 0, r.map.length - 1);
  const i = Math.min(Math.floor(pos), r.map.length - 2);
  const at = r.map[i].map((a, k) => a + (r.map[i + 1][k] - a) * (pos - i));
  return { i, at };
}

function drawRouteMap() {
  box(480, 30, 110, 130, '#173d50');
  g.save();
  const { i, at } = mapPosition(d);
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
  if (r.station) oval(...mapPosition(r.station).at, 5, 5, '#f5623c');
  oval(...at, 8, 8, '#173d50');
  oval(...at, 6, 6, '#fff');
  oval(...at, 4, 4, '#ff8423');
  g.textAlign = 'center';
  g.font = 'bold 13px system-ui';
  g.fillStyle = 'white';
  g.fillText(r.drop + ' m drop', 535, 149);
  g.restore();
}

function atStation(z, end = z) {
  const fork = r.station / r.metersPerPixel;
  return r.station && z < fork + 790 && end > fork - 790;
}

function legName(distance) {
  if (r.station && distance >= r.station) return 'Stump Alley';
  return r.legs?.findLast((leg) => leg.at <= distance)?.name || r.name;
}

function stationExit() {
  // Keep the lodge exit in view from the center of even the widest trail.
  return center(r.station / r.metersPerPixel) - 85;
}

function drawStation() {
  if (!r.station) return;
  const z = r.station / r.metersPerPixel,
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
  if (r.station && d < r.station && r.station - d < 1900 * r.metersPerPixel)
    return '◀ McCoy · Stop   |   ↓ Continue · ' + Math.ceil(r.station - d) + ' m';
  const direction = routeSample(world + 145, 'sideways');
  if (Math.abs(direction) > 0.56) return direction < 0 ? '◀ HOLD LEFT' : 'HOLD RIGHT ▶';
  return '';
}
